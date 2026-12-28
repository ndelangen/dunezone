local BattlePlace = {}
local radius, markerHalf = 14.8, 1.08
-- BattleControls and battleCapsuleY use a 500px panel and a 250px reach.
-- White faces positive Z. The action row extends toward White on either side.
local px = 0.024
local top, foot = 112 * px, 149 * px
local areas = {
    {half = 250 * px, low = -top, high = top},
    {half = 94 * px, low = -foot, high = -top},
    {half = 5.45, low = top, high = 5.45}, -- the two rows of revealed cards
}
local scenery = {
    map=true, terrain=true, letters=true, storm=true, decal=true, inlay=true, table=true,
    phase=true, setup=true, tanks=true, bay=true, bribes=true, battle=true, beacon=true,
}

-- Expand each obstacle by the space the battle needs. The resulting rectangles
-- describe forbidden wheel-pair centres. A lock doesn't make a troop disappear.
local function obstacles(point)
    local blocked = {}
    local function reserve(p, w, d)
        for _, area in ipairs(areas) do
            local half = w + area.half
            blocked[#blocked+1] = {
                left = p.x - half, right = p.x + half,
                low = p.z - d - area.high, high = p.z + d - area.low,
            }
        end
    end
    -- Reserve the projected target once, regardless of how many beacon layers exist.
    if point then reserve(point, markerHalf, markerHalf) end
    for _, piece in ipairs(getObjects()) do
        local role = (piece.getGMNotes() or ""):match("^dz:([^:]+)")
        if not scenery[role] and piece.type ~= "3DText" then
            local p = piece.getPosition()
            if p.y > 0 and math.abs(p.x) < 19 and math.abs(p.z) < 19 then
                local box = piece.getBounds and piece.getBounds() or piece.getBoundsNormalized()
                reserve(box.center or p, box.size.x / 2 + 0.08, box.size.z / 2 + 0.08)
            end
        end
    end
    table.sort(blocked, function(a, b) return a.left < b.left end)
    return blocked
end

-- Each horizontal chord limits the left and right edges of all three strips.
-- Walk the gaps in order so even a narrow opening beside a stack is usable.
local function nearest(blocked, target, z)
    local limit = radius
    for _, area in ipairs(areas) do
        local far = math.max(math.abs(z + area.low), math.abs(z + area.high))
        if far >= radius then return end
        limit = math.min(limit, math.sqrt(radius^2 - far^2) - area.half)
    end
    local left, best = -limit, nil
    local function gap(right)
        if right < left then return end
        local x = math.max(left, math.min(target, right))
        if not best or math.abs(x-target) < math.abs(best-target) then best = x end
    end
    for _, box in ipairs(blocked) do
        if box.left > limit or left > limit then break end
        if z > box.low and z < box.high then
            gap(box.left)
            left = math.max(left, box.right)
        end
    end
    gap(limit)
    return best
end

function BattlePlace.choose(play, point, above)
    if above == nil then above = point.z <= 0 end
    local side = above and 1 or -1
    local goal = math.max(px, side * point.z + 250 * px)
    local minimum = math.max(px, side * point.z + (above and foot or top) + markerHalf)
    local blocked = obstacles(point)
    local best, distance
    local function try(depth)
        if depth < minimum - 0.0001 then return end
        local offset = math.abs(depth - goal)
        if best and best.x == 0 and distance <= offset then return end
        local z = depth * side
        local x = nearest(blocked, 0, z)
        if x and (not best or math.abs(x) < math.abs(best.x)
            or math.abs(x) == math.abs(best.x) and offset < distance) then
            best, distance = {x=x, y=0.93, z=z}, offset
        end
    end

    -- Keep the panel on the centre line where possible. A clear row can be
    -- arbitrarily narrow between stacks or between a stack and the rim.
    try(goal)
    if best and best.x == 0 then return best end
    try(minimum)
    local function atRim(x)
        if best and math.abs(x) > math.abs(best.x) then return end
        local limit = radius
        for _, area in ipairs(areas) do
            local edge = math.abs(x) + area.half
            if edge >= radius then return end
            local extent = math.sqrt(radius^2 - edge^2)
            limit = math.min(limit, extent - (above and area.high or -area.low))
        end
        try(limit)
    end
    atRim(0)
    for _, box in ipairs(blocked) do
        try(side * box.low)
        try(side * box.high)
        atRim(box.left)
        atRim(box.right)
    end
    return best
end

-- The board may have changed since the players chose their sides.
function BattlePlace.clear(play, center)
    if not center then return false end
    local battle = play.battle
    local point = battle and battle.point
    if point then
        local above = battle.above
        if above == nil then above = center.z > point.z end
        local reach = above and center.z - foot - point.z or point.z - center.z - top
        if reach < markerHalf - 0.0001 then return false end
    end
    local x = nearest(obstacles(point), center.x, center.z)
    -- Saved positions can round a point on the edge of a gap.
    return x ~= nil and math.abs(x - center.x) < 0.0001
end

return BattlePlace
