local Tabletop = {ring = {inner = ringRadius - 1.34, outer = ringRadius + 1.34}}
local tableRoot = "https://dune.zone/obj/table/"
local finish = {r = 1, g = 1, b = 1, a = 0.98}
local surface

function Tabletop.isHandOrHidden(zone)
    return zone.type == "Hand" or zone.type == "HandTrigger" or zone.type == "Fog"
        or zone.type == "FogOfWar" or zone.type == "FogOfWarTrigger" or zone.type == "FogOfWarZone"
        or zone.getGMNotes() == "dz:private" or zone.getGMNotes() == "dz:hand"
end

-- A table can have extra hands or hidden zones beyond the faction shields.
function Tabletop.inHandOrHidden(piece)
    for _, zone in ipairs(piece.getZones()) do
        if Tabletop.isHandOrHidden(zone) then return true end
    end
    return false
end

function Tabletop.covers(zone, spot, inset)
    local p, size = zone.getPosition(), zone.getScale()
    local angle = math.rad(zone.getRotation().y)
    local dx, dz = spot.x - p.x, spot.z - p.z
    return math.abs(dx * math.cos(angle) - dz * math.sin(angle)) + inset < size.x/2
        and math.abs(dx * math.sin(angle) + dz * math.cos(angle)) + inset < size.z/2
end

function Tabletop.radius(count)
    return tableSizes[count - 1].radius
end

function Tabletop.scale(count)
    return tableSizes[count - 1].scale
end

-- The mesh stores half the wing width in world units. Leave a tenth of
-- an inch at each side so the fog ends just inside the bronze trim.
function Tabletop.privateWidth(count)
    local size = tableSizes[count - 1]
    return 2 * (size.width / size.scale - 0.1)
end

Tabletop.caseX, Tabletop.leaderRail = 6.15, 3.48
-- Align the alliance stand and spice well with the planets. Leave a
-- second row between them and the shield for shipments and extra payments.
Tabletop.reserveDepth = 7.91
Tabletop.shipmentDepth = Tabletop.reserveDepth - 1.17
Tabletop.phaseHeadingZ = 20.36

-- Leave room for the four-card fan on the right and the hand below the rim.
Tabletop.wheelZ = -1.8
function Tabletop.wheelX(count)
    return Tabletop.privateWidth(count) / 2 - 2.8
end

-- Public controls use the piece to identify the faction, even in hotseat.
function Tabletop.participating(color)
    local player = color and Player[color]
    return player and (player.seated or player.host)
end

-- TTS throws if a private message goes to an empty chair. A seat can
-- also empty between requesting a sheet and receiving the response.
function Tabletop.notify(message, color, tint)
    if not color or not Player[color] or not Player[color].seated then return end
    if tint then printToColor(message, color, tint)
    else printToColor(message, color) end
end

function Tabletop.turnsMenu()
    addContextMenuItem("Toggle TTS turns", function(color)
        if not Tabletop.participating(color) then return end
        local before = Turns and Turns.enable
        if type(before) ~= "boolean" then return print("TTS turns are unavailable.") end
        -- Some modes can refuse a change. Leave the turn order and options to TTS.
        pcall(function() Turns.enable = not before end)
        local enabled = Turns.enable
        if enabled == before then
            return print(enabled and "TTS turns stayed on." or "TTS turns stayed off.")
        end
        printToAll(enabled and "TTS turns are on." or "TTS turns are off.")
    end)
end

function Tabletop.privateZone(object)
    for _, zone in ipairs(object.getZones()) do
        if zone.getGMNotes() == "dz:private" then return zone end
    end
end

local function otherPlayers(owner)
    local hidden = {"Grey", "Black"}
    for _, color in ipairs(available) do
        if color ~= owner then hidden[#hidden + 1] = color end
    end
    return hidden
end

-- The first storm finishes the last opening step once the marker lands.
function Tabletop.stationsOpen(play)
    local s = play.opening
    return not (s and s.steps and s.steps[s.index or 1])
end

-- A player can move a hidden zone. Keep private pieces hidden even outside it.
function Tabletop.shieldPiece(object, key, owner)
    object.attachInvisibleHider(key, true, otherPlayers(owner))
end

function Tabletop.onlyFor(object, owner)
    object.setInvisibleTo(otherPlayers(owner))
end

-- TTS leaves non-interactable pieces out of native fog. Hide them from
-- everyone while loading and show the flight only to the owner.
function Tabletop.dealOwner(tag)
    if not tag then return end
    return tag:match("^dz:wheel:(%a+):") or tag:match("^dz:dial:(%a+):")
        or seats[tonumber(tag:match("^dz:leader:(%d+)$"))]
end

function Tabletop.shieldDeal(object, owner, landed)
    object.attachInvisibleHider("dz:landing", true, otherPlayers(owner))
    if landed then
        local function release()
            if object.isDestroyed() then return end
            -- Restored models can still be loading when the save resumes.
            if object.spawning or object.loading_custom then return Wait.frames(release, 4) end
            object.attachInvisibleHider("dz:landing", false)
        end
        Wait.frames(release, 4)
    end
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

-- The top of the model sits 1.25 inches above its origin. Keep the table bare
-- until play, then mark the edges of the private areas.
local function engraving(seats)
    local height = 1.274
    local edge = Tabletop.privateWidth(#seats) / 2 - 0.58
    local lines = {}
    for index, color in ipairs(seats) do
        local tint = stringColorToRGB(color)
        local ink = {0.18 + tint.r * 0.42, 0.18 + tint.g * 0.42, 0.18 + tint.b * 0.42}
        for _, side in ipairs({-1, 1}) do
            local function corner(x, z)
                local p = Tabletop.station(#seats, index, x * side, z)
                return {p.x, height, p.z}
            end
            lines[#lines + 1] = {
                points = {corner(edge, -4.54), corner(edge, -5.48), corner(edge - 0.46, -5.94), corner(edge - 1.54, -5.94)},
                thickness = 0.055 * Tabletop.scale(#seats), color = ink,
            }
        end
    end
    return lines
end

-- The outermost seat wing reaches just under 49 inches from the center.
-- Older saves can contain a narrower slab that only supported the welcome tokens.
local function temporaryFloor(support)
    if support then
        support.setScale({98, 0.4, 98})
        support.setPosition({0, 0.3, 0})
    else
        support = spawnObjectData({data = {
            Name = "BlockSquare", GMNotes = "dz:table:support", Locked = true, DragSelectable = false,
            Tooltip = false, Sticky = false, Transform = transform(0, 0.3, 0, 0, 98, 0.4, 98),
            ColorDiffuse = {r = 0, g = 0, b = 0, a = 0},
        }})
    end
    Tabletop.onlyFor(support)
    support.interactable = false
    return support
end

local function spawnTable(count, signature)
    local path = tableRoot .. count
    return spawnObjectData({data = {
        Name = "Custom_Model", GMNotes = signature, Locked = true, DragSelectable = false,
        Tooltip = false, Sticky = false, Hands = false, Snap = false, Grid = false,
        Transform = transform(0, -0.75, 0, 0, 1, 1, 1),
        ColorDiffuse = finish,
        CustomMesh = {
            MeshURL = path .. ".obj" .. mediaVersion, DiffuseURL = tableRoot .. "rail.png" .. mediaVersion,
            ColliderURL = path .. "-collider.obj" .. mediaVersion,
            Convex = false, MaterialIndex = 3, TypeIndex = 4, CastShadows = true,
            CustomShader = {SpecularIntensity = 0, SpecularSharpness = 2, FresnelStrength = 0},
        },
    }})
end

local function furniture(seats, playing)
    local layout = "dz:table:3:" .. #seats
    local signature = layout .. mediaVersion
    local current, support, sameLayout
    for _, object in ipairs(getObjects()) do
        local tag = object.getGMNotes() or ""
        if tag == "dz:table:support" and not support then
            support = object
        elseif tag == signature and not current and not object.isDestroyed() then
            object.interactable = false
            object.setColorTint(finish)
            if not playing then object.setVectorLines({}) end
            current = object
        elseif tag == "dz:table" or tag:match("^dz:table:") or (tag == "dz:private" and not playing) then
            -- A new mesh revision can use the same seats and hand positions.
            if tag:match("^(dz:table:%d+:%d+)%?") == layout then sameLayout = true end
            object.destruct()
        end
    end
    if current and not (current.spawning or current.loading_custom) then
        if support then support.destruct() end
        surface = current
        return false
    end

    -- Reload loses the old callback. Keep the floor under saved pieces until
    -- this model's collider arrives, even if a resize interrupts the download.
    local floor = temporaryFloor(support)
    local model = current or spawnTable(#seats, signature)
    model.interactable = false
    surface = model
    Wait.condition(function()
        if surface == model and not model.isDestroyed() and not floor.isDestroyed() then floor.destruct() end
    end, function()
        return model.isDestroyed() or not (model.spawning or model.loading_custom)
    end)
    return not (current or sameLayout)
end

local privateFront = 5.7

-- Everything inside this circle clears the front of every hidden zone.
function Tabletop.publicRadius(count)
    return Tabletop.radius(count) - privateFront * Tabletop.scale(count)
end

function Tabletop.seatYaw(count, index)
    return (-(index - 1) * 360 / count) % 360
end

local function zone(count, index, offset, width, depth, y, height)
    local scale = Tabletop.scale(count)
    local radius = Tabletop.radius(count) + offset * scale
    local yaw = Tabletop.seatYaw(count, index)
    local x, z = -radius * math.sin(math.rad(yaw)), -radius * math.cos(math.rad(yaw))
    return transform(x, y, z, yaw, width * scale, height, depth * scale)
end

local function privatePose(count, index, width)
    local rear = tableSizes[count - 1].privateRear
    return zone(count, index, (rear - privateFront) / 2, width or Tabletop.privateWidth(count),
        rear + privateFront, 5.75, 10.48)
end

-- Only upgrade stock zones. A host may have edited any of these dimensions.
local function matches(t, expected)
    for key, value in pairs(expected) do
        local delta = (t[key] or 0) - value
        if key:sub(1,3) == "rot" then delta = (delta + 180) % 360 - 180 end
        if math.abs(delta) > 0.02 then return false end
    end
    return true
end

function Tabletop.handHasItems(color)
    if not color then return false end
    local player = Player[color]
    if not player or not player.getHandObjects then return false end
    for index = 1, player.getHandCount() do
        if #player.getHandObjects(index) > 0 then return true end
    end
    return false
end

local function handZones()
    local zones = {managed = {}, custom = {}, all = Hands.getHands()}
    for _, hand in ipairs(zones.all) do
        if not hand.isDestroyed() then
            local color = hand.getData().FogColor
            if color then
                if hand.getGMNotes() == "dz:hand" then
                    zones.managed[color] = zones.managed[color] or hand
                else
                    zones.custom[color] = true
                end
            end
        end
    end
    return zones
end

local function spawnHand(color, placement)
    return spawnObjectData({data = {
        Name = "HandTrigger", FogColor = color, Locked = true, GMNotes = "dz:hand",
        Transform = placement,
    }})
end

-- One temporary slot per color beyond the largest table's hands and screens.
-- A guest who joins a spare color during a switch cannot see a player's cards.
local function stagingZone(color)
    for index, candidate in ipairs(available) do
        if color == candidate then return zone(#available, index, 10.65, 15, 1, 5.25, 7) end
    end
end

local function moveHand(hand, t)
    if matches(hand.getData().Transform, t) then return end
    -- A player's primary hand may be a custom zone. Move only the trigger
    -- we identified by its tag, regardless of TTS hand registration order.
    hand.setPosition({t.posX, t.posY, t.posZ})
    hand.setRotation({0, t.rotY, 0})
    hand.setScale({t.scaleX, t.scaleY, t.scaleZ})
end

local handCentre, handDepth = 6.65, 2.4
-- Catch cards resting on the felt (centre at .513) while keeping the
-- entire hand above the private zone's floor at .510.
local handY, handFloor = 1.12, .512
local handHeight = 2 * (handY - handFloor)
Tabletop.handEdge = handCentre + handDepth/2

local function handPose(count, index, height)
    -- TTS centres the player name on this trigger. Keep the full spread
    -- low at the rail so the raised cards clear the wheel at a seated angle.
    local width = math.max(15, Tabletop.privateWidth(count) - 2.9)
    return zone(count, index, handCentre, width, handDepth, handY, height or handHeight)
end

-- Expand a stock hand vertically in place, even with cards in it. Moving a
-- loaded hand drops its cards, so older layouts wait until the hand empties.
local function upgradeHand(hand)
    if hand.isDestroyed() or hand.getGMNotes() ~= "dz:hand" then return end
    local data = hand.getData()
    for i, color in ipairs(seats) do
        if color == data.FogColor then
            -- The usual .02 placement tolerance exceeds the clearance to the felt.
            if math.abs(data.Transform.posY - handY) < .001 and matches(data.Transform, handPose(#seats, i, 1.17)) then
                hand.setScale({data.Transform.scaleX, handHeight, data.Transform.scaleZ})
                return
            end
            if #hand.getObjects() > 0 then return end
            if matches(data.Transform, zone(#seats, i, 6.65, 15, 2.4, 1.12, 1.17))
                or matches(data.Transform, zone(#seats, i, 6.35, 15, 1.8, 5.25, 7))
                or matches(data.Transform, zone(#seats, i, 7.9, 15, 1, 5.25, 7)) then
                moveHand(hand, handPose(#seats, i))
            end
            return
        end
    end
end

-- Native hand hiding still shows the backs. Give each hand its own
-- visibility rule so leaving one can't undo a shield or another hand.
function Tabletop.handPrivacy(hand, object, inside)
    if hand.type ~= "Hand" and hand.type ~= "HandTrigger" then return end
    if object.isDestroyed() then return end
    local prefix = "dz:hand:"
    local key = prefix .. (hand.getGUID() or "")
    if inside then
        object.attachInvisibleHider(key, true, otherPlayers(hand.getData().FogColor))
    else
        object.attachInvisibleHider(key, false)
        -- A hand may have accepted the card before TTS assigned its GUID.
        if key ~= prefix then object.attachInvisibleHider(prefix, false) end
        if hand.getGMNotes() == "dz:hand" then Wait.frames(function() upgradeHand(hand) end, 2) end
    end
end

-- TTS needs a hand before a player can switch to a new color. Check all
-- affected hands before adding any zones, including a spare for a color cycle.
function Tabletop.prepareHands(target, spare)
    local existing = (handZones())
    local function blocked(color)
        return existing.custom[color] or Tabletop.handHasItems(color)
    end
    for index, color in ipairs(target) do
        local old = seats[index]
        if old ~= color and (blocked(old) or blocked(color)) then return false end
    end
    if spare and blocked(spare) then return false end
    for _, color in ipairs(target) do
        if not existing.managed[color] and not existing.custom[color] then
            existing.managed[color] = spawnHand(color, stagingZone(color))
        end
    end
    if spare and not existing.managed[spare] then
        spawnHand(spare, stagingZone(spare))
    end
    return true
end

-- Reuse each color's native hand. The final assignment can differ from the
-- proposed one when a player leaves or a switch fails partway through.
function Tabletop.assignHands(target, preservePositions)
    local existing = (handZones())
    local kept = {}
    for index, color in ipairs(target) do
        local t = handPose(#target, index)
        local hand = existing.managed[color]
        if not hand and not existing.custom[color] then
            spawnHand(color, t)
        elseif hand then
            kept[hand] = true
            -- Moving a loaded trigger leaves its cards behind.
            if not preservePositions and #hand.getObjects() == 0 then moveHand(hand, t) end
        end
    end
    for _, hand in ipairs(existing.all) do
        if not kept[hand] and not hand.isDestroyed() and hand.getGMNotes() == "dz:hand" then
            local color = hand.getData().FogColor
            if color and not Tabletop.handHasItems(color) then
                if Player[color].seated then
                    local parked = stagingZone(color)
                    if parked then moveHand(hand, parked) end
                else
                    hand.destruct()
                end
            end
        end
    end
end

-- Keep the public edge fixed. Grow a stock zone before moving its
-- centre so that every previously hidden piece stays covered throughout.
function Tabletop.privacy(seats)
    if surface and not surface.isDestroyed() then surface.setVectorLines(engraving(seats)) end
    local missing = {}
    for index, color in ipairs(seats) do missing[color] = index end
    for _, object in ipairs(getObjects()) do
        if object.getGMNotes() == "dz:private" then
            local data = object.getData()
            local color = data.FogColor
            local index = missing[color]
            if index then
                if matches(data.Transform, privatePose(#seats, index, 16))
                    or matches(data.Transform, zone(#seats, index, 0, 16, 11.4, 5.75, 10.48)) then
                    local t = privatePose(#seats, index)
                    object.setScale({t.scaleX, t.scaleY, t.scaleZ})
                    object.setPosition({t.posX, t.posY, t.posZ})
                end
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
            Transform = privatePose(#seats, index),
        }})
    end
end

local function protectHands(registered)
    for _, hand in ipairs(Hands.getHands()) do
        if hand.getGMNotes() == "dz:hand" then hand.interactable = false end
        for _, piece in ipairs(hand.getObjects()) do Tabletop.handPrivacy(hand, piece, true) end
        if registered then upgradeHand(hand) end
    end
end

function Tabletop.setup(seats, playing)
    local resized = furniture(seats, playing)
    Tabletop.assignHands(seats, playing and not resized)
    -- Catch saved cards immediately and hands registered a few frames later.
    protectHands(false)
    if playing then Wait.frames(function() protectHands(true) end, 3) end
end

return Tabletop
