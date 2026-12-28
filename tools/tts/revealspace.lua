local RevealSpace = {}

-- Full-size cards keep the same spacing even at a table with smaller wheels.
local width, depth = 2.12, 3.25
local corner = math.sqrt(width^2 + depth^2) / 2
local epsilon = 0.0001

-- Cards can cover the board and its lettering. Reserve the beacon and
-- result controls once, regardless of how many objects draw them.
local scenery = {
    map=true, terrain=true, letters=true, storm=true, decal=true, inlay=true, table=true,
    hand=true, private=true, bribes=true, beacon=true, battle=true,
}

-- Check the table again before opening either case. The countdown leaves
-- time to move pieces, and the original layout reserved just one row.
local function obstacles(radius, current, battle)
    local boxes = {}
    local function add(x, z, w, d)
        if math.abs(x) > radius + w or math.abs(z) > radius + d then return end
        boxes[#boxes+1] = {x=x, z=z, half=w, deep=d, c=1, s=0}
    end
    if battle and battle.point then add(battle.point.x, battle.point.z, 1, 1) end
    if battle and battle.center then
        add(battle.center.x, battle.center.z - 3.13, 2.26, .45)
    end
    for _, piece in ipairs(getObjects()) do
        local role = (piece.getGMNotes() or ""):match("^dz:([^:]+)")
        if not current[piece.getGUID()] and not scenery[role] and piece.type ~= "3DText" then
            local box = piece.getBounds and piece.getBounds() or piece.type and piece.getBoundsNormalized()
            if box and box.size then
                local p = piece.getPosition()
                local center = box.center or p
                local w, d = box.size.x/2 + 0.08, box.size.z/2 + 0.08
                if (center.y or p.y or 0) > 0 then add(center.x, center.z, w, d) end
                local target = piece.getPositionSmooth and piece.getPositionSmooth()
                if target and (target.y or 0) > 0 then
                    add(target.x + center.x - p.x, target.z + center.z - p.z, w, d)
                end
            end
        end
    end
    return boxes
end

local function landingClear(wheel, boxes)
    for _, box in ipairs(boxes) do
        local dx = math.max(0, math.abs(wheel.x - box.x) - box.half)
        local dz = math.max(0, math.abs(wheel.z - box.z) - box.deep)
        if dx*dx + dz*dz < wheel.radius^2 then return false end
    end
    return true
end

local function count(case)
    local cards = 0
    for _, piece in ipairs(case and case.getObjects() or {}) do
        local tag = piece.gm_notes or ""
        if not tag:match("^dz:leader:") and tag ~= "dz:spice" then cards = cards + 1 end
    end
    return cards
end

-- Project each previous row onto this row's axes. The two wheels normally
-- choose parallel rows, but an older save can have two independent headings.
local function clear(row, occupied)
    for _, other in ipairs(occupied) do
        local dx, dz = row.x - other.x, row.z - other.z
        local across = math.abs(row.c*dx - row.s*dz)
        local out = math.abs(row.s*dx + row.c*dz)
        local w, h = other.radius, other.radius
        if not other.radius then
            local c = math.abs(row.c*other.c + row.s*other.s)
            local s = math.abs(row.s*other.c - row.c*other.s)
            w, h = c*other.half + s*other.deep, s*other.half + c*other.deep
        end
        if across + epsilon < row.half + w and out + epsilon < depth/2 + h then return false end
    end
    return true
end

local function place(spot, pair, limit, occupied)
    local yaw = spot.cardYaw or spot.yaw
    local c, s = math.cos(math.rad(yaw)), math.sin(math.rad(yaw))
    local x, z = spot.x + (spot.shiftX or 0), spot.z + (spot.shiftZ or 0)
    local across, out = c*x - s*z, s*x + c*z
    local offset = pair and width/2 or 0
    local function try(target, distance)
        -- Cut a chord through the public area at the desired depth. Slide
        -- the whole pair along it so the two cards can never squeeze together.
        if math.abs(distance) > limit then return false end
        local room = math.sqrt(limit^2 - distance^2) - offset
        if room < 0 then return false end
        local u = math.max(-room, math.min(target, room))
        local row = {x = c*u + s*distance, z = c*distance - s*u, c = c, s = s,
            half = offset + width/2, deep = depth/2}
        if not clear(row, occupied) then return false end
        occupied[#occupied+1] = row
        local function slot(delta)
            spot.cards[#spot.cards+1] = {x = row.x + c*delta, z = row.z - s*delta, yaw = yaw}
        end
        slot(-offset)
        if pair then slot(offset) end
        return true
    end
    -- Keep normal rows in front. Try the opposite side when another wheel
    -- or its cards occupy that space. Long plans can use adjacent columns.
    local first = 2.25 * spot.sz + 1.72
    local desired = first + math.floor(#spot.cards / 2) * depth
    if try(across, out + desired) then return true end
    for column = 0, math.ceil(limit / width) do
        for gap = first, 2 * limit, depth do
            for _, side in ipairs({1, -1}) do
                local u = across + side * column * 2 * width
                if try(u, out + gap) or try(u, out - gap) then return true end
                if column == 0 then break end
            end
        end
    end
    return false
end

-- Reserve full-size positions before either case opens. Cards in a raised
-- fan use these positions when the battle ends.
function RevealSpace.arrange(plans, play)
    local radius = Tabletop.publicRadius(#seats)
    local current, total = {}, 0
    for _, entry in ipairs(plans) do
        local spot = entry.spot
        entry.cardCount = count(entry.case)
        total = total + entry.cardCount
        spot.cards = {}
        local id = spot.wheel or (entry.wheel and entry.wheel.getGUID())
        if id then current[id] = true end
    end
    if total * width * depth > math.pi * radius^2 then return false end
    local occupied = obstacles(radius, current, play and play.battle)
    local wheels = {}
    for _, entry in ipairs(plans) do
        local spot = entry.spot
        local wheel = {x = spot.x, z = spot.z, radius = 2.25 * math.max(spot.sx, spot.sz)}
        if spot.home and not landingClear(wheel, occupied) then return false end
        wheels[#wheels+1] = wheel
    end
    -- Only cards can drift into the gap between the wheels. Keep that
    -- gap free for the result controls, including narrower legacy pairs.
    if play and play.battle and play.battle.center then
        local center = play.battle.center
        occupied[#occupied+1] = {x=center.x,z=center.z,half=1.24,deep=1.3,c=1,s=0}
    end
    for _, wheel in ipairs(wheels) do occupied[#occupied+1] = wheel end
    for _, entry in ipairs(plans) do
        local n = entry.cardCount
        for i = 1, n, 2 do
            if not place(entry.spot, i < n, radius - corner, occupied) then return false end
        end
    end
    return true
end

return RevealSpace
