local Storm = {}
local count = ringSectors
local step = 2 * math.pi / count
local moving, wedge, heldFor

local function position(sector, lift)
    -- The wind symbol is off-centre on the artwork so a crest can share the sector.
    local a = (sector + 0.5) * step
    local r, t = stormArt.radial, stormArt.tangent
    return {r * math.cos(a) - t * math.sin(a), ringTop + 0.17 + (lift or 0),
        -r * math.sin(a) - t * math.cos(a)}
end

local function heading(sector)
    return {0, 90 + (sector + 0.5) * 360 / count, 0}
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

-- The marker may finish loading after the opening medallion. Also check the
-- saved step, since a reload loses the lock's script-side interaction flag.
local function reserved(play)
    if heldFor == play then return true end
    local opening = play.opening
    local step = opening and opening.steps and opening.steps[opening.index]
    return (opening and opening.spinning) or (step and step.kind == "storm")
end

local function lock(marker, locked)
    marker.interactable = not locked
    marker.setLock(not not locked)
end

function Storm.hold(play, locked)
    heldFor = locked and play or nil
    local marker = play.stormGuid and getObjectFromGUID(play.stormGuid)
    if marker then lock(marker, moving or reserved(play)) end
end

function Storm.refresh(play)
    if moving then return end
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

-- Both models turn about the board centre. Their small colliders sit below
-- the table. The polar pieces stand above the tint, including on custom maps.
local function layer(name, height, tint, texture)
    return {
        Name = "Custom_Model", Locked = true, Tooltip = false, DragSelectable = false,
        Hands = false, Sticky = false, Snap = false, Grid = false, ColorDiffuse = tint,
        CustomMesh = {
            MeshURL = Pieces.model("/obj/storm/" .. name .. ".obj"), DiffuseURL = texture,
            ColliderURL = Pieces.model("/obj/copperplate/collider.obj"),
            MaterialIndex = 3, TypeIndex = 4, Convex = false, CastShadows = false,
            CustomShader = {SpecularIntensity = 0, SpecularSharpness = 2, FresnelStrength = 0}
        },
        Transform = {posX = 0, posY = 0.5 + height, posZ = 0, rotX = 0, rotY = 0, rotZ = 0,
            scaleX = 0.01, scaleY = 0.01, scaleZ = 0.01}
    }
end

local function aim(index)
    if wedge and not wedge.isDestroyed() then wedge.setRotation({0, index * 360 / count, 0}) end
end

local function drawStorm(play)
    wedge = play.wedgeGuid and getObjectFromGUID(play.wedgeGuid)
    if wedge and wedge.memo ~= mediaVersion then
        wedge.destruct()
        wedge = nil
    end
    if not wedge then
        local tint = Pieces.tint(stormArt.tint)
        tint.a = stormArt.alpha
        wedge = spawnObjectData({data = {
            Name = "BlockSquare", Locked = true, GMNotes = "dz:storm", DragSelectable = false,
            Tooltip = false, Sticky = false, Snap = false, Grid = false,
            ChildObjects = {
                layer("sector", Pieces.board.wedge, tint),
                layer("marker", 0.744, nil, "https://dune.zone/obj/storm/marker.png" .. mediaVersion)
            },
            Transform = {posX = 0, posY = -0.5, posZ = 0, rotX = 0, rotY = 0, rotZ = 0,
                scaleX = 1, scaleY = 1, scaleZ = 1}
        }})
        if not wedge then return printToAll("Reopen the save to restore the storm wedge.") end
        wedge.memo = mediaVersion
        play.wedgeGuid = wedge.getGUID()
    end
    wedge.interactable = false
    -- Older saves keep the red outline on the storm's parent object.
    wedge.setVectorLines({})
    aim(moving and moving.index or play.storm)
end

local function settle(marker, play)
    aim(play.storm)
    if not marker then return end
    marker.setRotation(heading(play.storm))
    marker.setPosition(position(play.storm))
    describe(marker, play)
    lock(marker, reserved(play))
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
    if marker.memo ~= "winds" then
        for _, old in ipairs(marker.getAttachments() or {}) do
            if old.gm_notes == "/obj/icon/storrm_standalone.obj" then marker.removeAttachment(old.index).destruct() end
        end
        marker.memo = "winds"
    end
    marker.setColorTint(Pieces.tint("#F5C572"))
    local size, scale = marker.getBoundsNormalized().size, marker.getScale()
    marker.setScale({0.70 * scale.x / size.x, 0.18 * scale.y / size.y, 0.70 * scale.z / size.z})
    if moving then
        lock(marker, true)
    else
        settle(marker, play)
    end
    Pieces.relief(marker, "/vector/icon/storrm_standalone.svg", 0.52, 0.09, Pieces.tint("#822D18"), 0, true)
end

local function spawnMarker(play)
    local sector = moving and moving.carry and moving.index or play.storm
    spawnObject({
        type = "backgammon_piece_white", position = position(sector, 0.4), sound = false,
        callback_function = function(object) tracker(object, play) end
    })
end

function Storm.start(map, play)
    mark(map, play)
    drawStorm(play)
    local marker = play.stormGuid and getObjectFromGUID(play.stormGuid)
    if marker then
        if marker.memo ~= "winds" then return tracker(marker, play) end
        menu(marker, play)
        return settle(marker, play)
    end
    spawnMarker(play)
end

-- A covered map clears both GUIDs. Replace only a piece the table still
-- expects, leaving the other piece and any spin in progress alone.
function Storm.destroy(object, play)
    local id = object.getGUID()
    if not id or (id ~= play.stormGuid and id ~= play.wedgeGuid) then return end
    Wait.frames(function()
        if not object.isDestroyed() then return end
        if id == play.stormGuid then spawnMarker(play)
        elseif id == play.wedgeGuid then drawStorm(play) end
    end, 1)
end

-- A flip carries the marker along the rim. A drop lets the sector catch
-- up to the marker by the shortest arc, including across sector zero.
local function move(play, delta, carry, afterSpin)
    local from = play.storm
    play.storm = (from + delta) % count
    moving = {index = from, carry = carry}
    local t, seconds = 0, afterSpin and 5.6 or math.min(4, 0.4 + (math.abs(delta) - 1) * 0.12)
    local function animate()
        local marker = play.stormGuid and getObjectFromGUID(play.stormGuid)
        if t == 0 and marker then
            marker.setLock(true)
            if not carry then
                marker.setRotation(heading(play.storm))
                marker.setPosition(position(play.storm))
            end
        end
        t = math.min(1, t + (Time and Time.delta_time or 1 / 60) / seconds)
        local eased = t * t * (3 - 2 * t)
        -- The opening spin reaches top speed a third of the way through.
        -- The final second takes the winds slowly over the last divider.
        if afterSpin then eased = 1 - (1 - t)^3 * (1 + 3*t) end
        local index = from + delta * eased
        moving.index = index
        aim(index)
        if carry and marker then
            local lift
            if afterSpin then
                -- Rise over the first crest and descend over the last half-sector.
                lift = math.min(1, math.sqrt(2 * math.abs(delta) * math.min(eased, 1 - eased)))
            else
                lift = math.min(1, math.sin(t * math.pi) * math.sqrt(math.abs(delta)))
            end
            marker.setPosition(position(index, lift * 0.65))
            marker.setRotation(heading(index))
        end
        if t < 1 then
            Wait.frames(animate, 1)
        else
            settle(marker, play)
            moving = nil
            if afterSpin then afterSpin() end
        end
    end
    Wait.frames(animate, 1)
end

local function restingMarker(play, spin)
    if moving or not play or not play.stormGuid or (not spin and reserved(play)) then return end
    local marker = getObjectFromGUID(play.stormGuid)
    if marker and (not marker.held_by_color or marker.held_by_color == "") then return marker end
end

-- The two players already chose the distance. Two extra laps let even zero
-- spin, and move records the exact destination before scheduling a frame.
function Storm.spin(play, distance, done)
    if type(distance) ~= "number" or distance < 0 or distance > 40 or distance % 1 ~= 0 or not done then return false end
    if play and play.opening and play.opening.spinning then return false end
    local marker = restingMarker(play, true)
    if not marker or marker.spawning or marker.loading_custom or not wedge or wedge.isDestroyed()
        or wedge.spawning or wedge.loading_custom or wedge.getGUID() ~= play.wedgeGuid then return false end
    lock(marker, true)
    move(play, -2 * count - distance, true, done)
    return true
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
    if moving or reserved(play) then return true end
    local player = Player[color]
    if player and (player.host or player.seated) and not Storm.advance(play, number) then
        printToColor("When the marker is at rest, type a positive number of sectors.", color)
    end
    return true
end

function Storm.place(play, target)
    local marker = restingMarker(play)
    if not marker then return false end
    local delta = (target - play.storm + count / 2) % count - count / 2
    if delta == 0 then settle(marker, play) else move(play, delta, false) end
    return true
end

function Storm.drop(object, play)
    if not play or object.getGUID() ~= play.stormGuid or moving then return end
    if reserved(play) then return settle(object, play) end
    local p = object.getPosition()
    Storm.place(play, p.x * p.x + p.z * p.z <= 1 and play.storm or Ring.sectorAt(p))
end

function Storm.rotate(object, flip, oldFlip, play)
    if not play or object.getGUID() ~= play.stormGuid or flip == oldFlip or moving or reserved(play) then return end
    move(play, -1, true)
end

return Storm
