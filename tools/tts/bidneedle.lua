-- Project three independent layers from below the map. Only the hand rotates.
-- The face stays readable and the clock can sweep without rebuilding the controls.
local BidNeedle = {}
local face, hand, clock, angle, step
local tau, y = 2 * math.pi, 5
local ink, edge, brass = "#191617", "#362A23", "#D5A562"
local function layer(tag)
    local object = spawnObjectData({data = {
        Name = "BlockSquare", GMNotes = "dz:auction:" .. tag, Locked = true, Hands = false,
        Tooltip = false, Sticky = false, DragSelectable = false, Snap = false, Grid = false,
        Transform = {posX = 0, posY = -3.8, posZ = 0,
            rotX = 0, rotY = 0, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
    }})
    object.interactable = false
    return object
end

local function stroke(lines, hex, width, points)
    lines[#lines+1] = {points=points, color=Pieces.tint(hex), thickness=width}
end

local function polar(radius, a, height, z)
    return {radius*math.sin(a), height, (z or 0) + radius*math.cos(a)}
end

local function arc(points, radius, height, start, finish, n, z)
    for i = 0, n do
        points[#points+1] = polar(radius, start + (finish-start)*i/n, height, z)
    end
    return points
end

-- Join the two round ends on their common tangents, as on Dune Zone.
local function pointer()
    local lines, radius, nose, reach = {}, 4.20, 0.39, 14.34
    local a = math.acos((radius-nose)/reach)
    local function outline(height, width, color)
        local points = arc({}, radius, height, a, tau-a, 92)
        arc(points, nose, height, -a, a, 17, reach)
        points[#points+1] = points[1]
        stroke(lines, color, width, points)
    end
    outline(y, 0.37, ink)
    outline(y+.012, 0.235, brass)
    outline(y+.024, 0.155, edge)
    stroke(lines, "#FFDC92", 0.34, {polar(reach-.035,0,y+.03), polar(reach+.035,0,y+.03)})
    return lines
end

local function dial()
    local lines = {}
    local function circle(radius, h, width, color)
        -- Overlap the end caps. On a wide stroke, meeting at 360 leaves a slit.
        stroke(lines, color, width, arc({}, radius, y+h, 0, tau+.10, 128))
    end
    circle(1.97, .04, 4.02, ink)
    circle(3.96, .05, .044, brass)
    circle(3.78, .05, .115, "#473629")
    circle(3.38, .05, .022, "#8D6948")
    for i = 0, 29 do
        local a, major = tau*i/30, i%5 == 0
        stroke(lines, major and "#F9D89D" or "#AE855B", major and .058 or .032,
            {polar(3.65,a,y+.06), polar(major and 3.43 or 3.53,a,y+.06)})
    end
    for _,z in ipairs({1.56,-1.47}) do
        stroke(lines, "#836345", .023, {{-2.6,y+.06,z},{2.6,y+.06,z}})
    end
    return lines
end

local restored = false
function BidNeedle.clear()
    if not restored then
        -- Saved XML has obsolete click targets. Recreate it from the auction.
        for _, piece in ipairs(getObjects()) do
            if (piece.getGMNotes() or ""):match("^dz:auction:") then piece.destruct() end
        end
        restored = true
    end
    for _, piece in pairs({face, hand, clock}) do
        if not piece.isDestroyed() then piece.destruct() end
    end
    face, hand, clock, angle, step = nil, nil, nil, nil, nil
end

function BidNeedle.time(left)
    local tick = left and math.ceil(left*2) or 0
    if not clock or clock.isDestroyed() or tick == step then return end
    step = tick
    local lines = {}
    if tick > 0 then
        local warning = tick <= 10
        local flash = warning and tick%2 == 0
        local color = warning and (flash and "#FF5946" or "#FCA455") or "#FFCD72"
        local sweep = tau * tick/60
        stroke(lines, color, .122, arc({}, 3.78, y+.08, tau-sweep, tau, tick*2))
        if flash then
            stroke(lines, color, .076, arc({}, 3.95, y+.08, 0, tau, 100))
        end
    end
    clock.setVectorLines(lines)
end

function BidNeedle.point(play, seat, seconds)
    if not face or face.isDestroyed() or hand.isDestroyed() or clock.isDestroyed() then
        BidNeedle.clear()
        face, hand, clock = layer("face"), layer("hand"), layer("clock")
        face.setVectorLines(dial())
        hand.setVectorLines(pointer())
    end
    local sector = Storm.ring()[seat] or Ring.initial(seat, play.count)
    local _, yaw = Ring.snap(sector)
    if angle ~= yaw then
        if angle then hand.setRotationSmooth({0,yaw,0},false,true)
        else hand.setRotation({0,yaw,0}) end
        angle = yaw
    end
    BidNeedle.time(seconds)
    return face
end

return BidNeedle
