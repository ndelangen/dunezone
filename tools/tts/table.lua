local Tabletop = {}
local brass = {r = 0.91, g = 0.66, b = 0.35}
local bronze = {r = 0.56, g = 0.34, b = 0.17}
local enamel = {r = 0.14, g = 0.34, b = 0.37}
local night = {r = 0.043, g = 0.082, b = 0.11}
local slate = {r = 0.09, g = 0.16, b = 0.19}

function Tabletop.radius(count)
    return 31 + math.max(0, count - 8) * 11 / 8
end

function Tabletop.scale(count)
    if count <= 8 then return 1 end
    -- Fit the two innermost corners of the public strip inside the seat's sector.
    return Tabletop.radius(count) / (9.6 + 8.7 / math.tan(math.pi / count))
end

function Tabletop.canAct(seat, color)
    local owner = seats[seat]
    return owner and color and (color == owner or
        (Player[color] and Player[color].host and Player[owner] and not Player[owner].seated))
end

function Tabletop.privateZone(object)
    for _, zone in ipairs(object.getZones()) do
        if zone.getGMNotes() == "dz:private" then return zone end
    end
end

-- A player can move a hidden zone. Keep private pieces hidden even outside it.
function Tabletop.onlyFor(object, owner)
    local hidden = {"Grey", "Black"}
    for _, color in ipairs(available) do
        if color ~= owner then hidden[#hidden + 1] = color end
    end
    object.setInvisibleTo(hidden)
end

-- Across and depth are measured on the full-size mat, from the player's side.
function Tabletop.station(count, seat, across, depth)
    local scale = Tabletop.scale(count)
    local angle = (seat - 1) * 2 * math.pi / count
    local x, z = across * scale, depth * scale - Tabletop.radius(count)
    return {x = x * math.cos(angle) - z * math.sin(angle), z = z * math.cos(angle) + x * math.sin(angle)}
end

local function transform(x, y, z, yaw, width, height, depth)
    return {
        posX = x, posY = y, posZ = z, rotX = 0, rotY = yaw, rotZ = 0,
        scaleX = width, scaleY = height, scaleZ = depth,
    }
end

-- A unit block inside the pedestal carries the linework in world inches.
-- The engraving sits just above the surface and has no collision shape.
local function engraving(seats, sides, edge)
    local lines = {}
    local function stroke(color, thickness, points, loop)
        lines[#lines + 1] = {color = color, thickness = thickness, points3 = points, loop = loop}
    end
    local function point(x, z, angle)
        local c, s = math.cos(angle), math.sin(angle)
        return {x = x * c - z * s, y = 1.024, z = z * c + x * s}
    end
    local function polygon(radius, count, offset)
        local points = {}
        for i = 1, count do points[i] = point(0, -radius, i * 2 * math.pi / count + offset) end
        return points
    end
    -- Narrow glints on both sides of the dark groove follow the cut of the table.
    local corner = math.pi / sides
    local function rim(inset)
        return polygon((edge - inset) / math.cos(corner), sides, corner)
    end
    stroke(brass, 0.07, rim(0.10), true)
    stroke(night, 0.14, rim(0.23), true)
    stroke(bronze, 0.055, rim(0.34), true)
    stroke(brass, 0.11, polygon(15.16, 144, 0), true)
    stroke(bronze, 0.055, polygon(15.65, 144, 0), true)
    for i = 1, 18 do
        local angle = i * math.pi / 9
        stroke(brass, 0.09, {point(15.28, 0, angle), point(15.85, 0, angle)}, false)
    end

    local radius, scale = Tabletop.radius(#seats), Tabletop.scale(#seats)
    for index, color in ipairs(seats) do
        local angle = (index - 1) * 2 * math.pi / #seats
        local function line(tint, width, loop, path)
            local points = {}
            for i, p in ipairs(path) do
                points[i] = point(p[1] * scale, p[2] * scale - radius, angle)
            end
            stroke(tint, width * scale, points, loop)
        end
        -- The clipped corners clear the hand, private area and public strip.
        local frame = {
            {-8.42, -5.42}, {-7.8, -6.04}, {7.8, -6.04}, {8.42, -5.42},
            {8.42, 9.02}, {7.98, 9.46}, {-7.98, 9.46}, {-8.42, 9.02},
        }
        line(bronze, 0.12, true, frame)
        local tint = stringColorToRGB(color)
        local accent = {r = tint.r, g = tint.g, b = tint.b}
        for _, side in ipairs({-1, 1}) do
            line(brass, 0.065, false, {
                {5.4 * side, -6.20}, {7.86 * side, -6.20}, {8.58 * side, -5.48}, {8.58 * side, -3.9},
            })
            line(enamel, 0.09, false, {
                {8.21 * side, -5.3}, {8.21 * side, 5.62}, {8.08 * side, 5.75},
            })
            line(accent, 0.15, false, {{8.62 * side, -3.55}, {8.62 * side, 1.65}})
            line(brass, 0.065, false, {
                {8.57 * side, 5.7}, {8.57 * side, 9.08}, {8.04 * side, 9.61}, {3.8 * side, 9.61},
            })
        end
        line(enamel, 0.08, false, {{-8.08, 5.75}, {8.08, 5.75}})
        line(accent, 0.11, false, {{-3.5, 9.61}, {3.5, 9.61}})
    end
    return lines
end

local function furniture(seats, sides, edge, playing)
    local signature = "dz:table:2:" .. table.concat(seats, ",")
    local existing, current = {}, true
    for _, object in ipairs(getObjects()) do
        local tag = object.getGMNotes() or ""
        if tag == "dz:private" and not playing then
            object.destruct()
        elseif tag == "dz:table" or tag:match("^dz:table:") then
            object.interactable = false
            existing[#existing + 1] = object
            if tag ~= signature then current = false end
        end
    end
    if current and #existing == 4 * (sides / 2) + 1 then return false end
    for _, object in ipairs(existing) do object.destruct() end

    local function block(color, placement, lines)
        local object = spawnObjectData({data = {
            Name = "BlockSquare", GMNotes = signature, Locked = true, DragSelectable = false,
            Tooltip = false, Sticky = false, Transform = placement,
            ColorDiffuse = {r = color.r, g = color.g, b = color.b, a = 1},
            AttachedVectorLines = lines,
        }})
        object.interactable = false
    end
    -- Each slab spans two opposite sides. All top slabs share one finish and height.
    local function layer(color, apothem, top, height)
        local width = 2 * apothem * math.tan(math.pi / sides)
        for i = 0, sides / 2 - 1 do
            block(color, transform(0, top - height / 2, 0, i * 360 / sides, width, height, 2 * apothem))
        end
    end
    layer(night, edge + 0.65, -0.27, 0.8)
    layer(bronze, edge + 0.53, -0.04, 0.23)
    layer(brass, edge + 0.24, 0.08, 0.12)
    layer(slate, edge, 0.5, 0.42)
    block(night, transform(0, -0.5, 0, 0, 1, 1, 1), engraving(seats, sides, edge))
    return true
end

local privateDepth = 11.4

-- Everything inside this circle clears the front of every hidden zone.
function Tabletop.publicRadius(count)
    return Tabletop.radius(count) - privateDepth * Tabletop.scale(count) / 2
end

local function zone(count, index, offset, width, depth, y, height)
    local scale = Tabletop.scale(count)
    local radius = Tabletop.radius(count) + offset * scale
    local angle = (index - 1) * 360 / count
    local x, z = radius * math.sin(math.rad(angle)), -radius * math.cos(math.rad(angle))
    return transform(x, y, z, (360 - angle) % 360, width * scale, height, depth * scale)
end

local function hands(seats, resized)
    local existing = {}
    for _, hand in ipairs(Hands.getHands()) do
        local color = hand.getData().FogColor
        if color then existing[color] = hand end
    end
    for index, color in ipairs(seats) do
        local t = zone(#seats, index, 5, 15, 1, 5.25, 7)
        if not existing[color] then
            spawnObjectData({data = {
                Name = "HandTrigger", FogColor = color, Locked = true, GMNotes = "dz:hand",
                Transform = t,
            }})
        elseif resized then
            -- Moving the existing zone lets the player keep their seat.
            Player[color].setHandTransform({
                position = {x = t.posX, y = t.posY, z = t.posZ}, rotation = {x = 0, y = t.rotY, z = 0},
                scale = {x = t.scaleX, y = t.scaleY, z = t.scaleZ},
            }, 1)
        end
        existing[color] = nil
    end
    for _, hand in pairs(existing) do
        if hand.getGMNotes() == "dz:hand" then hand.destruct() end
    end
end

-- The hidden area ends just before the shield. Keep saved zones intact on reload
-- so cards never pass through an unprotected frame.
function Tabletop.privacy(seats)
    local missing = {}
    for index, color in ipairs(seats) do missing[color] = index end
    for _, object in ipairs(getObjects()) do
        if object.getGMNotes() == "dz:private" then
            local color = object.getData().FogColor
            if missing[color] then
                missing[color] = nil
            else
                object.destruct()
            end
        end
    end
    for color, index in pairs(missing) do
        spawnObjectData({data = {
            Name = "FogOfWarTrigger", Locked = true, GMNotes = "dz:private",
            FogColor = color, FogHidePointers = true, FogReverseHiding = false, FogSeethrough = true,
            -- The bottom clears the tabletop by 0.01 inches.
            Transform = zone(#seats, index, 0, 16, privateDepth, 5.75, 10.48),
        }})
    end
end

function Tabletop.setup(seats, playing)
    local count = #seats
    local sides = 6 % count == 0 and 6 or 8 % count == 0 and 8 or 12
    -- Stations that span a corner need a wider border behind the hand.
    local edge = Tabletop.radius(count) + Tabletop.scale(count) * (sides % count == 0 and 6.8 or 7.75)
    local resized = furniture(seats, sides, edge, playing)
    hands(seats, resized)
end

return Tabletop
