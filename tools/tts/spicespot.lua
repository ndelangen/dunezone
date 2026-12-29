local SpiceSpot = {}
local across, depth = 5.4, Tabletop.reserveDepth
local symbol = "/obj/icon/spice.obj"

local function well(seat)
    local data = Medal.reserve({vector=symbol}, 1.34)
    data.GMNotes = "dz:bribes:" .. seat
    data.Locked, data.DragSelectable, data.Tooltip = true, false, false
    return data
end

function SpiceSpot.place(place, seat)
    place(well(seat), across, depth)
end

-- Fill the well first, then stagger a second row toward the shield.
-- Leave the far edge free for offers from large alliances. The closest
-- centres stay an inch apart even on the smallest mats.
local columns = {0, 1, -1, 0.5, -0.5, 1.5, -1.5}
local pitch = 1.40

function SpiceSpot.position(play, seat, index)
    if not columns[index] then return end
    for _, row in ipairs(play.tanks or {}) do
        if row.seat == seat and not row.centered then
            -- On early tables the flat alliance card still occupies the
            -- right end of the row and the troops are on the left.
            if index > 6 then return end
            return Tabletop.station(play.count, seat, 2.28 + (index-1)%3 * pitch,
                7.6 + (index > 3 and pitch or 0))
        end
    end
    return Tabletop.station(play.count, seat, across + columns[index] * pitch,
        index > 3 and Tabletop.shipmentDepth or depth)
end

local function replacement(play, seat)
    local data = well(seat)
    local t, scale = data.Transform, Tabletop.scale(play.count)
    local p = SpiceSpot.position(play, seat, 1)
    t.posX, t.posY, t.posZ = p.x, 0.51, p.z
    t.rotY = Tabletop.seatYaw(play.count, seat)
    t.scaleX, t.scaleY, t.scaleZ = t.scaleX * scale, t.scaleY * scale, t.scaleZ * scale
    return data
end

-- The old label and crest can be on the felt, waiting for the opening
-- storm or partway through the deal. Keep one well per active station.
function SpiceSpot.restore(play)
    local present = {}
    for _, row in ipairs(play.order or play.tanks or {}) do present[row.seat] = false end
    local function obsolete(tag, data)
        local label = tag:match("^dz:receive:(%d+)$")
        local seat = tonumber(label or tag:match("^dz:bribes:(%d+)$"))
        if not seat then return false end
        if present[seat] then return true end
        local mesh = data.CustomMesh
        if label or not mesh or not (mesh.MeshURL or ""):find("/obj/medal/reserve.obj", 1, true) then
            present[seat] = false
            return true
        end
        present[seat] = true
        return false
    end
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes() or ""
        if tag:match("^dz:receive:") or tag:match("^dz:bribes:") then
            if obsolete(tag, piece.getData()) then piece.destruct()
            else piece.interactable = false end
        end
    end
    for _, queue in ipairs({play.queue or {}, play.later or {}}) do
        for i = #queue, 1, -1 do
            if obsolete(queue[i].GMNotes or "", queue[i]) then table.remove(queue, i) end
        end
    end
    for seat = 1, play.count do
        if present[seat] == false then
            local data = replacement(play, seat)
            local queue = play.later or play.queue
            if queue then queue[#queue+1] = data
            else spawnObjectData({data=data}).interactable = false end
        end
    end
end

return SpiceSpot
