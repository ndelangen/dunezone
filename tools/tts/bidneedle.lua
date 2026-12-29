-- The case stays aligned with the sectors. The face follows the player's
-- seat, while the countdown follows the long hand to their movable crest.
local BidNeedle = {}
local layers, headings, restored, step = {}, {}, false, 0
-- Mesh and XML share the same buried pivot. The case extends .32 below
-- its origin. Leave .18 above a full stack on the .68 board surface.
local tau, y = 2 * math.pi, 10
local pivot, won, tipOffset, lit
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
            local parked = ((key == "hand" or key == "high") and not headings[key]) or (key == "warning" and not lit)
            if not parked and not object.isDestroyed() then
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
            MaterialIndex = 3, TypeIndex = 4, Convex = false, CastShadows = false,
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
    layers, headings, step, won = {}, {}, 0, nil
    tipOffset, lit = nil, false
    revision = revision + 1
end

-- The dark foot sits just above the groove. The narrow glint follows the
-- inner edge, including the moving half-second at the front of the sweep.
local function sweep(start, finish, n, color, glint)
    local lines = {}
    stroke(lines, "#100D0C", .191, arc(3.66, y+.109, start, finish, n))
    stroke(lines, "#94602B", .155, arc(3.655, y+.128, start, finish, n))
    stroke(lines, color, .134, arc(3.655, y+.147, start, finish, n))
    stroke(lines, glint, .024, arc(3.605, y+.151, start, finish, n))
    return lines
end

local function alignTip()
    if tipOffset and headings.hand and not layers.tip.isDestroyed() then
        layers.tip.setRotation({0, (headings.hand.angle + tipOffset) % 360, 0})
    end
end

function BidNeedle.time(left)
    local hand, tip, warning = layers.hand, layers.tip, layers.warning
    if not hand or not tip or hand.isDestroyed() or tip.isDestroyed() or warning.isDestroyed() then return end
    local tick = left and math.ceil(left*2) or 0
    local flash = tick > 0 and tick <= 10 and tick%2 == 0
    local color = tick > 10 and "#FFCC69" or (flash and "#FF5946" or "#FCA455")
    local glint = tick > 10 and "#FFF0B7" or (flash and "#FFAC80" or "#FFDF8B")
    if flash ~= lit then
        lit = flash
        warning.setPosition({0, lit and pivot or -15, 0})
    end
    if tick ~= step then
        local start = tau * (1 - (tick-1)/60)
        hand.setVectorLines(tick > 1 and sweep(start, tau, (tick-1)*2, color, glint) or {})
        if tick == 0 then tip.setVectorLines({})
        elseif tick > 1 and (tick <= 10 or step <= 10) then
            tip.setVectorLines(sweep(0, tau/60, 3, color, glint))
        end
        step = tick
    end
    tipOffset = tick > 0 and (360 - left*12) or nil
    if tick == 1 then
        -- Shorten the final stroke so it never crosses the long hand.
        tip.setVectorLines(sweep(0, tau*left/30, 3, color, glint))
    end
    alignTip()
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
        if key == "hand" then alignTip() end
    end
    if not previous then
        turn(target)
        object.setPosition({0,pivot,0})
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
        if headings[key] then layers[key].setPosition({0,-15,0}) end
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
        layer("tip")
    end
    rotate("face", yaw)
    point(play, "hand", bid.turn)
    point(play, "high", bid.high)
    signal(bid)
    BidNeedle.time(left)
    return layers.face
end

return BidNeedle
