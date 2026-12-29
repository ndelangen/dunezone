local Order = {}
local crests, checklist = {}, nil
local closing = {}
local readyColor = Pieces.tint("#76DED0")
local pitch = 1.52

local function fremen(name)
    local normalized = (name or ""):lower():match("^%s*(.-)%s*$")
    return normalized == "fremen" or normalized == "the fremen"
end

local function fremenFamily(kit, lookup)
    if fremen(kit.variant.name) then return true end
    local choice = lookup and lookup[kit.variant.slug]
    for _, variant in ipairs(choice and choice.family.rows or {}) do
        if fremen(variant.name) then return true end
    end
end

function Order.prepare(kits, lookup)
    local rows = {}
    for i, kit in ipairs(kits) do
        local isFremen = fremenFamily(kit, lookup)
        local troops = kit.definition.data.troops
        local troop = isFremen and troops and troops[1]
        rows[i] = {
            seat = kit.seat, id = kit.variant.id, name = kit.variant.name, variantName = kit.variant.variantName,
            fremen = isFremen,
            fremenTroop = troop and type(troop.vector) == "string" and troop.vector:match("^/obj/troop/[%w_%-]+%.obj$") or nil,
            color = kit.definition.data.themeColor or kit.variant.color,
            token = kit.definition.token or kit.variant.token,
            startText = (kit.definition.data.rules.startText or ""):gsub("[%[%]<>]", "")
        }
    end
    return rows
end

function Order.revivalRows(play)
    if not play.suddenDeath then return play.order or {} end
    local rows = {}
    for _, row in ipairs(play.order or {}) do
        -- Earlier saves already stored the faction's name separately from its edition.
        if row.fremen or fremen(row.name) then rows[#rows + 1] = row end
    end
    return rows
end

local function placing(play)
    local opening = play.opening
    local step = opening and opening.steps[opening.index]
    return step and step.kind == "forces" and not step.before
end

-- Match whole names from this board. A longer name claims its own words,
-- so Imperial Basin won't also light up Basin. Never infer troop counts
-- or choose between alternatives in a homebrew instruction.
local function words(text)
    local normalized = " " .. text:lower():gsub("’", ""):gsub("'", "") .. " "
    return (normalized:gsub("[%s%p]+", " "))
end

local function guide(play, row)
    local source, names, targets = words(row.startText or ""), {}, {}
    for i, label in ipairs(play.labels or {}) do
        local name = words(label.name)
        if #name > 2 then names[#names + 1] = {name = name, index = i} end
    end
    table.sort(names, function(a, b) return #a.name > #b.name end)
    for _, item in ipairs(names) do
        local first, last = source:find(item.name, 1, true)
        while first do
            targets["dz:terrain:" .. item.index] = true
            source = source:sub(1, first - 1) .. " | " .. source:sub(last + 1)
            first, last = source:find(item.name, first + 2, true)
        end
    end
    local color = stringColorToRGB(seats[row.seat])
    local reserve = "^dz:reserve:" .. row.seat .. ":%d+$"
    targets["dz:reserves:" .. row.seat] = true
    for _, object in ipairs(getObjects()) do
        local tag = object.getGMNotes() or ""
        if targets[tag] and tag:match("^dz:terrain:") then
            Terrain.guide(object, play, color, 7)
        elseif (targets[tag] or tag:match(reserve) or Tanks.atHome(play, object, row.seat)) and not Tabletop.privateZone(object) then
            object.highlightOn(color, 7)
        end
    end
end

local function begin(play, step, movement, battle, revival)
    local sequence = {}
    for i in ipairs(play.order) do sequence[i] = i end
    return {step = step, movement = movement, battle = battle, revival = revival, sequence = sequence, done = {}}
end

local function indexOf(list, value)
    for i, item in ipairs(list) do if item == value then return i end end
end

local function crestRadius(done)
    return done and 0.46 or 0.58
end

-- Align the edge facing the title as a crest grows or flips.
local function spot(i, count, done)
    local x = (i - (count + 1) / 2) * pitch
    local z = Tabletop.phaseHeadingZ + 0.28 + crestRadius(done)
    return {x, 0.58, z}, 180
end

local function place(row, object, pos, yaw, done, fixed)
    local scale = crestRadius(done)
    local height, roll = 1, done and 180 or 0
    if not object or object.isDestroyed() then
        -- Both faces show the crest. The red faction back means passing in Bidding.
        local data = Pieces.tile(row.name, row.token, nil, scale * 2, false, row.color)
        data.GMNotes = "dz:order:" .. row.seat
        data.Locked = fixed == true
        data.Hands, data.Sticky, data.HideWhenFaceDown = false, false, false
        data.Grid, data.Snap, data.DragSelectable = false, false, false
        data.CustomImage.CustomTile.Thickness = 0.14
        local t = data.Transform
        t.posX, t.posY, t.posZ, t.rotY, t.rotZ, t.scaleY = pos[1], pos[2], pos[3], yaw, roll, height
        return spawnObjectData({data = data})
    end
    if not object.held_by_color or object.held_by_color == "" then
        if math.abs(object.getScale().x - scale) > 0.001 then object.setScale({scale, height, scale}) end
        if object.getGMNotes():match("^dz:parked:order:") then
            object.setGMNotes("dz:order:" .. row.seat)
            Motion.unpark(object, pos, {0, yaw, roll})
            object.setLock(fixed == true)
            object.interactable = true
            return object
        end
        if fixed and not object.getLock() then object.setLock(true) end
        local p, r = object.getPosition(), object.getRotation()
        local moved = math.abs(p.x - pos[1]) + math.abs(p.z - pos[3]) > 0.02 or math.abs(p.y - pos[2]) > 0.03
        local turned = math.abs((r.y - yaw + 180) % 360 - 180) > 0.1
            or math.abs((r.z - roll + 180) % 360 - 180) > 0.1
        if moved or turned or Motion.busy(object) then Motion.home(object, pos, {0, yaw, roll}) end
    end
    return object
end

-- Movement and Battle borrow the same crests. Restore their bidding faces on exit.
local function ringFaces(play, turns)
    if not play.ring or not Ring.tracking(turns) then return end
    turns.faces = turns.faces or {}
    for _, token in ipairs(getObjects()) do
        local seat = tonumber(token.getGMNotes():match("^dz:faction:(%d+)$"))
        if seat then
            local key = tostring(seat)
            if turns.faces[key] == nil then turns.faces[key] = token.is_face_down == true end
            local down = Ring.faceDown(play, seat, turns.faces[key])
            if token.is_face_down ~= down or Motion.busy(token) then
                Ring.home(token, play, seat, nil, down)
            end
        end
    end
end

local function follow(play, restart)
    local turns = play.turns
    for _, id in ipairs(turns.sequence) do
        if not indexOf(turns.done, id) then return MoveClock.show(play, id, restart) end
    end
    MoveClock.show(play, nil)
end

local function mark(play, id)
    closing = {}
    local turns = play.turns
    local at = indexOf(turns.done, id)
    if at then
        table.remove(turns.done, at)
        if turns.movement and turns.elapsed then turns.elapsed[tostring(play.order[id].seat)] = 0 end
    else
        table.insert(turns.done, id)
    end
    if Ring.tracking(turns) then
        follow(play)
        if #turns.done == #play.order then
            printToAll(turns.battle and "All factions have finished their battle turns." or "Shipment and Movement complete.")
        end
    end
end

-- Let the last flip land before turning the whole ring face up. A player
-- can reopen a turn during that flip, including after a movement timeout.
function Order.finishTurns(play, delta)
    local turns = play.turns
    if #turns.done ~= #play.order or #play.order == 0 then return end
    if closing.turns ~= turns then closing = {turns=turns, wait=.32} end
    closing.wait = closing.wait - delta
    if closing.wait > 0 then return end
    -- A crest can be replaced while another is in hand. Find the current
    -- pieces by faction and wait for the full set before flipping them.
    closing.wait = .1
    local tokens = {}
    for _, piece in ipairs(getObjects()) do
        local seat = tonumber(piece.getGMNotes():match("^dz:faction:(%d+)$"))
        if seat then tokens[seat] = piece end
    end
    for _, row in ipairs(play.order) do
        local piece = tokens[row.seat]
        if not piece or piece.isDestroyed() or piece.spawning or piece.loading_custom
            or (piece.held_by_color and piece.held_by_color ~= "") or Motion.busy(piece) then return end
    end
    closing.resetting = true
    local ready = true
    for _, row in ipairs(play.order) do
        local piece = tokens[row.seat]
        if piece.is_face_down then
            Ring.home(piece, play, row.seat, nil, false)
            if Motion.busy(piece) then ready = false end
        end
    end
    if not ready then return end
    -- A manual phase change can restore prior bidding marks. Finishing
    -- every turn clears them, including across Movement into Battle.
    turns.faces = {}
    for _, row in ipairs(play.order) do turns.faces[tostring(row.seat)] = false end
    return true
end

-- Moving a crest changes the remaining order, never the record of finished turns.
function Order.reorder(play, swapped)
    local turns = play.turns
    if not Ring.tracking(turns) then return end
    local ring = play.ring or Storm.ring()
    local function rank(i)
        if not play.storm then return play.order[i].seat end
        return Storm.distance(play.order[i].seat, play.storm, play.count, ring)
    end
    table.sort(turns.sequence, function(i, j)
        local a, b = rank(i), rank(j)
        if a == b then return play.order[i].seat < play.order[j].seat end
        return a < b
    end)
    turns.storm = play.storm
    follow(play, swapped)
end

function Order.tick(play, delta)
    if play.turns.storm ~= play.storm then Order.reorder(play) end
    local expired = MoveClock.tick(play, delta)
    if expired then
        mark(play, expired)
        ringFaces(play, play.turns)
    end
end

-- Keep the same crest from setup through the final vote. Release a held
-- crest on drop before sending it below the table.
local function park(crest, seat)
    if crest.held_by_color and crest.held_by_color ~= "" then return end
    crest.setGMNotes("dz:parked:order:" .. seat)
    Motion.park(crest)
end

local function crestName(row)
    return seats[row.seat] .. "   /   " .. row.name:gsub("[%[%]<>]", "")
end

local function showRevival(play, entries)
    for seat, crest in pairs(crests) do
        if not entries.hints[seat] and not crest.isDestroyed() and not crest.getGMNotes():match("^dz:parked:") then
            park(crest, seat)
        end
    end
    for i, row in ipairs(entries.waiting) do
        local seat = row.seat
        local pos, yaw = spot(i, #entries.waiting)
        -- Native tile origins are on the bottom. Locked crests cannot
        -- settle under gravity like the loose turn markers do.
        pos[2] = 0.5
        local crest = place(row, crests[seat], pos, yaw, false, true)
        crests[seat] = crest
        crest.setName(crestName(row))
        crest.setDescription(entries.hints[seat])
        entries.bind(play, crest)
        crest.highlightOff()
    end
end

-- Older saves keep the ready ring on the underside of each turn crest.
local function removeReadyRing(object)
    local lines = object.getVectorLines()
    if not lines then return end
    for i, line in ipairs(lines) do
        if line.loop and math.abs(line.thickness - 0.135) < 0.001
            and #(line.points or line.points3 or {}) == 48 then
            table.remove(lines, i)
            object.setVectorLines(lines)
            return
        end
    end
end

local function show(play)
    local turns = play.turns
    if turns.revival then
        if checklist then showRevival(play, checklist) end
        return
    end
    if Ring.tracking(turns) then
        ringFaces(play, turns)
        return Order.reorder(play)
    end
    for i, id in ipairs(turns.sequence) do
        local row = play.order[id]
        local done = indexOf(turns.done, id) ~= nil
        local pos, yaw = spot(i, #turns.sequence, done)
        local crest = place(row, crests[row.seat], pos, yaw, done)
        crests[row.seat] = crest
        local status, hint = done and "Ready" or "Waiting", "Flip when ready."
        crest.setName(crestName(row) .. "   /   " .. status)
        if done then hint = "Flip to undo." end
        if placing(play) then
            local instructions = row.startText or ""
            if instructions ~= "" then instructions = instructions .. "\n" end
            hint = instructions .. "Turn to highlight reserves and named territories. " .. hint
        end
        crest.setDescription(hint)
        if done then crest.highlightOn(readyColor)
        else crest.highlightOff() end
    end
end

function Order.checklist(play, waiting, hints, bind)
    checklist = {waiting=waiting, hints=hints, bind=bind}
    showRevival(play, checklist)
end

local function track(play, step, phase)
    local tracking = not play.result and play.order and #play.order > 0 and step ~= nil
    local movement = phase == "shipment-and-movement" or nil
    local battle = phase == "battle" or nil
    local revival = phase == "revival" or nil
    local wanted = {}
    for _, row in ipairs(play.order or {}) do wanted[row.seat] = true end
    local previous = play.turns
    if not tracking then
        play.turns = nil
    elseif not previous or previous.step ~= step or (previous.movement or nil) ~= movement
        or previous.battle ~= battle or previous.revival ~= revival then
        play.turns = begin(play, step, movement, battle, revival)
    end
    if previous ~= play.turns then
        closing = {}
        checklist = nil
        if Ring.tracking(previous) and Ring.tracking(play.turns) then
            -- The next phase starts face up, even if everyone just finished.
            -- Keep the original faces until both phases have ended.
            play.turns.faces = previous.faces
        else
            ringFaces(play, previous)
        end
    end
    local visible = tracking and not Ring.tracking(play.turns)
    crests = {}
    for _, object in ipairs(getObjects()) do
        local tag = object.getGMNotes() or ""
        local seat = tonumber(tag:match("^dz:order:(%d+)$") or tag:match("^dz:parked:order:(%d+)$"))
        if seat then
            removeReadyRing(object)
            -- A late landing must not restore the lock from the previous phase.
            if not revival then object.clearContextMenu() end
            if visible and not tag:match("^dz:parked:") and (revival or (previous and previous.revival)) then
                Motion.cancel(object)
                object.setLock(revival == true)
                object.interactable = true
            end
            if not wanted[seat] then object.destruct()
            elseif visible then
                crests[seat] = object
                if revival and tag:match("^dz:parked:order:") then park(object, seat) end
            else park(object, seat) end
            wanted[seat] = nil
        end
    end
    if not Ring.tracking(play.turns) then MoveClock.show(play, nil) end
    if tracking then show(play) end
end

-- Setup can have several votes before the first turn. Keep them separate
-- even when two factions give their instructions the same ID.
function Order.setup(play, step, index)
    local required = step and step.kind ~= "prediction"
    track(play, required and "setup:" .. index or nil)
end

function Order.phase(play)
    -- On reload this runs before Opening.start. A fresh deal still needs
    -- to put the setup steps in storm order before placing its first crests.
    local setup = play.opening
    local step = setup and setup.steps[setup.index]
    if step then
        if setup.ordered then Order.setup(play, step.ready and step, setup.index) end
        return
    end
    local index = play.phaseStep or 0
    local entry = play.phases and #play.phases > 0 and play.phases[1 + index % #play.phases]
    local phase = entry and not entry.before and entry.id
    local revival = phase == "revival" and not play.battle
        and play.tanks and #play.tanks > 0 and #Order.revivalRows(play) > 0
    local ready = entry and ((entry.before and entry.allPlayersMustBeReady)
        or (not entry.before and entry.id == "mentat-pause"))
    local required = phase == "shipment-and-movement" or phase == "battle" or ready or revival
    track(play, required and index or nil, phase)
end

function Order.ready(play)
    -- An open fight blocks advancement in Phase. A faction may have no battles.
    if not play.turns or play.turns.battle or play.turns.revival or #play.turns.done == #play.order then return true end
    for _, crest in pairs(crests) do
        if crest.isDestroyed() then show(play) break end
    end
    return false
end

function Order.seat(object)
    local seat = tonumber((object.getGMNotes() or ""):match("^dz:order:(%d+)$"))
    local crest = crests[seat]
    if crest and not crest.isDestroyed() and crest.getGUID() == object.getGUID() then return seat end
end

local function owner(object, play, color)
    if not play.turns then return end
    local seat = Order.seat(object)
    if not seat then return end
    if Tabletop.canAct(seat, color) then
        for i, row in ipairs(play.order) do if row.seat == seat then return i end end
    end
    printToColor("Only " .. seats[seat] .. " can move this crest.", color)
    return false
end

function Order.drop(object, play, color)
    if not play.turns then
        local seat = object.getGMNotes():match("^dz:order:(%d+)$")
        if seat then park(object, seat) return true end
        return
    end
    if owner(object, play, color) == nil then return end
    show(play)
    return true
end

function Order.sharedFlip(play, object, color, flip, oldFlip)
    if Ring.tracking(play.turns) and flip ~= oldFlip and Player[color]
        and (Player[color].seated or Player[color].host) then
        return tonumber(object.getGMNotes():match("^dz:faction:(%d+)$"))
    end
end

function Order.rotate(object, spin, flip, color, oldSpin, oldFlip, play)
    local turns = play.turns
    local id = owner(object, play, color)
    local seat = Order.sharedFlip(play, object, color, flip, oldFlip)
    if seat then
        for i, row in ipairs(play.order) do if row.seat == seat then id = i end end
    end
    if id == nil then return end
    if id and flip ~= oldFlip then
        mark(play, id)
    elseif id and spin ~= oldSpin and placing(play) and not Layout.revealing(play) then
        guide(play, play.order[id])
    end
    Wait.frames(function()
        if play.turns == turns and not closing.resetting then show(play) end
    end, 16)
    return true
end

return Order
