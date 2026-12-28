local Ring = {}
-- The board ends at 15.07 inches. The first rim of the tanks starts at 16.45.
local radius, half, count = 15.76, 0.65, 18
local step = 2 * math.pi / count
local sectors = {}

-- Keep the last landing while the crest travels to a shield, a spice pile
-- or another player. Only a drop on the ring changes storm order.
function Ring.sectors()
    return sectors
end

function Ring.initial(seat, seatsCount)
    return math.floor(count / 4 - count * (seat - 1) / seatsCount) % count
end

function Ring.sectorAt(p)
    -- Unity positions are single precision. Round positions on a divider.
    return math.floor(math.atan2(-p.z, p.x) / step + 0.0000001) % count
end

local function spot(sector)
    local angle = (sector + 0.5) * step
    return {radius * math.cos(angle), 0.565, -radius * math.sin(angle)}
end

function Ring.rotation(play, seat)
    local sector = play.ring and play.ring[seat]
    if not sector then return 180 - (seat - 1) * 360 / play.count end
    return (90 + (sector + 0.5) * 360 / count) % 360
end

function Ring.home(token, play, seat)
    local sector = play.ring and play.ring[seat]
    if not sector then
        local p = Tabletop.station(play.count, seat, 4.67, 7.6)
        return Motion.home(token, {p.x, 0.74, p.z})
    end
    local face = token.is_face_down and 180 or 0
    Motion.home(token, spot(sector), {0, Ring.rotation(play, seat), face})
end

local function owner(piece)
    return tonumber((piece.getGMNotes() or ""):match("^dz:faction:(%d+)$"))
end

local function occupant(ring, sector)
    for seat, index in ipairs(ring) do
        if index == sector then return seat end
    end
end

function Ring.start(play)
    local tokens, ring = {}, {}
    for seat = 1, play.count do ring[seat] = Ring.initial(seat, play.count) end
    for _, piece in ipairs(getObjects()) do
        local seat = owner(piece)
        if seat and ring[seat] then tokens[seat] = piece end
    end
    for seat = 1, play.count do
        local saved = play.ring and play.ring[seat]
        -- Earlier saves kept crests by their shields unless the players had
        -- already moved them onto the brass track.
        if not saved and tokens[seat] then
            local p = tokens[seat].getPosition()
            local distance = math.sqrt(p.x^2 + p.z^2)
            if distance >= 15.16 and distance <= 15.65 then saved = Ring.sectorAt(p) end
        end
        if saved and saved ~= ring[seat] then
            local other = occupant(ring, saved)
            if other then ring[other] = ring[seat] end
            ring[seat] = saved
        end
    end
    sectors, play.ring = ring, ring
    for seat, token in pairs(tokens) do
        token.use_grid, token.use_snap_points = false, false
        token.setScale({half, 1, half})
        Ring.home(token, play, seat)
    end
end

local scenery = {
    map=true, terrain=true, letters=true, storm=true, decal=true, inlay=true, table=true,
    hand=true, private=true, beacon=true,
}

-- A swap requires both landing sites to be clear. A locked piece on the
-- felt still takes space. The decorative layers under it do not.
local function blocks(piece, target)
    local tag = piece.getGMNotes() or ""
    if scenery[tag:match("^dz:([^:]+)")] or tag:match("^dz:bay:tray:") or piece.type == "3DText" then return false end
    local p = piece.getPosition()
    if not p.x or not p.z or (p.y and p.y < 0) then return false end
    if piece.type == "Tile" or piece.type == "Custom_Tile" then
        return (p.x - target[1])^2 + (p.z - target[3])^2 < (half + piece.getScale().x)^2
    end
    local bounds = piece.getBounds and piece.getBounds() or piece.getBoundsNormalized()
    local q = bounds.center or p
    local dx = math.max(0, math.abs(q.x - target[1]) - bounds.size.x / 2)
    local dz = math.max(0, math.abs(q.z - target[3]) - bounds.size.z / 2)
    return dx^2 + dz^2 < half^2
end

local function clear(play, seat, token, target)
    local ring = play.ring
    local other = occupant(ring, target)
    local a, b = spot(target), other and spot(ring[seat])
    local swap
    for _, piece in ipairs(getObjects()) do
        if other and owner(piece) == other then
            if swap or piece.getLock() or Motion.busy(piece) or
                (piece.held_by_color and piece.held_by_color ~= "") then return false end
            swap = piece
        -- The storm marker occupies the sector's outer corner and flies above the crests.
        elseif piece ~= token and piece.getGUID() ~= play.stormGuid and (blocks(piece, a) or (b and blocks(piece, b))) then
            return false
        end
    end
    return not other or swap ~= nil, other, swap
end

function Ring.drop(token, play, color)
    local seat = owner(token)
    local ring = play.ring
    if not seat or not ring or not ring[seat] then return end
    local p = token.getPosition()
    local r = math.sqrt(p.x^2 + p.z^2)
    local target = Ring.sectorAt(p)
    if r < 13.5 or r > 17.5 or target == ring[seat] or not Tabletop.canAct(seat, color) then
        return Ring.home(token, play, seat)
    end
    local free, other, swap = clear(play, seat, token, target)
    if not free then
        Tabletop.notify("Clear both spots and unlock the crests to trade sectors.", color)
        return Ring.home(token, play, seat)
    end
    if swap then
        ring[other] = ring[seat]
        Ring.home(swap, play, other)
    end
    ring[seat] = target
    Ring.home(token, play, seat)
    return true
end

return Ring
