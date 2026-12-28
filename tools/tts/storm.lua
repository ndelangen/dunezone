local Storm = {}
local radius, count = 15.55, 18
local step = 2 * math.pi / count
local moving, wedge = false, nil

local function position(sector, lift)
    -- Leave the centre of this sector free for a faction crest.
    local angle = (sector + 0.8) * step
    return {radius * math.cos(angle), ringTop + 0.17 + (lift or 0), -radius * math.sin(angle)}
end

function Storm.ring()
    return Ring.sectors()
end

-- The first seat sits at a quarter turn. The storm travels counterclockwise and
-- has already passed any faction directly under it.
function Storm.distance(seat, storm, seatsCount, ring)
    local sector = ring and ring[seat] or Ring.initial(seat, seatsCount)
    return (storm - sector - 1) % count + 1
end

local function describe(marker, play)
    local ring = Storm.ring()
    local first, best = nil, count + 1
    for seat, name in ipairs(play.roster or {}) do
        local distance = Storm.distance(seat, play.storm, play.count, ring)
        if distance < best then first, best = name, distance end
    end
    local label = "Sector " .. (play.storm + 1)
    if first then label = label .. "\nFirst in storm order   " .. first:gsub("[%[%]<>]", "") end
    marker.setDescription(label .. "\nFlip to advance one sector, type a distance or drop on a sector.")
end

function Storm.refresh(play)
    local marker = play.stormGuid and getObjectFromGUID(play.stormGuid)
    if marker then describe(marker, play) end
end

-- Match Play's referenceSectors in src/shared/boards/geometry.ts.
-- The publisher cuts out polar territories. Measure from the centre so the
-- pattern continues across every cut on a custom board.
local function mark(map, play)
    local frame, dash, gap = 487.06, 5, 2
    local period = dash + gap
    local scale, center = map.getScale(), map.getPosition()
    local height = (Pieces.board.sector - center.y) / scale.y
    local lines = {}
    for _, segment in ipairs(play.sectors) do
        local a, b = segment[1], segment[2]
        local x, z = a[1] - 0.5, 0.5 - a[2]
        local dx, dz = b[1] - a[1], a[2] - b[2]
        local offset = math.sqrt(x*x + z*z) * frame
        local length = math.sqrt(dx*dx + dz*dz) * frame
        local points = {}
        local function point(distance, y)
            local t = (distance - offset) / length
            points[#points + 1] = {(x + dx*t) * 30 / scale.x, y, (z + dz*t) * 30 / scale.z}
        end
        for start = math.floor(offset / period) * period, offset + length, period do
            local first, last = math.max(offset, start), math.min(offset + length, start + dash)
            if last - first > 0.000001 then
                -- Dip into the board between dashes to keep one native line per stretch.
                if #points > 0 then point(start - gap / 2, 0) end
                point(first, height)
                point(last, height)
            end
        end
        if #points > 0 then
            lines[#lines + 1] = {points = points, color = {0.38, 0.22, 0.12}, thickness = 0.033 / scale.x}
        end
    end
    map.setVectorLines(lines)
end

-- TTS saves only RGB for a vector stroke. Fine arcs cover 28% of the sector,
-- matching Play's tint while leaving names and map artwork visible between them.
-- The polar terrain sits above the strokes, clipping them even during rotation.
local function sector()
    local lines, fill, border = {}, {}, {}
    local rim, rows = 14.93, 132
    local function point(r, fraction)
        local a = fraction * step
        return {r * math.cos(a), 0.5 + Pieces.board.wedge, -r * math.sin(a)}
    end
    for row = 1, rows - 1 do
        local r = rim * row / rows
        for i = 0, 5 do
            local f = row % 2 == 1 and i / 5 or 1 - i / 5
            fill[#fill + 1] = point(r, f)
        end
    end
    lines[1] = {points = fill, color = {0.79, 0.16, 0.16}, thickness = 0.28 * rim / rows}
    for i = 0, 24 do border[#border + 1] = point(rim, i / 24) end
    border[#border + 1] = point(0, 0)
    border[#border + 1] = point(rim, 0)
    lines[2] = {points = border, color = {0.94, 0.18, 0.05}, thickness = 0.087}
    return lines
end

local function aim(index)
    if wedge and not wedge.isDestroyed() then wedge.setRotation({0, index * 360 / count, 0}) end
end

-- Only the block below the table rotates. Its lines have no collider and
-- moving the storm never moves a token resting on the map.
local function drawStorm(play)
    wedge = play.wedgeGuid and getObjectFromGUID(play.wedgeGuid)
    if not wedge then
        wedge = spawnObjectData({data = {
            Name = "BlockSquare", Locked = true, GMNotes = "dz:storm", DragSelectable = false,
            Tooltip = false, Sticky = false, Snap = false, Grid = false,
            Transform = {posX = 0, posY = -0.5, posZ = 0, rotX = 0, rotY = 0, rotZ = 0,
                scaleX = 1, scaleY = 1, scaleZ = 1}
        }})
        if not wedge then return printToAll("Reopen the save to restore the storm wedge.") end
        play.wedgeGuid = wedge.getGUID()
    end
    wedge.interactable = false
    wedge.setVectorLines(sector())
    aim(play.storm)
end

local function settle(marker, play)
    aim(play.storm)
    marker.setRotation({0, 0, 0})
    marker.setPosition(position(play.storm))
    describe(marker, play)
    marker.setLock(false)
end

local function menu(target, play)
    target.clearContextMenu()
    target.addContextMenuItem("Toggle territory names", function()
        play.hideNames = not play.hideNames
        Lettering.start(play)
    end)
end

local function tracker(marker, play)
    menu(marker, play)
    play.stormGuid = marker.getGUID()
    marker.setName("Storm")
    marker.setColorTint({1, 0.18, 0.035})
    local size, scale = marker.getBoundsNormalized().size, marker.getScale()
    marker.setScale({scale.x / size.x, 0.26 * scale.y / size.y, scale.z / size.z})
    settle(marker, play)
    Pieces.relief(marker, "/vector/icon/storrm_standalone.svg", 0.76, 0.13, Pieces.tint("#FFE5AD"))
end

function Storm.start(map, play)
    mark(map, play)
    drawStorm(play)
    local marker = play.stormGuid and getObjectFromGUID(play.stormGuid)
    if marker then
        menu(marker, play)
        return settle(marker, play)
    end
    spawnObject({
        type = "backgammon_piece_white", position = position(play.storm, 0.4), sound = false,
        callback_function = function(object) tracker(object, play) end
    })
end

-- A flip carries the marker along the rim. A drop lets the sector catch
-- up to the marker by the shortest arc, including across sector zero.
local function move(play, delta, carry)
    local from = play.storm
    play.storm = (from + delta) % count
    moving = true
    local t, seconds = 0, math.min(4, 0.4 + (math.abs(delta) - 1) * 0.12)
    local function animate()
        local marker = getObjectFromGUID(play.stormGuid)
        if not marker then aim(play.storm) moving = false return end
        if t == 0 then
            marker.setLock(true)
            if not carry then
                marker.setRotation({0, 0, 0})
                marker.setPosition(position(play.storm))
            end
        end
        t = math.min(1, t + (Time and Time.delta_time or 1 / 60) / seconds)
        local eased = t * t * (3 - 2 * t)
        local index = from + delta * eased
        aim(index)
        if carry then
            local lift = math.min(1, math.sin(t * math.pi) * math.sqrt(math.abs(delta)))
            marker.setPosition(position(index, lift * 0.65))
            marker.setRotation({0, 360 * eased, 0})
        end
        if t < 1 then
            Wait.frames(animate, 1)
        else
            settle(marker, play)
            moving = false
        end
    end
    Wait.frames(animate, 1)
end

local function restingMarker(play)
    if moving or not play or not play.stormGuid then return end
    local marker = getObjectFromGUID(play.stormGuid)
    if marker and (not marker.held_by_color or marker.held_by_color == "") then return marker end
end

-- Cards and typed distances travel counterclockwise even when the shorter
-- route would go the other way.
function Storm.advance(play, sectors)
    if type(sectors) ~= "number" or sectors <= 0 or sectors % 1 ~= 0 or not restingMarker(play) then return false end
    move(play, -sectors, true)
    return true
end

function Storm.number(object, color, number, play)
    if not play or object.getGUID() ~= play.stormGuid then return end
    local player = Player[color]
    if player and (player.host or player.seated) and not Storm.advance(play, number) then
        printToColor("When the marker is at rest, type a positive number of sectors.", color)
    end
    return true
end

-- The opening roll and manual placement both land beside the crest.
function Storm.place(play, target)
    local marker = restingMarker(play)
    if not marker then return false end
    local delta = (target - play.storm + count / 2) % count - count / 2
    if delta == 0 then settle(marker, play) else move(play, delta, false) end
    return true
end

function Storm.drop(object, play)
    if not play or object.getGUID() ~= play.stormGuid then return end
    local p = object.getPosition()
    Storm.place(play, p.x * p.x + p.z * p.z <= 1 and play.storm or Ring.sectorAt(p))
end

function Storm.rotate(object, flip, oldFlip, play)
    if not play or object.getGUID() ~= play.stormGuid or flip == oldFlip or moving then return end
    move(play, -1, true)
end

return Storm
