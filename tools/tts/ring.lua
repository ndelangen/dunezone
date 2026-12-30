local Ring = {depth = 0.22}
-- The board ends at 15.07 inches. Crests span 15.20 to 17.80 inches.
local radius = ringRadius
local half, count = 1.3, ringSectors
local step = 2 * math.pi / count
local sectors = {}

-- Keep the last landing while the crest travels to a shield, a spice pile
-- or another player. Only a drop on the ring changes storm order.
function Ring.sectors()
    return sectors
end

function Ring.initial(seat, seatsCount)
    return tableSizes[seatsCount - 1].seatSectors[seat]
end

function Ring.sectorAt(p)
    -- Unity positions are single precision. Round positions on a divider.
    return math.floor(math.atan2(-p.z, p.x) / step + 0.0000001) % count
end

local function spot(sector, faceDown)
    local angle = (sector + 0.5) * step
    -- Custom tiles pivot at the back face.
    local y = ringTop + 0.012 + (faceDown and Ring.depth or 0)
    return {radius * math.cos(angle), y, -radius * math.sin(angle)}
end

local function rotation(sector)
    return (90 + (sector + 0.5) * 360 / count) % 360
end

function Ring.snap(sector)
    return spot(sector), rotation(sector)
end

-- A fresh crest waits under its own socket while TTS loads the brass rail.
-- Recompute this for saves whose queue still points at the player's shield.
function Ring.stage(data, count)
    local seat = tonumber((data.GMNotes or ""):match("^dz:faction:(%d+)$"))
    if not seat then return end
    local p, yaw = Ring.snap(Ring.initial(seat, count))
    local t = data.Transform
    t.posX, t.posY, t.posZ, t.rotY = p[1], p[2] + 0.45, p[3], yaw
    t.scaleX, t.scaleY, t.scaleZ = half, 1, half
    return true
end

function Ring.rotation(play, seat)
    local sector = play.ring and play.ring[seat]
    if not sector then return 180 - (seat - 1) * 360 / play.count end
    return rotation(sector)
end

function Ring.tracking(turns)
    return turns and (turns.movement or turns.battle)
end

-- A turn may have ended while someone was holding the crest.
function Ring.faceDown(play, seat, original)
    if not Ring.tracking(play.turns) then return original end
    for _, id in ipairs(play.turns.done) do
        if play.order[id].seat == seat then return true end
    end
    return false
end

function Ring.home(token, play, seat, canRelease, down)
    local sector = play.ring and play.ring[seat]
    if not sector then
        local p = Tabletop.station(play.count, seat, 4.67, 7.6)
        local rotation = down ~= nil and {0, token.getRotation().y, down and 180 or 0} or nil
        return Motion.home(token, {p.x, 0.74, p.z}, rotation, nil, canRelease)
    end
    if down == nil then down = Ring.faceDown(play, seat, token.is_face_down) end
    Motion.home(token, spot(sector, down), {0, rotation(sector), down and 180 or 0}, nil, canRelease)
end

local function owner(piece)
    return tonumber((piece.getGMNotes() or ""):match("^dz:faction:(%d+)$"))
end

local function occupant(ring, sector)
    for seat, index in ipairs(ring) do
        if index == sector then return seat end
    end
end

-- Keep the home stations fixed as in Play. Moving a faction reveals the
-- original Dreamrules compass underneath. Only the flat rail supports pieces.
local function rim(homes)
    local parts, occupied = {}, {}
    for _, sector in ipairs(homes) do occupied[sector] = true end
    local function model(name, yaw, x, y, z, width, height, tint, support)
        parts[#parts+1] = {
            Name = "Custom_Model", Locked = true, Hands = false, Tooltip = false,
            DragSelectable = false, Grid = false, Snap = false, Sticky = false,
            ColorDiffuse = Pieces.tint(tint),
            CustomMesh = {
                MeshURL = Pieces.model("/obj/rim/"..name..".obj"),
                ColliderURL = Pieces.model(support and "/obj/rim/support.obj" or "/obj/copperplate/collider.obj"),
                MaterialIndex = 3, TypeIndex = 4, Convex = false, CastShadows = false,
                CustomShader = {SpecularIntensity = 0, SpecularSharpness = 2, FresnelStrength = 0}
            },
            Transform = {posX=x,posY=y,posZ=z,rotX=0,rotY=yaw,rotZ=0,scaleX=width,scaleY=height,scaleZ=width}
        }
    end
    for sector = 0,count-1 do
        local yaw = rotation(sector)
        local base = occupied[sector] and "station-" or "plain-"
        model(base .. "body", yaw, 0, 1, 0, .01, .01, rimTints.body, true)
        model(base .. "bevel", yaw, 0, 1, 0, .01, .01, rimTints.bevel)
        model(base .. "brass", yaw, 0, 1, 0, .01, .01, rimTints.brass)
        if occupied[sector] then
            local p = spot(sector)
            model("station-seat", yaw, 0, 1, 0, .01, .01, rimTints.seat)
            model("compass", yaw, p[1], ringTop + .477, p[3], .46, .22, "#211C16")
        end
    end
    return spawnObjectData({data={
        Name="BlockSquare", GMNotes="dz:inlay:rim", ChildObjects=parts, Locked=true,
        -- The brass sectors are children. The block at their shared origin
        -- would show through the translucent felt before troop placement.
        ColorDiffuse={r=0,g=0,b=0,a=0},
        Hands=false, Tooltip=false, DragSelectable=false, Sticky=false, Grid=false, Snap=false,
        Transform={posX=0,posY=-.5,posZ=0,rotX=0,rotY=0,rotZ=0,scaleX=1,scaleY=1,scaleZ=1}
    }})
end

-- TTS ignores scaleY on a custom tile. Older saves need one reload to
-- rebuild its sides and collider. Its GUID and both images stay the same.
local function fit(token)
    local tile = token.getCustomObject()
    if tile and tile.thickness and math.abs(tile.thickness - Ring.depth) > .001 then
        tile.thickness = Ring.depth
        token.setCustomObject(tile)
        token = token.reload()
    end
    token.use_grid, token.use_snap_points = false, false
    token.setScale({half, 1, half})
    return token
end

function Ring.start(play)
    local tokens, ring, savedFrame = {}, {}
    local revision = sceneryVersion .. ":clear:" .. play.count
    for seat = 1, play.count do ring[seat] = Ring.initial(seat, play.count) end
    for _, piece in ipairs(getObjects()) do
        if piece.getGMNotes() == "dz:inlay:rim" then
            if not savedFrame and piece.memo == revision then savedFrame = piece
            else piece.destruct() end
        end
        local seat = owner(piece)
        if seat and ring[seat] then tokens[seat] = fit(piece) end
    end
    local frame = savedFrame or rim(ring)
    frame.memo = revision
    frame.interactable = false
    for seat = 1, play.count do
        local saved = play.ring and play.ring[seat]
        -- Earlier saves kept crests by their shields unless the players had
        -- already moved them onto the brass track.
        if not saved and tokens[seat] then
            local p = tokens[seat].getPosition()
            local distance = math.sqrt(p.x^2 + p.z^2)
            if distance >= Tabletop.ring.inner and distance <= Tabletop.ring.outer then
                saved = Ring.sectorAt(p)
            end
        end
        if saved and saved ~= ring[seat] then
            local other = occupant(ring, saved)
            if other then ring[other] = ring[seat] end
            ring[seat] = saved
        end
    end
    sectors, play.ring = ring, ring
    -- Child colliders arrive after the parent block. Releasing a crest
    -- before the support is present lets it fall through to the felt.
    local supported = false
    local expires = Time and Time.time and Time.time + 60
    local function ready(token)
        if frame.isDestroyed() then return true end
        if not supported and not frame.spawning and not frame.loading_custom then
            local bounds = frame.getBoundsNormalized()
            supported = bounds.center.y + bounds.size.y / 2 >= ringTop - .001
        end
        if supported and not token.spawning and not token.loading_custom then return true end
        if not expires or Time.time < expires then return false end
        -- Remove a failed rail before releasing pieces. A late collider must
        -- never materialise above the crests. Reloading retries the model.
        if not supported then
            frame.destruct()
            printToAll("The ring did not load. Crests still mark storm order. Save and reload to retry.")
        end
        return true
    end
    local function land(seat, token)
        if token.isDestroyed() or play.ring ~= ring then return end
        if Motion.stowed(token) then
            if not ready(token) then return Wait.frames(function() land(seat, token) end, 2) end
            Motion.unstow(token, true)
        end
        Ring.home(token, play, seat, ready)
    end
    for seat, token in pairs(tokens) do land(seat, token) end
end

local scenery = {
    map=true, terrain=true, letters=true, storm=true, decal=true, inlay=true, table=true,
    hand=true, private=true, beacon=true,
}

-- A swap requires both landing sites to be clear. A locked piece on the
-- felt still takes space. The decorative layers under it do not.
local function blocks(piece, target)
    local tag = piece.getGMNotes() or ""
    -- A hovering alliance offer follows the crest after it moves.
    if tag:match("^dz:alliance:%d+$") and piece.use_gravity == false then return false end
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
        -- The storm marker rests beside the crest and flies above it.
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
    if r < 13.5 or r > Tabletop.ring.outer or target == ring[seat] then
        return Ring.home(token, play, seat)
    end
    if not Player[color] or not (Player[color].seated or Player[color].host) then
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
    return true, swap ~= nil
end

return Ring
