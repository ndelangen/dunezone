-- The case and clock stay aligned with the sectors. The control face
-- follows the player, and each hand follows its own movable crest.
local BidNeedle = {}
local layers, headings, restored, step = {}, {}, false, 0
local tau, y, pivot = 2 * math.pi, 5, -4

local function model(name)
    return {
        Name = "Custom_Model", Locked = true, Hands = false, Tooltip = false,
        Sticky = false, DragSelectable = false, Snap = false, Grid = false,
        CustomMesh = {
            MeshURL = Pieces.model("/obj/bidder/" .. name .. ".obj"),
            DiffuseURL = "https://dune.zone/obj/bidder/metal.png" .. mediaVersion,
            ColliderURL = Pieces.model("/obj/copperplate/collider.obj"),
            MaterialIndex = 3, TypeIndex = 4, Convex = false, CastShadows = false,
            CustomShader = {SpecularIntensity = 0, SpecularSharpness = 2, FresnelStrength = 0}
        },
        Transform = {posX=0, posY=y, posZ=0, rotX=0, rotY=0, rotZ=0, scaleX=.01, scaleY=.01, scaleZ=.01}
    }
end

local function layer(tag, mesh, yaw)
    local object = spawnObjectData({data = {
        Name = "BlockSquare", GMNotes = "dz:auction:" .. tag, Locked = true, Hands = false,
        Tooltip = false, Sticky = false, DragSelectable = false, Snap = false, Grid = false,
        ChildObjects = mesh and {model(mesh)} or nil,
        Transform = {posX = 0, posY = pivot, posZ = 0,
            rotX = 0, rotY = yaw or 0, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
    }})
    object.interactable = false
    layers[tag] = object
    return object
end

local function stroke(lines, hex, width, points)
    lines[#lines+1] = {points=points, color=Pieces.tint(hex), thickness=width}
end

local function polar(radius, a, height)
    return {radius*math.sin(a), height, radius*math.cos(a)}
end

local function arc(radius, height, start, finish, n)
    local points = {}
    for i = 0, n do
        points[#points+1] = polar(radius, start + (finish-start)*i/n, height)
    end
    return points
end

local function dial()
    local lines = {}
    for _,z in ipairs({1.56,-1.47}) do
        stroke(lines, rimTints.seat, .022, {{-2.57,y+.12,z},{2.57,y+.12,z}})
    end
    return lines
end

function BidNeedle.clear()
    if not restored then
        -- Saved XML has obsolete click targets. Recreate it from the auction.
        for _, piece in ipairs(getObjects()) do
            if (piece.getGMNotes() or ""):match("^dz:auction:") then piece.destruct() end
        end
        restored = true
    end
    for _, object in pairs(layers) do
        if not object.isDestroyed() then object.destruct() end
    end
    layers, headings, step = {}, {}, 0
end

-- Only the leading half-second of the arc moves each frame. It overlaps
-- the stationary remainder, which changes twice a second. At the end,
-- shorten the last stroke so its tail never wraps past twelve o'clock.
local function sweep(clock, tick, color, flash)
    local lines = {}
    if tick > 1 then
        local start = tau * (1 - (tick-1)/60)
        stroke(lines, color, .138, arc(3.655, y+.14, start, tau, (tick-1)*2))
    end
    if flash then stroke(lines, color, .092, arc(3.97, y+.14, 0, tau, 100)) end
    clock.setVectorLines(lines)
end

function BidNeedle.time(left)
    local clock, tip = layers.clock, layers.tip
    if not clock or not tip or clock.isDestroyed() or tip.isDestroyed() then return end
    local tick = left and math.ceil(left*2) or 0
    local flash = tick <= 10 and tick%2 == 0
    local color = tick > 10 and "#FFCC69" or (flash and "#FF5946" or "#FCA455")
    if tick ~= step then
        sweep(clock, tick, color, tick > 0 and flash)
        if tick == 0 then tip.setVectorLines({})
        elseif tick <= 10 or step <= 10 then
            local lines = {}
            stroke(lines, color, .138, arc(3.655, y+.14, 0, tau/60, 3))
            tip.setVectorLines(lines)
        end
        step = tick
    end
    if tick == 0 then return end
    if tick == 1 then
        local lines = {}
        stroke(lines, color, .138, arc(3.655, y+.14, 0, tau*left/30, 3))
        tip.setVectorLines(lines)
    end
    tip.setRotation({0, 360 - left*12, 0})
end

-- Always turn from the visible angle, even if a player passes mid-turn.
-- A stale animation must not rotate a later turn to the same seat.
local function rotate(key, target)
    local previous, object = headings[key], layers[key]
    if previous and previous.yaw == target then return end
    local move = {yaw=target}
    headings[key] = move
    if not previous then
        object.setRotation({0,target,0})
        object.setPosition({0,pivot,0})
        return
    end
    local start = object.getRotation().y
    local delta = (target - start + 180) % 360 - 180
    Motion.run(0, .34 + math.abs(delta)/420, function(t)
        if headings[key] ~= move or object.isDestroyed() then return false end
        object.setRotation({0, (start + delta*t) % 360, 0})
    end)
end

local function point(play, key, seat)
    if not seat then
        if headings[key] then layers[key].setPosition({0,pivot-3,0}) end
        headings[key] = nil
        return
    end
    local sector = Storm.ring()[seat] or Ring.initial(seat, play.count)
    local _, yaw = Ring.snap(sector)
    if not layers[key] then layer(key, key, yaw) end
    rotate(key, yaw)
end

function BidNeedle.show(play, bid, left)
    for _, object in pairs(layers) do
        if object.isDestroyed() then BidNeedle.clear() break end
    end
    local yaw = Tabletop.seatYaw(play.count, bid.turn or bid.high)
    if not layers.face then
        BidNeedle.clear()
        layer("face", nil, yaw).setVectorLines(dial())
        layer("clock", "case")
        layer("tip")
    end
    rotate("face", yaw)
    point(play, "hand", bid.turn)
    point(play, "high", bid.high)
    BidNeedle.time(left)
    return layers.face
end

return BidNeedle
