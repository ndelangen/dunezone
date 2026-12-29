local Beacon = {}
local active, restored
local mark = Pieces.tint(battleColors.target)
local hot = Pieces.tint(battleColors.targetHot)
local shadow = Pieces.tint(battleColors.targetUnderlay)
local acrylic = Pieces.tint(battleColors.targetAcrylic)
local turn = 2 * math.pi
local lift = 5

local function stroke(lines, color, width, points)
    lines[#lines + 1] = {points = points, color = color, thickness = width}
end

local function arc(lines, color, width, y, radius, start, length)
    local points, n = {}, length and 5 or 56
    for i = 0, n do
        local a = (start or 0) + (length or turn) * i / n
        points[i + 1] = {radius * math.cos(a), y, radius * math.sin(a)}
    end
    stroke(lines, color, width, points)
end

local function cross(lines, color, width, y, inner, outer)
    for _, sign in ipairs({-1, 1}) do
        stroke(lines, color, width, {{inner * sign, y, 0}, {outer * sign, y, 0}})
        stroke(lines, color, width, {{0, y, inner * sign}, {0, y, outer * sign}})
    end
end

local function lens(y)
    local lines = {}
    arc(lines, shadow, 0.067, y, 0.428)
    arc(lines, hot, 0.032, y + 0.006, 0.428)
    arc(lines, shadow, 0.035, y, 0.286)
    cross(lines, shadow, 0.066, y, 0.056, 0.375)
    cross(lines, hot, 0.026, y + 0.006, 0.056, 0.375)
    arc(lines, hot, 0.051, y, 0.024)
    return lines
end

local function footprint(landed)
    local lines = {}
    local function trace(color, width, y)
        arc(lines, color, width, y, 0.8)
        cross(lines, color, width, y, 0.11, 0.35)
        for _, x in ipairs({-1, 1}) do
            for _, z in ipairs({-1, 1}) do
                stroke(lines, color, width, {
                    {0.71*x, y, 0.95*z}, {0.95*x, y, 0.95*z}, {0.95*x, y, 0.71*z}
                })
            end
        end
    end
    trace(shadow, landed and 0.059 or 0.088, lift)
    trace(mark, landed and 0.033 or 0.049, lift + 0.004)
    arc(lines, hot, 0.044, lift + 0.006, 0.022)
    return lines
end

-- Each projection is a set of static strokes. Move its carrier below the table
-- so the lines can slide over stacks without adding colliders to the board.
local function layer(name, point, lines)
    local object = spawnObjectData({data = {
        Name = "BlockSquare", GMNotes = "dz:beacon:" .. name, Locked = true, Hands = false,
        Tooltip = false, Sticky = false, DragSelectable = false, Snap = false, Grid = false,
        Transform = {posX = point.x, posY = point.y - lift, posZ = point.z,
            rotX = 0, rotY = 0, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
    }})
    object.interactable = false
    object.setVectorLines(lines)
    return object
end

local function disc(point)
    local object = spawnObjectData({data = {
        Name = "backgammon_piece_white", Nickname = "Battle beacon", GMNotes = "dz:beacon",
        Description = "Drag onto the battlefield. Press Q or E to change phase.", ColorDiffuse = acrylic, Locked = true,
        Sticky = false, DragSelectable = false, Snap = false, Grid = false, Hands = false,
        Transform = {posX = point.x, posY = point.y + 0.15, posZ = point.z,
            rotX = 0, rotY = 0, rotZ = 0, scaleX = 1.05, scaleY = 0.6, scaleZ = 1.05}
    }})
    object.use_gravity, object.interactable = false, false
    local lines = lens(0.124)
    arc(lines, hot, 0.036, -0.123, 0.424)
    arc(lines, hot, 0.088, -0.123, 0.058)
    object.setVectorLines(lines)
    return object
end

-- Keep the physical handle out of the save contract. A load can catch it in
-- someone's hand, halfway up the tracker or dissolving over a battle.
function Beacon.hide()
    local previous = active
    active = nil
    if previous then
        for _, name in ipairs({"disc", "target", "dashes", "scan", "iris"}) do
            local object = previous[name]
            if object and not object.isDestroyed() then object.destruct() end
        end
    elseif not restored then
        restored = true
        for _, object in ipairs(getObjects()) do
            local tag = object.getGMNotes()
            if tag == "dz:beacon" or tag:match("^dz:beacon:") then object.destruct() end
        end
    end
end

local function aim(scene)
    local player = scene.carrier and Player[scene.carrier]
    local p = player and player.getPointerPosition and player.getPointerPosition() or scene.disc.getPosition()
    local point = {x = p.x, y = p.y, z = p.z}
    local height = scene.hover and scene.hover(point)
    point.y = height or Pieces.board.polarLettering
    return point
end

local function animate(scene)
    if active ~= scene then return end
    if scene.disc.isDestroyed() or scene.dashes.isDestroyed() or scene.target.isDestroyed() or scene.scan.isDestroyed() then
        return Beacon.hide()
    end
    local time = Time and Time.time or 0
    local travel = (time * 0.7) % 1
    local carrier = scene.carrier
    if carrier then
        local ground = aim(scene)
        local center = {ground.x, ground.y - lift, ground.z}
        scene.target.setPosition(center)
        scene.dashes.setPosition(center)
        scene.scan.setPosition(center)
    else
        local home = scene.home
        local height = 1.52 + 0.05 * math.sin(time * 1.6)
        scene.disc.setPosition({home.x, home.y + height, home.z})
        scene.disc.setRotation({0, math.deg(time * 0.25) % 360, 0})
        scene.scan.setPosition({home.x, home.y + (height - 0.065) * (1 - travel) - lift, home.z})
    end
    local pulse = 1.02 + 0.02 * math.sin(time * turn * 1.1)
    scene.target.setScale({pulse, 1, pulse})
    scene.dashes.setRotation({0, math.deg(time * 0.4) % 360, 0})
    local scale = 0.5 + 0.5 * travel
    scene.scan.setScale({scale, 1, scale})
    if Time and Time.time then
        Wait.frames(function()
            if scene.carrier == carrier then animate(scene) end
        end, carrier and 1 or 4)
    end
end

local function ticks(radius)
    local lines = {}
    for i = 0, 11 do arc(lines, mark, 0.036, lift, radius, i * turn / 12, 0.55 * turn / 12) end
    return lines
end

function Beacon.show(play, hover)
    Beacon.hide()
    local current = Phase.at(play)
    if not current or current.id ~= "battle" then return end
    local slot, coin = Phase.currentSpot(play)
    local home = {x=slot[1], y=slot[2]+.099, z=slot[3]}
    -- Leave the combat symbol clear until someone picks up the marker.
    local rim, scan = {}, {}
    arc(rim, shadow, .055, lift, .805)
    arc(scan, mark, 0.021, lift, 0.8)
    local scene = {
        home = home, hover = hover, coin = coin, disc = disc(home), target = layer("target", home, rim),
        dashes = layer("dashes", home, ticks(.825)), scan = layer("scan", home, scan)
    }
    active = scene
    Motion.run(0, 0.56, function(t)
        if active ~= scene or scene.disc.isDestroyed() then return false end
        scene.disc.setPosition({home.x, home.y + 0.15 + 1.37*t, home.z})
        scene.disc.setRotation({0, 135 * (t - 1), 0})
    end, function()
        scene.disc.setLock(false)
        scene.disc.interactable = true
        animate(scene)
    end)
end

local function handle(object)
    return active and active.disc and not active.disc.isDestroyed() and active.disc.getGUID() == object.getGUID()
end

function Beacon.lost(object)
    return active and active.disc and active.disc.getGUID() == object.getGUID()
end

-- From overhead the handle can cover the coin. Route the same turn keys
-- to the coin, except while a player is carrying the handle.
function Beacon.turn(object, play, color, spin, flip, oldSpin, oldFlip)
    local scene = active
    if scene and handle(object) and not scene.carrier and scene.coin and not scene.coin.isDestroyed() then
        Phase.turn(scene.coin, play, color, spin, flip, oldSpin, oldFlip)
    end
end

function Beacon.pick(object, color)
    local scene = active
    if not scene then return end
    if not handle(object) then return end
    if scene.carrier == color then return true end
    -- TTS can hold the disc away from the pointer. Keep it as the drag
    -- handle and draw the entire reticle on the map from the first frame.
    scene.carrier = color
    scene.target.setVectorLines(footprint(false))
    scene.dashes.setVectorLines(ticks(.5))
    object.setVectorLines({})
    Tabletop.onlyFor(object)
    animate(scene)
    return true
end

function Beacon.drop(object, color)
    if not active or not handle(object) or active.carrier and active.carrier ~= color then return end
    return aim(active)
end

function Beacon.mark(point)
    local landing = active and active.disc and not active.disc.isDestroyed()
    Beacon.hide()
    if not landing then return end
    local lines = footprint(true)
    local iris = layer("iris", point, lens(lift))
    local scene = {target = layer("target", point, lines), iris = iris}
    active = scene
    Motion.run(0, 0.36, function(t)
        if active ~= scene or iris.isDestroyed() then return false end
        local s = 1 - 0.95 * t
        iris.setScale({s, 1, s})
        iris.setRotation({0, 180*t, 0})
    end, function()
        iris.destruct()
        local opacity = 1
        Motion.run(0, 0.32, function(t)
            if active ~= scene or scene.target.isDestroyed() then return false end
            local nextOpacity = math.ceil((1 - t) * 8) / 8
            if nextOpacity == 0 or nextOpacity == opacity then return end
            for _, line in ipairs(lines) do
                local c = line.color
                line.color = {r = c.r, g = c.g, b = c.b, a = nextOpacity}
                line.thickness = line.thickness * nextOpacity / opacity
            end
            opacity = nextOpacity
            scene.target.setVectorLines(lines)
        end, function()
            scene.target.destruct()
            active = nil
        end)
    end)
end

return Beacon
