-- Separate vector layers keep the controls upright and the map free of colliders.
local BidNeedle = {}
local layers, headings, restored, step = {}, {}, false, 0
local tau, y = 2 * math.pi, 5
local ink, edge, brass = rimTints.body, rimTints.bevel, rimTints.brass

local function layer(tag)
    local object = spawnObjectData({data = {
        Name = "BlockSquare", GMNotes = "dz:auction:" .. tag, Locked = true, Hands = false,
        Tooltip = false, Sticky = false, DragSelectable = false, Snap = false, Grid = false,
        Transform = {posX = 0, posY = -3.8, posZ = 0,
            rotX = 0, rotY = 0, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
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

-- The long hand ends just before the crest. The short lozenge sits above
-- the long hand when the leading faction is still adjusting its bid.
local function needle(long)
    local lines, h = {}, long and y or y+.05
    local tip = long and ringRadius - 1.8 or 8.6
    local shoulder, width = tip - (long and 1.24 or 1.40), long and .32 or .48
    local color = long and "#FFE3A0" or "#FF994C"
    local function inlay(height, border, metal)
        stroke(lines, metal, (long and .095 or .18) + border, {{0,height,3.98},{0,height,shoulder-.47}})
        stroke(lines, metal, .105+border, {
            {0,height,shoulder-.54},{-width,height,shoulder},{0,height,tip},
            {width,height,shoulder},{0,height,shoulder-.54}
        })
    end
    inlay(h, .17, "#211714")
    inlay(h+.012, 0, color)
    stroke(lines, color, .13, {{0,h+.016,shoulder-.11},{0,h+.016,shoulder+.18}})
    return lines
end

local function dial()
    local lines = {}
    local function circle(radius, h, width, color)
        -- Overlap the end caps to avoid a slit across the wide centre stroke.
        stroke(lines, color, width, arc(radius, y+h, 0, tau+.10, 128))
    end
    circle(2.01, .09, 4.12, "#181516")
    circle(3.76, .10, .58, ink)
    circle(4.04, .11, .070, edge)
    circle(3.98, .11, .035, brass)
    circle(3.86, .11, .026, brass)
    circle(3.45, .11, .026, brass)
    circle(3.36, .11, .044, brass)
    -- Same sector boundaries and double brass lines as the board rim.
    for i = 0, ringSectors-1 do
        local a = tau*i/ringSectors + math.pi/2
        stroke(lines, brass, .039, {polar(3.46,a,y+.12), polar(3.85,a,y+.12)})
    end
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

local function point(play, key, seat)
    local hand = layers[key]
    if not seat then
        if hand and headings[key] then hand.setVectorLines({}) end
        headings[key] = nil
        return
    end
    local sector = Storm.ring()[seat] or Ring.initial(seat, play.count)
    local _, yaw = Ring.snap(sector)
    if headings[key] == yaw then return end
    if not hand then hand = layer(key) end
    if headings[key] then
        hand.setRotationSmooth({0,yaw,0},false,true)
    else
        hand.setRotation({0,yaw,0})
        hand.setVectorLines(needle(key == "hand"))
    end
    headings[key] = yaw
end

function BidNeedle.show(play, bid, left)
    for _, object in pairs(layers) do
        if object.isDestroyed() then BidNeedle.clear() break end
    end
    if not layers.face then
        BidNeedle.clear()
        layer("face").setVectorLines(dial())
        layer("clock")
        layer("tip")
    end
    point(play, "hand", bid.turn)
    point(play, "high", bid.high)
    BidNeedle.time(left)
    return layers.face
end

return BidNeedle
