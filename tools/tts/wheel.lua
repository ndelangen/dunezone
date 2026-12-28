local Wheel = {}

-- A turn changes the owner's dial without spinning the crest in view of the table.
-- Flips still use the game's physics. Only a deliberate flip publishes a strength.
local function identify(object)
    return (object.getGMNotes() or ""):match("^dz:wheel:(%a+):(%w+)$")
end

local wheelRoot = "https://dune.zone/obj/wheel/"
local instructions = "Count troops on the small discs or type a strength here. Drop your leader and cards here behind the shield. In the open, flip alone to reveal or beside another wheel to seal. The second player flips to reveal both."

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
    wheel.Description = instructions
    place(plan, wheel, 0, -1.55, kit.seat - 1)

    -- The plan stays behind the shield when the wheel moves. The wheel itself
    -- cannot be searched, and grabbing it never draws a card or leader.
    local case = Pieces.bag(owner .. " battle plan", {}, kit.definition.data.themeColor, token)
    case.GMNotes = "dz:plan:" .. owner .. ":" .. (dialing or "advanced")
    case.Description = "Search to take a card or leader back. If your wheel is sealed, flip it again to withdraw first."
    case.Locked, case.DragSelectable = true, false
    local t = case.Transform
    t.scaleX, t.scaleY, t.scaleZ = 0.6, 0.7, 0.6
    place(plan, case, -3.12, -1.55, kit.seat - 1)
    t.posY = 0.51 + t.scaleY / 2
end

local function description(owner, dial, play)
    if not dial or not dial.revealed then return instructions end
    local binding = play and play.dials and play.dials[owner]
    local lines = {}
    if binding and dial.counts then lines[1] = Forces.summary(binding, dial) end
    local payment = dial.payment
    if payment then
        if payment.status == "open" then
            lines[#lines+1] = "After traitor calls, drop your faction token here to pay " .. dial.spice
                .. " spice to the bank. For a split or different cost, pay by hand."
        elseif payment.status == "paid" then
            lines[#lines+1] = "Paid " .. dial.spice .. " spice to the bank."
        elseif payment.status == "sending" then
            lines[#lines+1] = "Moving spice to the bank."
        elseif payment.status == "check" then
            lines[#lines+1] = "Check your case and the bank before settling by hand."
        elseif payment.status == "manual" then
            lines[#lines+1] = "Settle any remaining spice by hand."
        end
    end
    lines[#lines+1] = "Remove the pieces and flip to reset."
    return table.concat(lines, "\n")
end

-- A seal covers the entire dial. The public face mirrors the owner's side
-- so the price stays under the printed spice emblem on either face.
local function paint(object, owner, dial, play)
    local strength = dial and tostring(dial.value) or ""
    local name = owner .. " battle wheel"
    object.setDescription(description(owner, dial, play))
    if not dial then
        Readout.clear(object)
        object.setName(name)
        object.UI.setXml("")
        return
    end
    local seal = dial.seal or dial.opening
    local public = dial.revealed or seal
    local size = #strength > 3 and 118 or 145
    if seal then
        name, strength, size = name .. " / Sealed", "SEALED", 66
        if seal.opponent then name = name .. " against " .. seal.opponent end
    elseif dial.revealed then
        name = name .. " / Strength " .. strength
    end
    object.setName(name)
    local side = public and 'position="0 168 13" rotation="0 180 0"' or
        'position="0 168 -13" visibility="' .. owner .. '"'
    local ink = string.format(
        '<Text %s width="460" height="180" fontSize="%d" fontStyle="Bold" scale="0.4 0.4 0.4" color="#FFF4CC" outline="#21170C" outlineSize="3 3" raycastTarget="false">%s</Text>',
        side, size, strength)
    if seal then return object.UI.setXml(ink) end
    local function detail(x, y, text, size, color)
        local face = public and 'rotation="0 180 0"' or 'visibility="' .. owner .. '"'
        return string.format(
            '<Text position="%d %d %d" %s width="440" height="100" fontSize="%d" fontStyle="Bold" scale="0.4 0.4 0.4" color="%s" outline="#FBEACE" outlineSize="2 2" raycastTarget="false">%s</Text>',
            public and -x or x, y, public and 17 or -17, face, size, color or "#442E19", text)
    end
    if dial.strength and dial.value ~= dial.strength then
        local delta = dial.value - dial.strength
        local text = (delta > 0 and "+" or "") .. delta
        ink = ink .. detail(110, 121, text, #text > 4 and 52 or 68)
    end
    if dial.counts and not object.getGMNotes():match(":basic$") then
        local paid = dial.payment and dial.payment.status == "paid"
        local cost = paid and "Paid " .. dial.spice or dial.spice .. " spice"
        if dial.bonus > 0 then cost = cost .. "   +" .. dial.bonus end
        ink = ink .. detail(-98, -117, cost, #cost > 8 and 52 or 68, paid and "#08584F")
    end
    if dial.revealed then
        local binding = play and play.dials and play.dials[owner]
        ink = ink .. Readout.print(object, owner, dial, binding, detail)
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
    Tabletop.onlyFor(object, owner)
    object.setLock(true)
end

local function private(object)
    local zone = Tabletop.privateZone(object)
    if zone then return zone.getData().FogColor end
end

local function frozen(dial)
    return dial and (dial.revealed or dial.seal or dial.opening)
end

local function held(object)
    return object.held_by_color and object.held_by_color ~= ""
end

-- A pair has just one seal. Neither an unclaimed third wheel nor a second
-- battle elsewhere on the table may answer the first player's flip.
local function pending(play, owner)
    for first, dial in pairs(play.wheels or {}) do
        if dial.seal and (first == owner or dial.seal.opponent == owner) then return first, dial end
    end
end

local function beside(a, b)
    local p, q = a.getPosition(), b.getPosition()
    local reach = 2.25 * (a.getScale().x + b.getScale().x) + 1.5
    return (p.x-q.x)^2 + (p.z-q.z)^2 <= reach^2
end

-- A case search might already be open when its owner seals. Compare the actual
-- pieces again before publishing either plan. Only the native case owns them.
local function inventory(case)
    local ids = {}
    for _, piece in ipairs(case.getObjects()) do ids[#ids+1] = piece.guid end
    table.sort(ids)
    return case.getGUID() .. "/" .. table.concat(ids, ",")
end

local function withdraw(owner, dial, turnBack)
    local wheel = getObjectFromGUID(dial.seal.wheel)
    local case = findCase(owner)
    if case then case.interactable = true end
    dial.seal = nil
    if wheel then
        paint(wheel, owner, dial)
        if turnBack and not held(wheel) then
            wheel.setRotationSmooth({0, wheel.getRotation().y, 0}, false, true)
        end
    end
    printToAll(owner .. " withdrew. Both plans stay hidden.")
end

local function room(wheel)
    local p = wheel.getPosition()
    return p.x^2 + p.z^2 <= (Tabletop.publicRadius(#seats) - 2.25 * wheel.getScale().x)^2
end

-- A wheel may represent a bare strength, physical coins, or a counted force.
-- Only the last has a price the player can choose to pay in one move.
local function offerPayment(play, wheel, case, dial)
    if not Payments.inBattle(play) or not dial.counts or not dial.spice or dial.spice <= 0
        or wheel.getGMNotes():match(":basic$") then return end
    for _, piece in ipairs(case and case.getObjects() or {}) do
        if piece.gm_notes == "dz:spice" then return end
    end
    dial.payment = {wheel = wheel.getGUID(), step = play.phaseStep, status = "open"}
end

local function settle(token, play, color)
    local seat = Payments.battleSeat(token, color)
    local dial = seat and play.wheels and play.wheels[color]
    local payment = dial and dial.revealed and dial.payment
    if not payment or payment.step ~= play.phaseStep or not Payments.inBattle(play) then return end
    local wheel = getObjectFromGUID(payment.wheel)
    if not wheel or identify(wheel) ~= color or held(wheel) or private(wheel) or not room(wheel) then return end
    local p, q = token.getPosition(), wheel.getPosition()
    if (p.x-q.x)^2 + (p.z-q.z)^2 > (1.72 * wheel.getScale().x)^2 then return end
    Payments.home(token, play, seat)
    if payment.status ~= "open" then return true end
    local function status(value)
        payment.status = value
        if not wheel.isDestroyed() and play.wheels[color] == dial then paint(wheel, color, dial, play) end
    end
    status("sending")
    local started = Payments.bank(seat, dial.spice, function(delivered)
        if delivered == dial.spice then
            status("paid")
            printToAll(color .. " paid " .. delivered .. " spice to the bank for battle.")
        else
            status("check")
            printToAll(color .. " paid " .. delivered .. " of " .. dial.spice .. " spice. Check the balance by hand.")
        end
    end)
    if not started then status("open") end
    return true
end

function Wheel.manual(play, color)
    local dial = play.wheels and play.wheels[color]
    if not dial then return end
    if dial.opening then dial.opening.battleStep = nil end
    local payment = dial.payment
    if payment and payment.status == "open" then
        payment.status = "manual"
        local wheel = getObjectFromGUID(payment.wheel)
        if wheel then paint(wheel, color, dial, play) end
    end
end

function Wheel.phase(play)
    for color in pairs(play.wheels or {}) do Wheel.manual(play, color) end
end

local function together(seal)
    local a, b = getObjectFromGUID(seal.wheel), getObjectFromGUID(seal.other)
    return a and b and identify(b) == seal.opponent and beside(a, b) and room(a) and room(b)
        and not private(a) and not private(b)
end

-- Leave a lone wheel free to reveal. Block a flip between two opponents.
local function neighbor(object, owner, play)
    local candidate
    for _, other in ipairs(getObjects()) do
        local color = identify(other)
        if color and color ~= owner and beside(object, other) and not private(other) then
            local dial = play.wheels and play.wheels[color]
            if not (dial and (dial.revealed or dial.opening)) then
                if candidate or held(other) or pending(play, color) then return nil, true end
                candidate = other
            end
        end
    end
    return candidate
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
    if Forces.identify(object) or identify(object) or planOwner(object) then return false end
    local owner, mode = planOwner(container)
    if not owner then return not identify(container) end
    local dial = play.wheels and play.wheels[owner]
    if frozen(dial) then return false end
    return private(container) == owner and kind(object, owner, mode) ~= nil
end

-- Save the public spot and the pieces at commitment. Neither dragging a wheel
-- behind a shield nor a reload during the flip can redirect the deal.
local function capture(wheel, case, opponent)
    local p, scale = wheel.getPosition(), wheel.getScale()
    local yaw = wheel.getRotation().y
    local cards, shiftX, shiftZ = yaw, 0, 0
    if opponent then
        -- Keep the card rows perpendicular to the line of battle. Otherwise
        -- adjacent seats can deal their cards directly onto the opposing dial.
        local q = opponent.getPosition()
        cards = math.deg(math.atan2(p.z - q.z, q.x - p.x))
        local distance = math.sqrt((p.x-q.x)^2 + (p.z-q.z)^2)
        -- With nine or more seats a wheel may be narrower than two cards.
        local shift = math.max(0, 2.12 - distance/2)
        shiftX, shiftZ = -math.cos(math.rad(cards))*shift, math.sin(math.rad(cards))*shift
        if math.cos(math.rad(cards - yaw)) < 0 then cards = cards + 180 end
    end
    local limit = Tabletop.publicRadius(#seats)
    if p.x^2 + p.z^2 > (limit - 7)^2 and
        p.x * math.sin(math.rad(cards)) + p.z * math.cos(math.rad(cards)) > 0 then
        cards = cards + 180
    end
    return {
        x = p.x, y = p.y, z = p.z, yaw = yaw, cardYaw = cards,
        shiftX = shiftX, shiftZ = shiftZ, wheel = wheel.getGUID(), opponent = opponent and identify(opponent),
        sx = scale.x, sy = scale.y, sz = scale.z, inventory = case and inventory(case)
    }
end

local function release(case, spot)
    local pieces = case.getObjects()
    if #pieces == 0 then return end
    local leaders, spice, cards = {}, {}, {}
    for _, piece in ipairs(pieces) do
        local tag = piece.gm_notes or ""
        local group = tag:match("^dz:leader:") and leaders or tag == "dz:spice" and spice or cards
        group[#group+1] = piece.guid
    end
    local angle = math.rad(spot.yaw)
    local c, s = math.cos(angle), math.sin(angle)
    local function take(guid, x, height, z)
        -- The physical flip reverses the local X and Y axes.
        x, z = -x * spot.sx, z * spot.sz
        case.takeObject({
            guid = guid, smooth = true, rotation = {0, (spot.yaw + 180) % 360, 0},
            position = {spot.x + x*c + z*s, spot.y + height * spot.sy, spot.z - x*s + z*c}
        })
    end
    for i, guid in ipairs(leaders) do take(guid, -0.77 - (i-1)*0.28, 0.28 + i*0.16, -0.635) end
    for i, guid in ipairs(spice) do take(guid, 1.01, 0.28 + i*0.16, -0.53) end
    -- Treachery cards keep their full size even at a sixteen-seat table.
    -- Leave half a card diagonal clear of every shield for extra rows.
    local yaw = spot.cardYaw or spot.yaw
    local a, limit = math.rad(yaw), Tabletop.publicRadius(#seats) - 1.94
    for i, guid in ipairs(cards) do
        local across = i == #cards and i % 2 == 1 and 0 or i % 2 == 1 and -1.06 or 1.06
        local out = 2.25 * spot.sz + 1.72 + math.floor((i-1)/2) * 3.25
        local x = spot.x + (spot.shiftX or 0) + math.cos(a)*across + math.sin(a)*out
        local z = spot.z + (spot.shiftZ or 0) - math.sin(a)*across + math.cos(a)*out
        local fit = math.max(1, math.sqrt(x*x + z*z) / limit)
        case.takeObject({guid = guid, smooth = true, rotation = {0, (yaw + 180) % 360, 0},
            position = {x/fit, spot.y + 0.28, z/fit}})
    end
end

-- A case search can outlive the seal. Check both cases in one callback,
-- after the wheels settle and before showing a strength or taking a piece.
local function reveal(wheel, owner, dial, play)
    local spot = dial.opening
    if not spot then return end
    wheel.interactable = false
    Wait.frames(function()
        if dial.opening ~= spot then return end
        local plans = {}
        local function check(color)
            local plan = play.wheels[color]
            local locked = plan and plan.opening
            if not locked then return false end
            local item = getObjectFromGUID(locked.wheel or wheel.getGUID())
            local case = findCase(color)
            plans[#plans+1] = {owner = color, dial = plan, wheel = item, case = case, spot = locked}
            return item and not item.isDestroyed() and (not locked.inventory or case and inventory(case) == locked.inventory)
        end
        local valid = check(owner)
        if spot.opponent then valid = check(spot.opponent) and valid end
        if not valid then printToAll("A battle plan changed. Check both cases and flip again.") end
        for _, entry in ipairs(plans) do
            local item, color, plan = entry.wheel, entry.owner, entry.dial
            plan.opening, plan.revealed = false, valid
            if entry.case then entry.case.interactable = not valid end
            if item and not item.isDestroyed() then
                item.interactable = true
                if not valid then item.setRotationSmooth({0, item.getRotation().y, 0}, false, true) end
                if valid and entry.spot.battleStep and entry.spot.battleStep == play.phaseStep then
                    offerPayment(play, item, entry.case, plan)
                end
                paint(item, color, plan, play)
            end
            if valid then
                if entry.case then release(entry.case, entry.spot) end
                if plan.counts and play.dials and play.dials[color] then
                    printToAll(color .. "   /   " .. Forces.summary(play.dials[color], plan))
                end
            end
        end
    end, 30)
end

function Wheel.start(play)
    for first, dial in pairs(play.wheels or {}) do
        if dial.seal and not together(dial.seal) then withdraw(first, dial, true) end
        -- Native bag callbacks are lost on reload. Never retry a transfer.
        if dial.payment and dial.payment.status == "sending" then dial.payment.status = "check" end
    end
    for _, object in ipairs(getObjects()) do
        Wheel.protect(object)
        local caseOwner = planOwner(object)
        if caseOwner then object.interactable = not frozen(play.wheels and play.wheels[caseOwner]) end
        local owner = identify(object)
        local dial = owner and play.wheels and play.wheels[owner]
        if dial then
            paint(object, owner, dial, play)
            Forces.show(owner, dial, play.dials and play.dials[owner])
        end
        if dial and (dial.revealed or dial.opening) then
            -- Older saves recorded the flip but not its destination.
            local case = findCase(owner)
            if dial.opening == nil and case and #case.getObjects() > 0 and not private(object) then
                dial.opening = capture(object, case)
            end
            reveal(object, owner, dial, play)
        end
    end
end

local function set(object, play, owner, mode, value)
    play.wheels = play.wheels or {}
    local previous = play.wheels[owner] or {}
    if not previous.counts then
        if mode == "kiss" then value = math.min(value, dialRules.kissCap) end
        value = math.max(0, value)
    end
    previous.value = value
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
    if frozen(old) then return true end
    local dial, err = Forces.edit(binding, old, index, number, step, flip)
    if not dial then
        printToColor(err, owner)
        return true
    end
    for _, wheel in ipairs(getObjects()) do
        if identify(wheel) == owner then
            play.wheels[owner] = dial
            paint(wheel, owner, dial)
            Forces.show(owner, dial, binding)
            return true
        end
    end
    return true
end

function Wheel.number(object, color, number, play)
    if commit(object, color, play, number) then return true end
    local caseOwner = planOwner(object)
    if caseOwner and (color ~= caseOwner or frozen(play.wheels and play.wheels[caseOwner])) then return true end
    local owner, mode = identify(object)
    if not owner then return end
    local dial = play.wheels and play.wheels[owner]
    if color == owner and not frozen(dial) then set(object, play, owner, mode, number) end
    return true
end

-- tryObjectRotate and onObjectRotate may arrive interleaved for two players.
-- Bind each flip to the exact opponent and case visible when it was requested.
local flips = {}

function Wheel.tryRotate(object, flip, oldFlip, play, color, spin, oldSpin)
    local owner, mode = identify(object)
    if not owner then
        local step = (spin - oldSpin) % 360 > 180 and -1 or 1
        return not commit(object, color, play, nil, step, flip ~= oldFlip)
    end
    if color ~= owner then return false end
    local dial = play.wheels and play.wheels[owner]
    if dial and dial.opening then return false end
    if dial and dial.revealed then return not dial.payment or dial.payment.status ~= "sending" end
    if dial and dial.seal then return flip ~= oldFlip end
    if flip ~= oldFlip then
        flips[owner] = nil
        if private(object) or held(object) then
            printToColor("Set the wheel down outside the shield before flipping it.", owner)
            return false
        end
        local first, waiting = pending(play, owner)
        local other, ambiguous
        if first then
            local seal, case = waiting.seal, findCase(first)
            if not together(seal) or not case or inventory(case) ~= seal.inventory then
                withdraw(first, waiting, true)
                return false
            end
            other = getObjectFromGUID(seal.wheel)
            if seal.other ~= object.getGUID() or held(other) then return false end
        else
            other, ambiguous = neighbor(object, owner, play)
        end
        if ambiguous then
            printToColor("Set just the two opposing wheels side by side.", owner)
            return false
        end
        if not room(object) or (other and not room(other)) then
            printToColor("Move the battle closer to the map so both plans stay in view.", owner)
            return false
        end
        local case = findCase(owner)
        if other and not case then return false end
        flips[owner] = {
            wheel = object.getGUID(), other = other and other.getGUID(), inventory = case and inventory(case)
        }
        return true
    end
    if spin ~= oldSpin then
        local step = mode == "advanced" and 0.5 or 1
        if (spin - oldSpin) % 360 > 180 then step = -step end
        set(object, play, owner, mode, (dial and dial.value or 0) + step)
    end
    return false
end

local function commitFlip(object, owner, dial, play, opponent)
    local case = findCase(owner)
    if case then case.interactable = false end
    dial.opening = capture(object, case, opponent)
    if Payments.inBattle(play) then dial.opening.battleStep = play.phaseStep end
    dial.seal, dial.revealed = nil, false
    play.wheels[owner] = dial
    paint(object, owner, dial)
    reveal(object, owner, dial, play)
end

function Wheel.rotate(object, flip, oldFlip, play, color)
    local owner = identify(object)
    if not owner or color ~= owner or flip == oldFlip then return end
    play.wheels = play.wheels or {}
    local dial = play.wheels[owner] or {value = 0}
    if dial.opening then return end
    if dial.revealed then
        dial.revealed = false
        play.wheels[owner] = nil
        local case = findCase(owner)
        if case then case.interactable = true end
        Forces.show(owner, nil)
        return paint(object, owner, nil)
    end
    if dial.seal then return withdraw(owner, dial, false) end
    local request, case = flips[owner], findCase(owner)
    flips[owner] = nil
    local function cancel()
        object.setRotationSmooth({0, object.getRotation().y, 0}, false, true)
    end
    if not request or request.wheel ~= object.getGUID() or private(object) or held(object) or not room(object)
        or request.inventory ~= (case and inventory(case)) then return cancel() end
    local first, waiting = pending(play, owner)
    if first then
        local seal, sealedCase = waiting.seal, findCase(first)
        if seal.wheel ~= request.other or seal.other ~= request.wheel then return cancel() end
        if not together(seal) or not sealedCase or inventory(sealedCase) ~= seal.inventory then
            withdraw(first, waiting, true)
            return cancel()
        end
        local sealed = getObjectFromGUID(seal.wheel)
        if held(sealed) then return cancel() end
        commitFlip(sealed, first, waiting, play, object)
        return commitFlip(object, owner, dial, play, sealed)
    end
    local other, ambiguous = neighbor(object, owner, play)
    if ambiguous or request.other ~= (other and other.getGUID()) then return cancel() end
    if other == nil then return commitFlip(object, owner, dial, play) end
    case.interactable = false
    request.opponent = identify(other)
    dial.seal = request
    play.wheels[owner] = dial
    paint(object, owner, dial)
    printToAll(owner .. " sealed a plan. " .. dial.seal.opponent ..
        " can flip to reveal both. Flip the sealed wheel again to withdraw.")
end

local function receive(object, wheel, play, color)
    local owner, mode = identify(wheel)
    if not owner or color ~= owner then return end
    local dial = play.wheels and play.wheels[owner]
    local piece = kind(object, owner, mode)
    if dial and (dial.revealed or dial.opening) and mode ~= "basic" and Payments.isSpice(object) then
        piece = "spice"
    end
    if not piece then return end
    local p = object.getPosition()
    local center = wheel.getPosition()
    if (p.x-center.x)^2 + (p.z-center.z)^2 > (2.25*wheel.getScale().x)^2 then return end

    if piece == "spice" then Wheel.manual(play, owner) end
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
    if settle(object, play, color) then return true end
    local owner = identify(object)
    if owner then
        -- Right a wheel knocked over in transit without exposing a hidden plan.
        local dial = play.wheels and play.wheels[owner]
        local first, waiting = pending(play, owner)
        if first and not together(waiting.seal) then withdraw(first, waiting, true) end
        object.setRotationSmooth({0, object.getRotation().y, frozen(dial) and 180 or 0}, false, true)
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
