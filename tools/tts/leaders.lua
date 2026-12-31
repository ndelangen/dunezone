local Leaders = {}
local slots = {}

-- Use the same published roster as the private slots. A symbolic strength
-- stays unranked until its homebrew rule is resolved by the players.
function Leaders.strengths(definition)
    local published, values = {}, {}
    for _, face in ipairs(definition.leaders or {}) do
        if face.front then published[face.memberId] = true end
    end
    for _, member in ipairs(definition.data.leaders or {}) do
        if published[member.memberId] and definition.token then
            values[#values+1] = tonumber(member.strength) or false
        end
    end
    return values
end

function Leaders.ranks(play, row)
    local prints = play.previews and play.previews.leaders
    local ranks = {}
    for i, url in ipairs(prints and prints[seats[row.seat]] or {}) do
        ranks[url] = {index=i, value=row.strengths and row.strengths[i] or -math.huge}
    end
    return ranks
end

function Leaders.sort(pieces, ranks)
    if #pieces < 2 then return end
    local keys = {}
    local unknown = {index=math.huge, value=-math.huge}
    for _, piece in ipairs(pieces) do
        keys[piece] = ranks[Pieces.tileFront(piece.getData())] or unknown
    end
    table.sort(pieces, function(a, b)
        local x, y = keys[a], keys[b]
        if x.value ~= y.value then return x.value > y.value end
        if x.index ~= y.index then return x.index < y.index end
        return a.getGUID() < b.getGUID()
    end)
end

-- Keep every portrait on the same rail, clear of the wheel and the purse.
function Leaders.slot(index, count)
    local step = math.min(2, 10 / count)
    return (index - (count + 1) / 2) * step, Tabletop.leaderRail, 0.45 * step
end

function Leaders.slots(seat)
    return slots[seat]
end

function Leaders.slotFor(object)
    local seat = tonumber((object.getGMNotes() or ""):match("^dz:leader:(%d+)$"))
    if not seat or not slots[seat] then return end
    return slots[seat][Pieces.tileFront(object.getData())]
end

function Leaders.atHome(object)
    local slot = Leaders.slotFor(object)
    if not slot then return false end
    local p = object.getPosition()
    return (p.x-slot.x)^2 + (p.z-slot.z)^2 < (0.25 * slot.radius)^2
end

-- Native snaps can pull a portrait into a well before the drop handler runs.
-- Check the same hidden area for both routes, even after the host moves a zone.
function Leaders.covered(slot, zone, zones)
    if not zone or zone.isDestroyed() then return false end
    local data = zone.getData()
    if data.Name ~= "FogOfWarTrigger" or data.FogReverseHiding or data.FogColor ~= slot.owner then return false end
    local y, half = zone.getPosition().y, zone.getScale().y / 2
    if y-half > 0.53 or y+half < 1.5 or not Plan.covers(zone, slot, slot.radius + 0.05) then return false end
    for _, other in ipairs(zones or getObjects()) do
        if other.getGMNotes() == "dz:private" and other.getGUID() ~= zone.getGUID()
            and Plan.covers(other, slot, -slot.radius) then return false end
    end
    return true
end

function Leaders.drop(object, play, restoring)
    if object.isDestroyed() or play.queue then return end
    local slot = Leaders.slotFor(object)
    if not slot or Motion.busy(object) or object.getLock() then return end
    if restoring then
        -- Only move a loose tile from its original spot on an older table.
        local old, p = slot.previous, object.getPosition()
        if not old or (p.x-old.x)^2 + (p.z-old.z)^2 > 0.05^2 then return end
    end
    local zone = Plan.zoneOf(object)
    if not Leaders.covered(slot, zone) or not Plan.covers(zone, object.getPosition(), 0) then return end
    local scale = object.getScale()
    if math.abs(scale.x - slot.radius) > 0.001 then
        object.setScale({slot.radius, scale.y, slot.radius})
    end
    local roll = object.is_face_down and 180 or 0
    Motion.home(object, {slot.x, 0.64, slot.z}, {0, slot.yaw, roll})
    return true
end

-- The brass trim and dark bed are static. Only the tile has artwork,
-- and both parts of the well have their colliders beneath the table.
local function blank(slot, key)
    local well = Medal.reserve({}, 2.16 * slot.radius)
    well.GMNotes, well.Locked = key, true
    well.Tooltip, well.DragSelectable = false, false
    local t, mesh = well.Transform, well.CustomMesh
    t.posX, t.posY, t.posZ = slot.x, 0.51, slot.z
    t.rotY, t.scaleY = slot.yaw, 0.1
    mesh.ColliderURL = Pieces.model("/obj/copperplate/collider.obj")
    mesh.TypeIndex, mesh.Convex = 4, false
    return well
end

local function protect(well, owner)
    if well.isDestroyed() then return end
    well.interactable = false
    Tabletop.onlyFor(well, owner)
end

local function loaded(well, owner)
    -- TTS replaces the renderer when the OBJ arrives. The buried collider
    -- never enters the hidden zone, so reapply privacy to that renderer.
    Wait.condition(function()
        Wait.frames(function() protect(well, owner) end, 2)
    end, function() return well.isDestroyed() or not (well.spawning or well.loading_custom) end)
end

-- Snaps and restored tiles need every position now. The brass can arrive
-- four wells per frame, at the same pace as the deal.
local function spawnWells(roster, missing, first)
    if slots ~= roster then return end
    local last = math.min(first + 3, #missing)
    for i = first, last do
        local slot, key = missing[i].slot, missing[i].key
        local well = spawnObjectData({data=blank(slot, key),
            callback_function=function(piece) loaded(piece, slot.owner) end})
        protect(well, slot.owner)
    end
    if last < #missing then
        Wait.frames(function() spawnWells(roster, missing, last + 1) end, 1)
    end
end

function Leaders.start(play)
    slots = {}
    -- Plan.prepare preserves the original order while leaders are away.
    local prints = play.previews and play.previews.leaders
    if not prints then return end
    local existing, missing = {}, {}
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes() or ""
        if tag:match("^dz:leaderSlot:") then
            local mesh = piece.getData().CustomMesh
            if mesh and (mesh.DiffuseURL or "") == "" then existing[tag] = piece
            else piece.destruct() end
        end
    end
    local scale = Tabletop.scale(play.count)
    for seat, owner in ipairs(seats) do
        local row = prints[owner] or {}
        slots[seat] = {}
        for i, url in ipairs(row) do
            local x, z, radius = Leaders.slot(i, #row)
            local p = Tabletop.station(play.count, seat, x, z)
            p.radius, p.yaw, p.owner, p.index = radius * scale, (180 - (seat-1)*360/play.count) % 360, owner, i
            slots[seat][url] = p
            local key = "dz:leaderSlot:" .. seat .. ":" .. i
            local well = existing[key]
            if not well then
                -- Older deals listed a case of spare leaders before the
                -- seven loose tiles. Five sat in front and two on the right.
                local previous = i - math.max(0, #row - 7)
                if #row > 5 and previous > 0 then
                    local extra = previous > 5
                    p.previous = Tabletop.station(play.count, seat,
                        (previous - (extra and 4 or 3)) * 2, extra and -0.46 or 3.48)
                end
                missing[#missing+1] = {slot=p, key=key}
            else
                loaded(well, owner)
                protect(well, owner)
            end
        end
    end
    spawnWells(slots, missing, 1)
end

return Leaders
