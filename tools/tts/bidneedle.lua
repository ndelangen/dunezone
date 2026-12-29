-- The case stays aligned with the sectors. The face follows the player's
-- seat, while the countdown follows the long hand to their movable crest.
local BidNeedle = {}
local layers, headings, restored = {}, {}, false
-- Mesh and XML share the same buried pivot. The case extends .32 below
-- its origin. Leave .18 above a full stack on the .68 board surface.
local tau, y = 2 * math.pi, 10
local pivot, won, span
local arcs, parked = {}, {}
local revision = 0
local function clearance()
    local height, settling = 3.18, false
    for _, piece in ipairs(getObjects()) do
        if not piece.isDestroyed() and ((piece.getGMNotes() or ""):match("^dz:troop:") or piece.type == "Stack") then
            local p = piece.getPosition()
            local radius = math.sqrt(p.x*p.x + p.z*p.z)
            if radius <= bidPointer.tip + 1 and (not piece.held_by_color or piece.held_by_color == "") then
                local b = piece.getBounds and piece.getBounds() or piece.getBoundsNormalized()
                local top = .68 + b.size.y
                if piece.resting and b.center then top = math.max(top, b.center.y + b.size.y/2)
                elseif piece.resting == false then settling = true end
                -- The long hand descends as it sweeps across the map.
                local edge = math.min(radius + math.max(b.size.x or 0, b.size.z or 0)/2, bidPointer.tip)
                local drop = math.max(0, edge - bidPointer.start)*bidPointer.slope
                height = math.max(height, top + .18 + math.max(.32, bidPointer.depth + drop))
            end
        end
    end
    return height - y, settling
end

-- Wait for the most recent drop, including merges during the settling window.
-- A stale check must not move a later dial or a hidden hand.
function BidNeedle.stack(piece)
    if not layers.face or not ((piece.getGMNotes() or ""):match("^dz:troop:") or piece.type == "Stack") then return end
    revision = revision + 1
    local ticket, attempts = revision, 0
    local function measure()
        if ticket ~= revision then return end
        local nextPivot, settling = clearance()
        attempts = attempts + 1
        if settling and attempts < 10 then Wait.frames(measure, 12) end
        if nextPivot <= pivot + .001 then return end
        pivot = nextPivot
        for key, object in pairs(layers) do
            if not parked[key] and not object.isDestroyed() then
                object.setPosition({0, pivot, 0})
            end
        end
    end
    Wait.frames(measure, 12)
end

local function model(name)
    return {
        Name = "Custom_Model", Locked = true, Hands = false, Tooltip = false,
        Sticky = false, DragSelectable = false, Snap = false, Grid = false,
        CustomMesh = {
            MeshURL = Pieces.model("/obj/bidder/" .. name .. ".obj"),
            DiffuseURL = "https://dune.zone/obj/bidder/metal.png" .. mediaVersion,
            ColliderURL = Pieces.model("/obj/bidder/collider.obj"),
            MaterialIndex = 3, TypeIndex = 4, Convex = false, CastShadows = name:match("^timer") ~= nil,
            CustomShader = {SpecularIntensity = 0, SpecularSharpness = 2, FresnelStrength = 0}
        },
        Transform = {posX=0, posY=y, posZ=0, rotX=0, rotY=0, rotZ=0, scaleX=.01, scaleY=.01, scaleZ=.01}
    }
end

local function layer(tag, mesh, yaw, height)
    local object = spawnObjectData({data = {
        Name = "BlockSquare", GMNotes = "dz:auction:" .. tag, Locked = true, Hands = false,
        Tooltip = false, Sticky = false, DragSelectable = false, Snap = false, Grid = false,
        ChildObjects = mesh and {model(mesh)} or nil,
        Transform = {posX = 0, posY = height or pivot, posZ = 0,
            rotX = 0, rotY = yaw or 0, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
    }})
    object.interactable, object.use_gravity = false, false
    layers[tag] = object
    if height then parked[tag] = true end
    local function disable()
        if object.isDestroyed() or not object.getComponentsInChildren then return end
        for _, collider in ipairs(object.getComponentsInChildren("Collider")) do
            collider.set("enabled", false)
        end
    end
    disable()
    -- TTS can attach the child MeshCollider after reporting its parent loaded.
    if mesh and object.getComponentsInChildren then
        local function attached()
            return object.isDestroyed() or #object.getComponentsInChildren("MeshCollider") > 0
        end
        Wait.condition(disable, attached, 30, disable)
    end
    return object
end

local function stroke(lines, hex, width, points)
    lines[#lines+1] = {points=points, color=Pieces.tint(hex), thickness=width}
end

local function display(key, visible)
    if visible == (not parked[key]) then return end
    parked[key] = not visible
    layers[key].setPosition({0, visible and pivot or -15, 0})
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
    layers, headings, arcs, parked = {}, {}, {}, {}
    won, span = nil, nil
    revision = revision + 1
end

-- Lay closed brass sections backwards from the long hand. Each is half
-- the length of the previous one. Only the last, partial section needs
-- to change size between joins. Its two end caps meet the same radii
-- as the neighbouring section at every angle.
local sizes = bidPointer.timerArcs
local half = math.rad(sizes[#sizes]/2)
local function sweep()
    local remaining = span or 0
    local yaw = headings.hand and headings.hand.angle or 0
    for i, arc in ipairs(arcs) do
        local tip = i > #sizes
        local width = tip and remaining or sizes[i]
        if remaining > 0 and remaining >= width then
            local angle = (yaw - width/2) % 360
            if tip and arc.width ~= width then
                local a = math.rad(width/2)
                arc.object.setScale({math.sin(a)/math.sin(half), 1, math.cos(a)/math.cos(half)})
                arc.width = width
            end
            if arc.angle ~= angle then
                arc.object.setRotation({0, angle, 0})
                arc.angle = angle
            end
            display(arc.key, true)
            yaw, remaining = yaw - width, remaining - width
        else
            display(arc.key, false)
        end
    end
end

function BidNeedle.time(left)
    if not layers.warning or layers.warning.isDestroyed() then return end
    local tick = left and math.ceil(left*2) or 0
    display("warning", tick > 0 and tick <= 10 and tick%2 == 0)
    span = left and left*12 or 0
    sweep()
end

-- Always turn from the visible angle, even if a player passes mid-turn.
-- A stale animation must not rotate a later turn to the same seat.
local function rotate(key, target)
    local previous, object = headings[key], layers[key]
    if previous and previous.yaw == target then return end
    local move = {yaw=target}
    headings[key] = move
    local function turn(angle)
        move.angle = angle
        object.setRotation({0,angle,0})
        if key == "hand" then sweep() end
    end
    if not previous then
        turn(target)
        display(key, true)
        return
    end
    local start = object.getRotation().y
    local delta = (target - start + 180) % 360 - 180
    Motion.run(0, .34 + math.abs(delta)/420, function(t)
        if headings[key] ~= move or object.isDestroyed() then return false end
        turn((start + delta*t) % 360)
    end)
end

local function point(play, key, seat)
    if not seat then
        if headings[key] then display(key, false) end
        headings[key] = nil
        return
    end
    local sector = Storm.ring()[seat] or Ring.initial(seat, play.count)
    local _, yaw = Ring.snap(sector)
    if not layers[key] then layer(key, key, yaw) end
    rotate(key, yaw)
end

-- Pulse the short hand for ten seconds. Opening Pay or changing the next opener
-- redraws the same sale and must not restart the signal.
local function signal(bid)
    local hand = layers.high
    if not hand then return end
    if bid.turn or not bid.high then
        if won then hand.setVectorLines({}) end
        won = nil
        return
    end
    if won == bid then return end
    won = bid
    local last
    Motion.run(0, 10, function(_, t)
        if won ~= bid or hand.isDestroyed() then return false end
        local level = math.floor(16*math.sin(5*tau*t)^2 + .5)
        if level == last then return end
        last = level
        local lines = {}
        if level > 0 then
            local h, width = y+.036, .32*level/16
            stroke(lines, "#FFF3BC", width, {{0,h,4.14}, {0,h,8.29}})
            for _,side in ipairs({-1,1}) do
                stroke(lines, "#FFE498", width*.7, {{0,h,8.29},{side*.37,h,7.61}})
            end
        end
        hand.setVectorLines(lines)
    end)
end

function BidNeedle.show(play, bid, left)
    for _, object in pairs(layers) do
        if object.isDestroyed() then BidNeedle.clear() break end
    end
    local seat = bid.turn or bid.high
    if not seat then
        for i, color in ipairs(seats) do
            if Player[color] and Player[color].host then seat = i break end
        end
    end
    local yaw = Tabletop.seatYaw(play.count, seat or 1)
    if not layers.face then
        BidNeedle.clear()
        pivot = (clearance())
        layer("face", nil, yaw).setVectorLines(dial())
        layer("clock", "case")
        layer("warning", "warning", 0, -15)
        for i = 1, #sizes+1 do
            local mesh = "timer" .. math.min(i, #sizes)
            local key = i > #sizes and "tip" or mesh
            arcs[i] = {key=key, object=layer(key, mesh, 0, -15)}
        end
    end
    rotate("face", yaw)
    point(play, "hand", bid.turn)
    point(play, "high", bid.high)
    signal(bid)
    BidNeedle.time(left)
    return layers.face
end

return BidNeedle
