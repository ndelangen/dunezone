local Beacon = {}
local active, restored
-- StrikeMark's cyan sight. TTS lights the lens from both sides, so use
-- a deeper blue at low opacity to keep the phase coin visible through it.
local mark, hot = Pieces.tint("#3FE0FF"), Pieces.tint("#D8FBFF")
local shadow, acrylic = Pieces.tint("#06323A"), Pieces.tint("#0C96FF")
acrylic.a = .21
local turn = 2 * math.pi
local clear = {r=0, g=0, b=0, a=0}

local function stroke(lines, color, width, points)
    lines[#lines + 1] = {points = points, color = color, thickness = width}
end

local function arc(lines, color, width, y, radius, start, length)
    local points, n = {}, length and math.ceil(length * 12) or 64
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

-- Leave breaks in the inner ring for the crosshairs. None of the strokes
-- on the glass overlap, even at the centre of the sight.
local function lens(y)
    local lines = {}
    arc(lines, hot, .013, y, .439)
    for i = 0, 3 do
        local axis = i * turn / 4
        arc(lines, mark, .023, y, .397, axis - .21, .42)
        arc(lines, mark, .012, y, .288, axis + .12, turn / 4 - .24)
        for j = 1, 5 do
            local a = axis + j * turn / 24
            local r = j == 3 and .355 or .38
            local x, z = math.cos(a), math.sin(a)
            stroke(lines, mark, .009, {{r*x, y, r*z}, {.398*x, y, .398*z}})
        end
    end
    cross(lines, hot, .021, y, .079, .345)
    arc(lines, mark, .011, y, .044)
    return lines
end

local function footprint(landed)
    local lines = {}
    local function trace(color, width, y)
        arc(lines, color, width, y, 0.8)
        -- On landing the shrinking lens occupies the middle of the target.
        if not landed then cross(lines, color, width, y, 0.13, 0.35) end
        for _, x in ipairs({-1, 1}) do
            for _, z in ipairs({-1, 1}) do
                stroke(lines, color, width, {
                    {0.71*x, y, 0.95*z}, {0.95*x, y, 0.95*z}, {0.95*x, y, 0.71*z}
                })
            end
        end
    end
    trace(shadow, landed and 0.059 or 0.088, 0)
    trace(mark, landed and 0.033 or 0.049, 0.016)
    if not landed then arc(lines, hot, 0.019, 0, 0.052) end
    return lines
end

local function disableColliders(object)
    if not object.getComponentsInChildren then return end
    for _, collider in ipairs(object.getComponentsInChildren("Collider")) do
        collider.set("enabled", false)
    end
end

-- TTS draws vector lines separately from the object's mesh. Keep their
-- transforms at the sight itself, with no visible block or physical surface.
local function layer(name, point, lines, mesh)
    local object = spawnObjectData({data = {
        Name = mesh and "Custom_Model" or "BlockSquare", GMNotes = "dz:beacon:" .. name,
        ColorDiffuse = mesh and {r=.055, g=.66, b=1, a=.17} or clear, CustomMesh = mesh,
        Locked = true, Hands = false,
        Tooltip = false, Sticky = false, DragSelectable = false, Snap = false, Grid = false,
        Transform = {posX = point.x, posY = point.y, posZ = point.z,
            rotX = 0, rotY = 0, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
    }})
    object.interactable, object.use_gravity = false, false
    disableColliders(object)
    if not mesh and object.getComponent then
        local renderer = object.getComponent("MeshRenderer")
        if renderer then renderer.set("enabled", false) end
    end
    object.setVectorLines(lines)
    return object
end

local function projection(home)
    local rays = {}
    for i = 0, 3 do
        local a = i * turn / 4
        local x, z = math.cos(a), math.sin(a)
        stroke(rays, mark, .012, {{.431*x, 1, .431*z}, {.793*x, 0, .793*z}})
    end
    local beam = layer("projection", {x=home.x, y=home.y+.07, z=home.z}, rays, {
        MeshURL=Pieces.model("/obj/battle/projection.obj"),
        ColliderURL=Pieces.model("/obj/battle/point-collider.obj"), Convex=true,
        TypeIndex=0, MaterialIndex=3, CastShadows=false,
        CustomShader={SpecularIntensity=0, SpecularSharpness=2, FresnelStrength=0}
    })
    -- TTS can add a child collider after the custom mesh loads.
    if beam.getComponentsInChildren then
        Wait.condition(function()
            if not beam.isDestroyed() then disableColliders(beam) end
        end, function() return beam.isDestroyed() or #beam.getComponentsInChildren("MeshCollider") > 0 end)
    end
    return beam
end

local function clearProjection(scene)
    for _, name in ipairs({"scan", "projection"}) do
        local object = scene[name]
        if object and not object.isDestroyed() then object.destruct() end
        scene[name] = nil
    end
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
    object.setVectorLines(lens(.145))
    return object
end

-- Keep the physical handle out of the save contract. A load can catch it in
-- someone's hand, halfway up the tracker or dissolving over a battle.
function Beacon.hide()
    local previous = active
    active = nil
    if previous then
        clearProjection(previous)
        for _, name in ipairs({"disc", "target", "dashes", "iris"}) do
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
    if scene.disc.isDestroyed() then return Beacon.hide() end
    local time = (Time and Time.time or 0) - scene.start
    local carrier = scene.carrier
    if carrier then
        if scene.dashes.isDestroyed() or scene.target.isDestroyed() then return Beacon.hide() end
        local ground = aim(scene)
        local center = {ground.x, ground.y, ground.z}
        scene.target.setPosition(center)
        scene.dashes.setPosition(center)
        local pulse = 1.02 + 0.02 * math.sin(time * turn * 1.1)
        scene.target.setScale({pulse, 1, pulse})
        scene.dashes.setRotation({0, math.deg(time * 0.4) % 360, 0})
    else
        if scene.scan.isDestroyed() then return Beacon.hide() end
        local home = scene.home
        local height = 1.52 + 0.05 * math.sin(time * 1.6)
        scene.disc.setPosition({home.x, home.y + height, home.z})
        local rotation = {0, math.deg(time * 0.25) % 360, 0}
        scene.disc.setRotation(rotation)
        local length = height - .15
        if not scene.projection.isDestroyed() then
            scene.projection.setScale({1, length, 1})
            scene.projection.setRotation(rotation)
        end
        local travel = (time * 0.7) % 1
        local radius = .45 + .36 * travel
        scene.scan.setPosition({home.x, home.y + .07 + length * (1 - travel), home.z})
        scene.scan.setScale({radius, 1, radius})
    end
    if Time and Time.time then
        Wait.frames(function()
            if scene.carrier == carrier then animate(scene) end
        end, carrier and 1 or 2)
    end
end

local function ticks(radius)
    local lines = {}
    for i = 0, 11 do arc(lines, mark, 0.036, 0, radius, i * turn / 12, 0.55 * turn / 12) end
    return lines
end

function Beacon.show(play, hover)
    Beacon.hide()
    local current = Phase.at(play)
    if not current or current.id ~= "battle" then return end
    local slot, coin = Phase.currentSpot(play)
    local home = {x=slot[1], y=slot[2]+.099, z=slot[3]}
    local scene = {home = home, hover = hover, coin = coin, disc = disc(home)}
    active = scene
    Motion.run(0, 0.56, function(t)
        if active ~= scene or scene.disc.isDestroyed() then return false end
        scene.disc.setPosition({home.x, home.y + 0.15 + 1.37*t, home.z})
        scene.disc.setRotation({0, 135 * (t - 1), 0})
    end, function()
        -- The Battle coin already has a rim. Project just one travelling
        -- ring in the air between it and the lens while the marker waits.
        local scan = {}
        arc(scan, mark, .028, 0, 1)
        scene.start = Time and Time.time or 0
        scene.projection = projection(home)
        scene.scan = layer("scan", home, scan)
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

function Beacon.held()
    return active and active.carrier and not active.disc.isDestroyed()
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
    if not handle(object) or not scene.start then return end
    if scene.carrier == color then return true end
    -- TTS can hold the disc away from the pointer. Keep it as the drag
    -- handle and draw the entire reticle on the map from the first frame.
    scene.carrier = color
    clearProjection(scene)
    if not scene.target then
        scene.target = layer("target", scene.home, footprint(false))
        scene.dashes = layer("dashes", scene.home, ticks(.5))
    end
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
    local iris = layer("iris", point, lens(0))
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
