local Wheel = {}

-- A turn changes the owner's dial without spinning the crest in view of the table.
-- Flips still use the game's physics. Only a deliberate flip publishes a strength.
local function identify(object)
    return (object.getGMNotes() or ""):match("^dz:wheel:(%a+):(%w+)$")
end

local wheelRoot = "https://dune.zone/obj/wheel/"

local function part(model, texture)
    return {
        Name = "Custom_Model", Hands = false, HideWhenFaceDown = false, Sticky = false,
        Transform = {rotX = 0, rotY = 0, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1},
        CustomMesh = {
            MeshURL = wheelRoot .. model .. ".obj" .. mediaVersion, DiffuseURL = texture,
            ColliderURL = wheelRoot .. "collider.obj" .. mediaVersion, Convex = true, TypeIndex = 0,
            MaterialIndex = 3, CastShadows = true,
            CustomShader = {SpecularIntensity = 0.1, SpecularSharpness = 3, FresnelStrength = 0}
        }
    }
end

function Wheel.plan(plan, kit, place, dialing)
    local owner = seats[kit.seat]
    local token = kit.definition.token or kit.variant.token
    local wheel = part("face", wheelRoot .. (dialing == "basic" and "basic.png" or "face.png") .. mediaVersion)
    wheel.ChildObjects = {part("crest", Pieces.image(token))}
    wheel.GMNotes = "dz:wheel:" .. owner .. ":" .. (dialing or "advanced")
    wheel.Nickname = owner .. " battle wheel"
    wheel.Description = "Dial on the small troop and spice tokens, or adjust strength here. Drop your leader and cards here behind the shield. Search the small case to take a piece back. Move the wheel into the open and flip to reveal."
    place(plan, wheel, 0, -1.55, kit.seat - 1)

    -- The plan stays behind the shield when the wheel moves. The wheel itself
    -- cannot be searched, and grabbing it never draws a card or leader.
    local case = Pieces.bag(owner .. " battle plan", {}, kit.definition.data.themeColor, token)
    case.GMNotes = "dz:plan:" .. owner .. ":" .. (dialing or "advanced")
    case.Description = "Search this case to take a card or leader back before revealing your battle wheel."
    case.Locked, case.DragSelectable = true, false
    local t = case.Transform
    t.scaleX, t.scaleY, t.scaleZ = 0.6, 0.7, 0.6
    place(plan, case, -3.12, -1.55, kit.seat - 1)
    t.posY = 0.51 + t.scaleY / 2
end

-- The numeral is printed on the wheel itself. The public tooltip never carries a private dial.
local function paint(object, owner, dial)
    local strength = dial and tostring(dial.value) or ""
    local name = owner .. " battle wheel"
    if not dial then
        object.setName(name)
        object.UI.setXml("")
        return
    end
    local public = dial.revealed
    object.setName(public and name .. " / Strength " .. strength or name)
    local side = public and 'position="0 168 13" rotation="0 180 0"' or
        'position="0 168 -13" visibility="' .. owner .. '"'
    local ink = string.format(
        '<Text %s width="460" height="180" fontSize="%d" fontStyle="Bold" scale="0.4 0.4 0.4" color="#FFF4CC" outline="#21170C" outlineSize="3 3" raycastTarget="false">%s</Text>',
        side, #strength > 3 and 118 or 145, strength)
    if not public and dial.counts and not object.getGMNotes():match(":basic$") then
        local cost = dial.spice .. " spice"
        if dial.bonus > 0 then cost = cost .. "   +" .. dial.bonus end
        ink = ink .. string.format(
            '<Text position="-98 -117 -17" visibility="%s" width="600" height="100" fontSize="%d" fontStyle="Bold" scale="0.4 0.4 0.4" color="#442E19" outline="#FBEACE" outlineSize="2 2" raycastTarget="false">%s</Text>',
            owner, #cost > 8 and 52 or 68, cost)
    end
    object.UI.setXml(ink)
end

local function planOwner(object)
    return (object.getGMNotes() or ""):match("^dz:plan:(%a+):(%w+)$")
end

local function findCase(owner)
    for _, item in ipairs(getObjects()) do
        if planOwner(item) == owner then return item end
    end
end

-- Keep the case private even if someone unlocks it or moves the hidden zone.
function Wheel.protect(object)
    local owner = planOwner(object)
    if not owner then return end
    local hidden = {"Grey", "Black"}
    for _, color in ipairs(available) do
        if color ~= owner then hidden[#hidden+1] = color end
    end
    object.setInvisibleTo(hidden)
    object.setLock(true)
end

local function private(object)
    for _, zone in ipairs(object.getZones()) do
        if zone.getGMNotes() == "dz:private" then return zone.getData().FogColor end
    end
end

-- Homebrew plans can include several leaders. Keep whole decks out of the case.
local function kind(object, owner, mode)
    local tag = object.getGMNotes() or ""
    local seat = tonumber(tag:match("^dz:leader:(%d+)$"))
    if seat and seats[seat] == owner then return "leader" end
    if tag == "dz:spice" and mode ~= "basic" then return "spice" end
    if object.type == "Card" and tag ~= "dz:traitors" then return "card" end
end

function Wheel.accept(container, object, play)
    if Forces.identify(object) then return false end
    local owner, mode = planOwner(container)
    if not owner then return not identify(container) end
    local dial = play.wheels and play.wheels[owner]
    if dial and dial.revealed then return false end
    return private(container) == owner and kind(object, owner, mode) ~= nil
end

-- Read the bag after the flip settles. A reload midway through revealing a plan
-- only deals the pieces still inside it. All offsets are relative to the flipped wheel.
local opening = {}
local function reveal(wheel, owner, dial)
    opening[owner] = true
    Wait.frames(function()
        opening[owner] = nil
        if not wheel or wheel.isDestroyed() or not dial.revealed then return end
        local case = findCase(owner)
        if not case then return end
        local pieces = case.getObjects()
        if #pieces == 0 then return end
        local leaders, spice, cards = {}, {}, {}
        for _, piece in ipairs(pieces) do
            local tag = piece.gm_notes or ""
            local group = tag:match("^dz:leader:") and leaders or tag == "dz:spice" and spice or cards
            group[#group+1] = piece.guid
        end
        local yaw = (wheel.getRotation().y + 180) % 360
        local function take(guid, x, height, z)
            case.takeObject({
                guid = guid, smooth = false,
                position = wheel.positionToWorld({x, -height, z}), rotation = {0, yaw, 0}
            })
        end
        for i, guid in ipairs(leaders) do take(guid, -0.77 - (i-1)*0.28, 0.28 + i*0.16, -0.635) end
        for i, guid in ipairs(spice) do take(guid, 1.01, 0.28 + i*0.16, -0.53) end
        for i, guid in ipairs(cards) do take(guid, ((#cards+1)/2 - i)*2.12, 0.28, 3.84) end
    end, 30)
end

function Wheel.start(play)
    for _, object in ipairs(getObjects()) do
        Wheel.protect(object)
        local owner = identify(object)
        local dial = owner and play.wheels and play.wheels[owner]
        if dial then paint(object, owner, dial) Forces.show(owner, dial) end
        if dial and dial.revealed then reveal(object, owner, dial) end
    end
end

local function set(object, play, owner, mode, value)
    play.wheels = play.wheels or {}
    if mode == "kiss" then value = math.min(value, dialRules.kissCap) end
    local previous = play.wheels[owner] or {}
    previous.value = math.max(0, value)
    play.wheels[owner] = previous
    paint(object, owner, play.wheels[owner])
end

local function commit(object, color, play, number, step, flip)
    local owner, index = Forces.identify(object)
    if not owner then return false end
    local binding = play.dials and play.dials[owner]
    if not binding or owner ~= color then return true end
    play.wheels = play.wheels or {}
    local old = play.wheels[owner] or {}
    if old.revealed then return true end
    local dial, err = Forces.edit(binding, old, index, number, step, flip)
    if not dial then
        printToColor(err, owner)
        return true
    end
    for _, wheel in ipairs(getObjects()) do
        if identify(wheel) == owner then
            play.wheels[owner] = dial
            paint(wheel, owner, dial)
            Forces.show(owner, dial)
            return true
        end
    end
    return true
end

function Wheel.number(object, color, number, play)
    if commit(object, color, play, number) then return true end
    local owner, mode = identify(object)
    if not owner then return end
    local dial = play.wheels and play.wheels[owner]
    if color == owner and not (dial and dial.revealed) then set(object, play, owner, mode, number) end
    return true
end

function Wheel.tryRotate(object, flip, oldFlip, play, color, spin, oldSpin)
    local owner, mode = identify(object)
    if not owner then
        local step = (spin - oldSpin) % 360 > 180 and -1 or 1
        return not commit(object, color, play, nil, step, flip ~= oldFlip)
    end
    if color ~= owner or opening[owner] then return false end
    local dial = play.wheels and play.wheels[owner]
    if dial and dial.revealed then return true end
    if flip ~= oldFlip then
        if private(object) or (object.held_by_color and object.held_by_color ~= "") then
            printToColor("Set the wheel down outside the shield before flipping it.", owner)
            return false
        end
        return true
    end
    if spin ~= oldSpin then
        local step = mode == "advanced" and 0.5 or 1
        if (spin - oldSpin) % 360 > 180 then step = -step end
        set(object, play, owner, mode, (dial and dial.value or 0) + step)
    end
    return false
end

function Wheel.rotate(object, flip, oldFlip, play, color)
    local owner = identify(object)
    if not owner or color ~= owner or flip == oldFlip then return end
    play.wheels = play.wheels or {}
    local dial = play.wheels[owner] or {value = 0}
    if dial.revealed then
        dial.revealed = false
        play.wheels[owner] = nil
        Forces.show(owner, nil)
    else
        dial.revealed = true
        reveal(object, owner, dial)
        if dial.counts and play.dials and play.dials[owner] then
            printToAll(owner .. "   /   " .. Forces.summary(play.dials[owner], dial))
        end
        play.wheels[owner] = dial
    end
    paint(object, owner, play.wheels[owner])
end

local function receive(object, wheel, play, color)
    local owner, mode = identify(wheel)
    if not owner or color ~= owner then return end
    local piece = kind(object, owner, mode)
    if not piece then return end
    local p = object.getPosition()
    local center = wheel.getPosition()
    if (p.x-center.x)^2 + (p.z-center.z)^2 > (2.25*wheel.getScale().x)^2 then return end

    local dial = play.wheels and play.wheels[owner]
    if dial and dial.revealed then
        if piece == "card" then return end
        local point = piece == "leader" and {-0.77,-0.34,-0.635} or {1.01,-0.34,-0.53}
        object.setPositionSmooth(wheel.positionToWorld(point), false, false)
        return true
    end
    if private(wheel) ~= owner then return end
    local case = findCase(owner)
    if not case or not Wheel.accept(case, object, play) then return end
    -- Move directly above the private case before putting the piece inside.
    -- Even an interrupted transfer leaves the original safely behind the shield.
    local q = case.getPosition()
    object.setPosition({q.x,q.y+0.8,q.z})
    case.putObject(object)
    return true
end

function Wheel.drop(object, play, color)
    if Forces.home(object, play) then return true end
    local owner = identify(object)
    if owner then
        -- Right a wheel knocked over in transit without exposing a hidden plan.
        local dial = play.wheels and play.wheels[owner]
        object.setRotationSmooth({0, object.getRotation().y, dial and dial.revealed and 180 or 0}, false, true)
        return true
    end
    if planOwner(object) then
        Wheel.protect(object)
        return true
    end
    for _, wheel in ipairs(getObjects()) do
        if receive(object, wheel, play, color) then return true end
    end
end

return Wheel
