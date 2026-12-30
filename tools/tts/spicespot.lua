local SpiceSpot = {}
SpiceSpot.loose = "dz:snap:spice"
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

local function replacement(play, seat, index)
    local data = well(seat)
    local t, scale = data.Transform, Tabletop.scale(play.count)
    local p = SpiceSpot.position(play, seat, index)
    if index > 1 then data.GMNotes = "dz:spicePlate:" .. seat .. ":" .. index end
    t.posX, t.posY, t.posZ = p.x, 0.51, p.z
    t.rotY = Tabletop.seatYaw(play.count, seat)
    t.scaleX, t.scaleY, t.scaleZ = t.scaleX * scale, t.scaleY * scale, t.scaleZ * scale
    return data
end

-- TTS replaces a stack when it gains or loses a tile. Reserve destinations
-- only during flights, then use the pieces actually resting on the plates.
local active, scheduled, flights = nil, {}, {}

function SpiceSpot.recipient(piece)
    return tonumber((piece.memo or ""):match("^dz:payment:(%d+):"))
end

function SpiceSpot.move(piece, spot, height, rotation)
    local id = piece.getGUID()
    flights[id] = spot.index
    Motion.home(piece, {spot.x, height, spot.z}, rotation, function()
        flights[id] = nil
        SpiceSpot.changed(piece)
    end)
end

function SpiceSpot.row(play, seat, pieces, ignore)
    local row = {}
    local radius = 0.67 * Tabletop.scale(play.count)
    for i = 1, #columns do
        local p = SpiceSpot.position(play, seat, i)
        if not p then break end
        row[i] = {x=p.x, z=p.z, index=i, count=0}
    end
    for _, piece in ipairs(pieces) do
        local tag = piece.getGMNotes()
        local owner, slot = tag:match("^dz:spicePlate:(%d+):(%d+)$")
        if tag == "dz:bribes:" .. seat then
            row[1].plate = piece
        elseif tonumber(owner) == seat and row[tonumber(slot)] then
            local spot = row[tonumber(slot)]
            if spot.plate then piece.destruct() else spot.plate = piece end
        elseif piece ~= ignore then
            local payment = tag == "dz:spice" and SpiceSpot.recipient(piece) == seat
            local target = payment and Motion.busy(piece) and flights[piece.getGUID()]
            local zone = Tabletop.isHandOrHidden(piece)
            local p = piece.getPosition()
            for i, spot in ipairs(row) do
                local d = (p.x-spot.x)^2 + (p.z-spot.z)^2
                if payment and (target == i or not target and d < 0.45^2) then
                    if spot.pile and spot.pile.memo ~= piece.memo then spot.blocked = true end
                    spot.pile = piece
                    spot.count = spot.count + math.max(1, piece.getQuantity())
                    if target or piece.interactable == false or piece.getLock()
                        or (piece.held_by_color and piece.held_by_color ~= "") then spot.busy = true end
                elseif not target and (d < 0.94^2 or zone and Tabletop.covers(piece, spot, -radius)) then
                    spot.blocked = true
                end
            end
        end
    end
    return row
end

-- Slide the outermost pile into each gap. Never move a held or split
-- payment, or reclaim a pile someone deliberately set aside.
local function refresh(play, seat)
    local row = SpiceSpot.row(play, seat, getObjects())
    for i, spot in ipairs(row) do
        if not spot.pile and not spot.blocked then
            for j = #row, i+1, -1 do
                local other = row[j]
                local pile = other.pile
                if pile and not other.busy and not other.blocked and other.count == math.max(1, pile.getQuantity()) then
                    other.pile, spot.pile = nil, pile
                    SpiceSpot.move(pile, spot, 0.68)
                    break
                end
            end
        end
        if spot.pile and (spot.plate or i > 1) then
            local plate = spot.plate or spawnObjectData({data=replacement(play, seat, i)})
            plate.interactable = false
            Medal.snap(plate, spot.pile.memo, 180)
        elseif spot.plate then
            if i == 1 then Medal.snap(spot.plate, SpiceSpot.loose, 180)
            else spot.plate.destruct() end
        end
    end
end

local function schedule(seat)
    if not active or not seat or seat < 1 or seat > active.count or scheduled[seat] then return end
    scheduled[seat] = true
    Wait.frames(function()
        scheduled[seat] = nil
        refresh(active, seat)
    end, 3)
end

function SpiceSpot.changed(piece)
    schedule(SpiceSpot.recipient(piece))
end

-- The old label and crest can be on the felt, waiting for the opening
-- storm or partway through the deal. Keep one well per active station.
function SpiceSpot.restore(play)
    active = play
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
        local extra = tag:match("^dz:spicePlate:(%d+):")
        if extra then schedule(tonumber(extra)) end
        if tag:match("^dz:receive:") or tag:match("^dz:bribes:") then
            if obsolete(tag, piece.getData()) then piece.destruct()
            else
                piece.interactable = false
                Medal.snap(piece, SpiceSpot.loose, 180)
            end
        end
    end
    for _, queue in ipairs({play.queue or {}, play.later or {}}) do
        for i = #queue, 1, -1 do
            if obsolete(queue[i].GMNotes or "", queue[i]) then table.remove(queue, i) end
        end
    end
    for seat = 1, play.count do
        if present[seat] == false then
            local data = replacement(play, seat, 1)
            local queue = play.later or play.queue
            if queue then queue[#queue+1] = data
            else
                local plate = spawnObjectData({data=data})
                plate.interactable = false
                Medal.snap(plate, SpiceSpot.loose, 180)
            end
        end
    end
end

return SpiceSpot
