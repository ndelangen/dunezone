local Storm = {}
local radius, count = 15.55, 18
local step = 2 * math.pi / count
local moving, wedge = false, nil

local function position(sector, lift)
    local angle = (sector + 0.5) * step
    return {radius * math.cos(angle), 0.66 + (lift or 0), -radius * math.sin(angle)}
end

local function sectorAt(p)
    -- Round points on a divider before taking the sector, as Play does.
    local turn = math.atan2(-p.z, p.x) / step
    return math.floor(turn + 0.0000001) % count
end

-- A crest on the brass ring takes precedence over its seat. Crests at the
-- payment stations keep their seat's sector even when turned or flipped.
function Storm.ring()
    local ring = {}
    for _, piece in ipairs(getObjects()) do
        local seat = tonumber((piece.getGMNotes() or ""):match("^dz:faction:(%d+)$"))
        if seat then
            local p = piece.getPosition()
            local r = math.sqrt(p.x * p.x + p.z * p.z)
            if r >= 15.16 and r <= 15.65 then ring[seat] = sectorAt(p) end
        end
    end
    return ring
end

-- The first seat sits at a quarter turn. The storm travels counterclockwise and
-- has already passed any faction directly under it.
function Storm.distance(seat, storm, seatsCount, ring)
    local sector = ring and ring[seat] or math.floor(count / 4 - count * (seat - 1) / seatsCount)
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

-- The board image uses top-left coordinates in a thirty-inch square.
local function mark(map, play)
    local scale, center = map.getScale(), map.getPosition()
    local lines = {}
    local function point(p)
        return {(p[1] - 0.5) * 30 / scale.x, (Pieces.board.sector - center.y) / scale.y, (0.5 - p[2]) * 30 / scale.z}
    end
    for _, segment in ipairs(play.sectors) do
        lines[#lines + 1] = {
            points = {point(segment[1]), point(segment[2])},
            color = {0.38, 0.22, 0.12}, thickness = 0.033 / scale.x
        }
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
    menu(map, play)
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
            marker.setPosition(position(index, math.sin(t * math.pi) * 0.65))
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

-- Cards and typed distances travel counterclockwise even when the shorter
-- route would go the other way. Only a manual drop takes the shorter route.
function Storm.advance(play, sectors)
    if moving or not play or not play.stormGuid or type(sectors) ~= "number"
        or sectors <= 0 or sectors % 1 ~= 0 then return false end
    local marker = getObjectFromGUID(play.stormGuid)
    if not marker or (marker.held_by_color and marker.held_by_color ~= "") then return false end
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

function Storm.drop(object, play)
    if not play or not play.stormGuid or moving then return end
    if object.getGUID() ~= play.stormGuid then
        if (object.getGMNotes() or ""):match("^dz:faction:") then
            local marker = getObjectFromGUID(play.stormGuid)
            if marker then describe(marker, play) end
        end
        return
    end
    local p = object.getPosition()
    if p.x * p.x + p.z * p.z <= 1 then return settle(object, play) end
    local target = sectorAt(p)
    local delta = (target - play.storm + count / 2) % count - count / 2
    if delta == 0 then return settle(object, play) end
    move(play, delta, false)
end

function Storm.rotate(object, flip, oldFlip, play)
    if not play or object.getGUID() ~= play.stormGuid or flip == oldFlip or moving then return end
    move(play, -1, true)
end

return Storm
