local Layout = {}

local function scalePieces(piece, scale)
    -- Spice travels between seats and the shared bank. Its diameter must
    -- stay identical or TTS cannot combine the coins into a single stack.
    if piece.GMNotes == "dz:spice" then return end
    local t = piece.Transform
    t.scaleX, t.scaleY, t.scaleZ = t.scaleX * scale, t.scaleY * scale, t.scaleZ * scale
    if piece.Name == "Custom_Model_Bag" or piece.Name == "Bag" then
        for _, member in ipairs(piece.ContainedObjects) do scalePieces(member, scale) end
    end
end

local function place(plan, object, x, z, seat)
    local t = object.Transform
    local yaw = (seat or 0) * 360 / #seats
    local angle = math.rad(yaw)
    if seat then
        local scale = Tabletop.scale(#seats)
        x, z = x * scale, z * scale - Tabletop.radius(#seats)
        scalePieces(object, scale)
    end
    t.posX = x * math.cos(angle) - z * math.sin(angle)
    t.posZ = z * math.cos(angle) + x * math.sin(angle)
    t.rotY = (t.rotY - yaw) % 360
    t.posY = object.Locked and 0.51 or 1.15
    local tag = object.GMNotes or ""
    if tag == "dz:case" and object.Memo == "dz:shared" then t.posY = 0.5 + Vats.revivalHeight end
    if tag == "dz:bank" or tag:match("^dz:purse:") or tag:match("^dz:items:") then t.posY = 0.51 + t.scaleY/2 end
    if tag:match("^dz:wheel:") then t.posY = 0.5 + 0.16*t.scaleY end
    if tag:match("^dz:alliance:") and object.CustomMesh then t.posY = Alliance.standHeight(Tabletop.scale(#seats)) end
    -- A native tile stack's origin is the centre of its bottom tile.
    if tag:match("^dz:troop:") then t.posY = 0.65 end
    plan[#plan + 1] = object
end

-- Old deals had an Extras bag only if a faction supplied pieces. Reuse
-- that bag and its contents. Upgrade only seats with the old purse layout.
function Layout.itemCases()
    local items, legacy, extras = {}, {}, {}
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes() or ""
        local seat = tonumber(tag:match("^dz:items:(%d+)$"))
        local purse = tonumber(tag:match("^dz:purse:(%d+)$"))
        if seat then items[seat] = piece end
        if purse and seats[purse] then
            local p, old = piece.getPosition(), Tabletop.station(#seats, purse, Tabletop.caseX, 2.77)
            if (p.x-old.x)^2 + (p.z-old.z)^2 < 0.01 then legacy[purse] = true end
        elseif tag == "dz:case" and piece.getName() == "Extras" then
            extras[#extras+1] = piece
        end
    end
    for seat in pairs(legacy) do
        if not items[seat] then
            local old = Tabletop.station(#seats, seat, -Tabletop.caseX, 2.77)
            for _, bag in ipairs(extras) do
                local p = bag.getPosition()
                if (p.x-old.x)^2 + (p.z-old.z)^2 < 0.01 then
                    bag.setGMNotes("dz:items:" .. seat)
                    items[seat] = bag
                    break
                end
            end
            if not items[seat] then
                local data = Pieces.items(seat, {})
                place({}, data, -Tabletop.caseX, Tabletop.leaderRail, seat-1)
                items[seat] = spawnObjectData({data=data})
            end
        end
    end
    return items
end

-- The rim and player stations stay out for the whole opening. Like Play,
-- reveal the map at the standard forces step, after any faction instructions
-- scheduled before it. Some early saves have no scripted opening.
function Layout.beforeForces(play)
    if play.assembling then return true end
    local opening = play.opening
    for i, step in ipairs(opening and opening.steps or {}) do
        if step.kind == "forces" and not step.before then
            return (opening.index or 1) < i or (i == 1 and play.queue ~= nil)
        end
    end
    return false
end

function Layout.reserveTag(tag)
    return tag and (tag:match("^dz:troop:%d+") or tag:match("^dz:planet:%d+:%d+$")
        or tag:match("^dz:reserve:%d+:%d+$") or tag:match("^dz:reserves:%d+$"))
end

-- Bring out the private planners, alliance cards and payment inlays
-- together after the storm. Crests, purses and the bank stay available.
local function station(tag)
    if not tag then return end
    if tag:match("^dz:alliance:%d+$") or tag:match("^dz:wheel:") or tag:match("^dz:dial:") then return "token" end
    if tag:match("^dz:mount:") then return "mount" end
    if tag:match("^dz:offerLabel:%d+$") or tag:match("^dz:alliancePlate:%d+$")
        or tag:match("^dz:bribes:%d+$") or tag:match("^dz:receive:%d+$") then return "scenery" end
end

function Layout.deferStation(play, tag)
    return not Tabletop.stationsOpen(play) and station(tag) ~= nil
end

-- Load the board and the main decks behind the player stations.
function Layout.batch(play, plan)
    local ready, preload, later = {}, {}, {}
    local s = play.opening
    local step = s and s.steps[s.index]
    local placing = false
    for _, data in ipairs(plan) do
        local tag = data.GMNotes or ""
        if (tag == "dz:traitors" and step and step.before == "traitors") or Layout.deferStation(play, tag) then
            later[#later+1] = data
        elseif tag:match("^dz:terrain:%d+$") then
            preload[#preload+1] = data
            placing = true
        else
            ready[#ready+1] = data
        end
    end
    for _, data in ipairs(preload) do ready[#ready+1] = data end
    play.later = #later > 0 and later or nil
    return ready, placing
end

function Layout.stations(play)
    local closed = not Tabletop.stationsOpen(play)
    if closed then
        for _, data in ipairs(play.queue or {}) do
            if station(data.GMNotes) and data.Transform.posY >= 0 then
                data.Transform.posY = data.Transform.posY - 5
            end
        end
    end
    local pieces = getObjects()
    for _, piece in ipairs(pieces) do
        local role = station(piece.getGMNotes())
        if role then
            if closed then
                Motion.stow(piece)
            elseif Motion.stowed(piece) then
                Motion.unstow(piece, role == "token")
                -- An inert mount is outside native fog. Restore its owner's view.
                if role == "mount" then Tabletop.onlyFor(piece, piece.getGMNotes():match("^dz:mount:(%a+):")) end
            end
        end
    end
    if not closed and not play.queue then Alliance.restoreWells(play, pieces, place) end
end

-- The felt is translucent. Hide the meshes from every color, including
-- spectators, and lower their colliders so cards can lie flat during setup.
local function cover(piece)
    local p = piece.getPosition()
    Tabletop.onlyFor(piece)
    if p.y >= 0 then piece.setPosition({p.x, p.y - 5, p.z}) end
end

local function uncover(piece)
    local p = piece.getPosition()
    if p.y < 0 then piece.setPosition({p.x, p.y + (p.y < -3 and 5 or 1), p.z}) end
    piece.setInvisibleTo({})
end

local covered, displayed, revealing

function Layout.cover(play)
    covered = play
    for _, data in ipairs(play.queue or {}) do
        if Layout.reserveTag(data.GMNotes) and data.Transform.posY >= 0 then
            data.Transform.posY = data.Transform.posY - 5
        elseif (data.GMNotes or ""):match("^dz:terrain:%d+$") and data.Transform.posY >= 0 then
            data.Transform.posY = data.Transform.posY - 5
        end
    end
    -- Pre-reveal saves may already have the complete board, down to its
    -- attached decals. Restore those same pieces and recreate the overlays.
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes() or ""
        if tag == "dz:map" then
            cover(piece)
            piece.setVectorLines({})
        elseif Layout.reserveTag(tag) then
            Motion.stow(piece)
        elseif tag:match("^dz:terrain:%d+$") then
            cover(piece)
            piece.setVectorLines({})
        elseif tag:match("^dz:letters:%d+$") then
            piece.interactable = false
            piece.setPosition(Motion.below)
            Tabletop.onlyFor(piece)
        elseif tag == "dz:storm" or (play.stormGuid and piece.getGUID() == play.stormGuid) then
            piece.destruct()
        end
    end
    play.stormGuid, play.wedgeGuid = nil, nil
end

-- The same batches of glyphs stay below the table from the first deal
-- until the last territory lands. Their parents normally sit below the felt.
function Layout.preload(play, frames)
    if covered ~= play or not play.labels then return end
    Lettering.start(play, true, frames)
    for _, piece in ipairs(getObjects()) do
        if (piece.getGMNotes() or ""):match("^dz:terrain:%d+$") then
            Terrain.prepare(piece, play)
        end
    end
end

local function display(play, map, terrain, names)
    local duration
    if covered == play then duration = Terrain.reveal(play) end
    for _, piece in ipairs(terrain) do
        if not piece.isDestroyed() then
            if not duration then uncover(piece) end
            Terrain.paint(piece, play)
        end
    end
    local function label()
        if displayed ~= play or map.isDestroyed() then return end
        Terrain.finish(play)
        -- The support is solid brown. Keep it out of sight until every
        -- territory covers it, including on translucent custom tables.
        uncover(map)
        Storm.start(map, play)
        if not duration or play.hideNames or #names == 0 then
            Lettering.start(play)
            revealing = nil
            return
        end
        local remaining = #names
        for i, piece in ipairs(names) do
            local delay = 0.27 * (i - 1) / math.max(1, #names - 1)
            local hidden = true
            Motion.run(delay, 0.48, function(t)
                if play.hideNames or piece.isDestroyed() then return end
                piece.setPosition({0, -0.5 + 0.36 * (1 - t), 0})
                if hidden then piece.setInvisibleTo({}) hidden = false end
            end, function()
                remaining = remaining - 1
                if remaining == 0 then revealing = nil end
            end)
        end
    end
    if duration then Wait.time(label, duration) else label() end
end

function Layout.revealing(play)
    return play ~= nil and revealing == play
end

function Layout.reveal(play)
    if not play.map or play.queue or displayed == play or Layout.beforeForces(play) then return end
    displayed, revealing = play, play
    local terrain, names, models = {}, {}, {}
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes() or ""
        if Layout.reserveTag(tag) then
            Motion.unstow(piece, not tag:match("^dz:planet:"))
        elseif tag:match("^dz:terrain:%d+$") then
            terrain[#terrain+1] = piece
            models[#models+1] = piece
        elseif tag:match("^dz:letters:%d+$") then
            names[#names+1] = piece
            models[#models+1] = piece
        end
    end
    table.sort(names, function(a,b) return a.getGMNotes() < b.getGMNotes() end)
    -- Restoring a saved game settles the board directly. Only the live
    -- advance into placement can run the sweep.
    Wait.condition(function()
        local map = getObjectFromGUID(play.map)
        Motion.loaded(models, function() display(play, map, terrain, names) end)
    end, function()
        local map = getObjectFromGUID(play.map)
        return map and not map.loading_custom
    end, 60, function()
        displayed, revealing = nil, nil
        printToAll("The board is still loading. Reopen this save to retry the sector lines.")
    end)
end

-- A custom setup instruction may fall between Treachery and placement.
-- Bring the equipment out after the deal and leave the centre free until
-- that instruction finishes. Each group waits for the previous landing.
function Layout.advance(play, ready)
    local docking = not Decks.placed() and Decks.stage(play) == "all"
    local function placed()
        Layout.reveal(play)
        ready()
    end
    Decks.setup(play, false, function()
        if not docking then return placed() end
        Tanks.reveal(play, function()
            SharedCase.dock(false, true, function()
                Discoveries.start(play, true, true)
                placed()
            end)
        end)
    end)
end

local function roundBase(map)
    -- The stock backgammon piece has a square collider. The medal's round
    -- collider ends under the rim and its top sits at 0.51 + 0.125 * 0.624.
    local disc = Pieces.model("/obj/medal/collider.obj")
    map.Name = "Custom_Model"
    map.CustomMesh = {
        MeshURL = disc, ColliderURL = disc, TypeIndex = 4, MaterialIndex = 3,
        Convex = false, CastShadows = false,
        CustomShader = {SpecularIntensity = 0, SpecularSharpness = 2, FresnelStrength = 0}
    }
    local t = map.Transform
    t.scaleX, t.scaleY, t.scaleZ = 15.23, 0.624, 15.23
end

-- Early tables saved a square collision area under the circular board.
-- Leave the terrain alone. Storm.start redraws the lines at the new scale.
function Layout.restoreBase(play, ready)
    local old = getObjectFromGUID(play.map)
    if not old or old.getGMNotes() ~= "dz:map" then return ready() end
    local data = old.getData()
    if data.Name ~= "backgammon_piece_white" then return ready() end
    -- Keep the old GUID valid until the replacement finishes spawning.
    -- A save in that interval already contains the replacement.
    local pending = "dz:base:" .. play.map
    local function finish(base)
        play.map = base.getGUID()
        base.setGMNotes("dz:map")
        old.destruct()
        ready()
    end
    for _, piece in ipairs(getObjects()) do
        if piece.getGMNotes() == pending then
            -- A restored model can be visible before its GUID is registered.
            local function registered()
                if piece.isDestroyed() then return false end
                local guid = piece.getGUID()
                local current = guid and guid ~= "" and getObjectFromGUID(guid)
                return current and current.getGMNotes() == pending
            end
            Wait.condition(function() finish(piece) end, registered, 60, function()
                if not piece.isDestroyed() then piece.destruct() end
                ready()
            end)
            return
        end
    end
    data.GUID, data.AttachedVectorLines = nil, nil
    data.GMNotes = pending
    roundBase(data)
    spawnObjectData({data=data, callback_function=finish})
end

function Layout.plan(board, kits, shared, spice, skin, dialing)
    local plan, roster, warnings = {}, {}, {}
    local map = {
        Nickname = board.name, Tooltip = false,
        Locked = true, Hands = false, DragSelectable = false, Sticky = false,
        ColorDiffuse = Pieces.tint("#402018"),
        Transform = {rotX = 0, rotY = 0, rotZ = 0}
    }
    roundBase(map)
    place(plan, map, 0, 0)
    for _, part in ipairs(Terrain.plan(board, skin)) do plan[#plan + 1] = part end
    Decks.plan(plan, shared, spice, place)
    -- Raise the shields first. Deal around the table so every seat sees
    -- its pieces arriving while slower custom models finish loading.
    local stations, longest = {}, 0
    for i, kit in ipairs(kits) do
        local seat = kit.seat - 1
        local station = {}
        local pieces, issues, printed = Kit(kit.definition, kit.variant, kit.extras, spice, kit.seat)
        Shield.plan(plan, kit, place)
        Wheel.plan(station, kit, place, dialing)
        Forces.plan(station, kit, place, dialing, spice, printed)
        for _, piece in ipairs(pieces) do place(station, piece.object, piece.x, piece.z, seat) end
        stations[i], longest = station, math.max(longest, #station)
        for _, issue in ipairs(issues) do warnings[#warnings + 1] = issue end
        roster[i] = seats[seat + 1] .. "   " .. kit.variant.name .. " / " .. (kit.variant.variantName or "Original")
    end
    for i = 1, longest do
        for _, station in ipairs(stations) do
            if station[i] then plan[#plan + 1] = station[i] end
        end
    end
    return plan, roster, warnings
end

return Layout
