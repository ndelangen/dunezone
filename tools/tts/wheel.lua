local Wheel = {}

-- A turn changes the owner's dial without spinning the crest in view of the table.
-- Flips still use the game's physics. Only a deliberate flip publishes a strength.
local function identify(object)
    return (object.getGMNotes() or ""):match("^dz:wheel:(%a+):(%w+)$")
end

local function displayOwner(object)
    return (object.getGMNotes() or ""):match("^dz:reveal:(%a+):(%w+)$")
end

local wheelRoot = "https://dune.zone/obj/wheel/"
local instructions = "Click a troop or spice dial to add one. Q subtracts. Type a strength or right-click to adjust it. Drop cards and leaders here. Press 1 over a card to take it back. Claim a side, then click Ready battleplan below the wheel."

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

local function artwork(tint, image)
    local function layer(name, color, texture)
        local item = part(name, texture)
        item.GMNotes, item.ColorDiffuse = "dz:wheel-" .. name, color
        item.CustomMesh.CastShadows = false
        return item
    end
    local cream, shade = Pieces.tint("#FFF4CD"), {a=1}
    for _, key in ipairs({"r", "g", "b"}) do shade[key] = tint[key] * .7 + cream[key] * .3 end
    return {
        layer("rim", tint), layer("token", nil, image),
        layer("cheap-hero", shade), layer("no-leader", cream)
    }
end

function Wheel.plan(plan, kit, place, dialing)
    local owner = seats[kit.seat]
    local token = kit.definition.token or kit.variant.token
    local wheel = part("paper", wheelRoot .. (dialing == "basic" and "basic.png" or "face.png") .. mediaVersion)
    wheel.ChildObjects = artwork(Pieces.tint(kit.definition.data.themeColor), Pieces.image(token))
    wheel.GMNotes = "dz:wheel:" .. owner .. ":" .. (dialing or "advanced")
    wheel.Nickname = owner .. " battle wheel"
    wheel.Description = instructions
    wheel.Locked, wheel.DragSelectable = true, false
    -- The original Dreamrules dial spans just over two leader tokens.
    wheel.Transform.scaleX, wheel.Transform.scaleY, wheel.Transform.scaleZ = 0.907, 0.907, 0.907
    place(plan, wheel, Tabletop.wheelX(#seats), Tabletop.wheelZ, kit.seat - 1)
end

local function description(owner, dial, play)
    if not dial or not dial.revealed then return instructions end
    local binding = play and play.dials and play.dials[owner]
    local lines = {}
    if binding and dial.counts then lines[1] = Forces.summary(binding, dial) end
    local payment = dial.payment
    if payment then
        if payment.status == "open" then
            lines[#lines+1] = "After traitor calls, drop " .. owner .. "'s crest here to pay " .. dial.spice
                .. " spice to the bank. For a split or different cost, pay by hand."
        elseif payment.status == "paid" then
            lines[#lines+1] = "Paid " .. dial.spice .. " spice to the bank."
        elseif payment.status == "sending" then
            lines[#lines+1] = "Moving spice to the bank."
        elseif payment.status == "check" then
            lines[#lines+1] = "Check " .. owner .. "'s spice case and the bank before settling by hand."
        elseif payment.status == "manual" then
            lines[#lines+1] = "Settle any remaining spice by hand."
        end
    end
    lines[#lines+1] = dial.station and "Resolve the battle to reset both private wheels."
        or "Remove the pieces and flip to reset."
    return table.concat(lines, "\n")
end

-- A seal covers the entire dial. The public face mirrors the owner's side
-- so the price stays under the printed spice emblem on either face.
local function paint(object, owner, dial, play)
    object.tooltip = not dial or not not dial.revealed
    local strength = dial and Forces.strength(dial.value) or ""
    local name = owner .. " battle wheel"
    object.setDescription(description(owner, dial, play))
    if not dial then
        Readout.clear(object)
        object.setName(name)
        Plan.paint(object, owner, dial, "")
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
    if seal then return Plan.paint(object, owner, dial, ink) end
    local function detail(x, y, text, size, color)
        local face = public and 'rotation="0 180 0"' or 'visibility="' .. owner .. '"'
        return string.format(
            '<Text position="%d %d %d" %s width="440" height="100" fontSize="%d" fontStyle="Bold" scale="0.4 0.4 0.4" color="%s" outline="#FBEACE" outlineSize="2 2" raycastTarget="false">%s</Text>',
            public and -x or x, y, public and 17 or -17, face, size, color or "#442E19", text)
    end
    if dial.strength and dial.value ~= dial.strength then
        local delta = dial.value - dial.strength
        local text = (delta > 0 and "+" or "") .. Forces.strength(delta)
        ink = ink .. detail(-82, 68, text, #text > 4 and 52 or 73)
    end
    if dial.counts and not object.getGMNotes():match(":basic$") then
        local paid = dial.payment and dial.payment.status == "paid"
        local cost = paid and "Paid " .. dial.spice or tostring(dial.spice)
        if dial.bonus > 0 then cost = cost .. "  +" .. dial.bonus end
        ink = ink .. detail(#cost > 2 and 118 or 101, 69, cost, #cost > 2 and 43 or 83, paid and "#08584F")
    end
    local binding = play and play.dials and play.dials[owner]
    ink = ink .. Readout.print(object, owner, dial, binding, detail, Plan.troop)
    if displayOwner(object) then return object.UI.setXml(ink) end
    Plan.paint(object, owner, dial, ink)
end

local function private(object)
    local zone = Tabletop.privateZone(object)
    if zone then return zone.getData().FogColor end
end

-- A helper can withdraw a public seal or handle a revealed wheel. The
-- first flip of a draft still belongs to the player whose plan it opens.
local function canHandle(wheel, owner, dial, actor)
    if actor == owner then return true end
    if not dial or not (dial.revealed or dial.seal or (dial.opening and not dial.opening.home)) then return false end
    return Tabletop.participating(actor) and not Tabletop.inHandOrHidden(wheel)
end

local function frozen(dial)
    return dial and (dial.revealed or dial.seal or dial.pledge or dial.opening)
end

local function committed(dial, play)
    return dial and (dial.pledge or dial.opening or (dial.battle and play.battle and dial.battle == play.battle.id))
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

-- Zone membership can lag a drop by a frame. A moved hidden zone must not
-- allow a wheel on the public board to stand in for one behind the shield.
local function station(object, owner, savedZone)
    if not object or object.isDestroyed() or held(object) then return end
    local zone = Plan.zoneOf(object)
    -- Native TTS drops a non-interactable piece from getZones(). Only
    -- use its original zone, and recheck both footprints and the owner.
    local fallback = savedZone and not zone and not object.interactable and object.getLock() and #object.getZones() == 0
    if fallback then
        zone = getObjectFromGUID(savedZone)
    end
    if zone and (zone.getGMNotes() ~= "dz:private" or (savedZone and zone.getGUID() ~= savedZone)) then return end
    if not zone then return end
    local data = zone.getData()
    if data.Name ~= "FogOfWarTrigger" or data.FogColor ~= owner or data.FogReverseHiding then return end
    local p = object.getPosition()
    local function inside(origin, angle, width, depth)
        local x, z = p.x-origin.x, p.z-origin.z
        local c, s = math.cos(angle), math.sin(angle)
        return math.abs(x*c - z*s) < width/2 and math.abs(x*s + z*c) < depth/2
    end
    local function coveredBy(candidate)
        local center, size = candidate.getPosition(), candidate.getScale()
        return math.abs(p.y-center.y) <= size.y/2 and inside(center, math.rad(candidate.getRotation().y), size.x, size.z)
    end
    if not coveredBy(zone) then return end
    if fallback then
        for _, other in ipairs(getObjects()) do
            if other.getGUID() ~= savedZone and (other.getGMNotes() == "dz:private"
                or other.type == "FogOfWarTrigger" or other.type == "FogOfWar") and coveredBy(other) then return end
        end
    end
    for seat, color in ipairs(seats) do
        if color == owner then
            local home, scale = Tabletop.station(#seats, seat, 0, 0), Tabletop.scale(#seats)
            if inside(home, -(seat-1)*2*math.pi/#seats, Tabletop.privateWidth(#seats)*scale, 11.4*scale) then return zone end
        end
    end
end

local function privateStation(wheel, owner, savedZone)
    local zone = station(wheel, owner, savedZone)
    return zone and not wheel.is_face_down and not Motion.busy(wheel) and zone.getGUID()
end

-- TTS can report an empty zone list on the first frame of a restored
-- game. A pinned wheel at its original station is still a private draft.
local function privateDraft(wheel, owner)
    if private(wheel) == owner then return true end
    if not wheel.getLock() then return false end
    for seat, color in ipairs(seats) do
        if color == owner then
            local p = wheel.getPosition()
            local home = Tabletop.station(#seats, seat, Tabletop.wheelX(#seats), Tabletop.wheelZ)
            return (p.x-home.x)^2 + (p.z-home.z)^2 < 0.1^2
        end
    end
    return false
end

-- Visiting the private station is an owner action, including after reload.
function Wheel.visit(owner)
    for _, wheel in ipairs(getObjects()) do
        if identify(wheel) == owner then
            if privateStation(wheel, owner) then Plan.change(wheel, owner) end
            return wheel.getPosition()
        end
    end
end

-- TTS omits non-interactable objects from fog. Keep a separate owner
-- restriction on the private wheel for the entire commitment.
local function holdStation(wheel, owner)
    Tabletop.onlyFor(wheel, owner)
    wheel.setLock(true)
    wheel.interactable = false
end

-- The wheel stays fixed while editing. TTS disables native rotation on
-- locked pieces, so keep fractional adjustments in its context menu.
function Wheel.pin(wheel, play)
    local owner, mode = identify(wheel)
    if not owner then return end
    wheel.setLock(true)
    wheel.setDescription(instructions)
    wheel.clearContextMenu()
    local step = mode == "advanced" and "0.5" or "1"
    local function change(color, delta)
        if color == owner and wheel.interactable and not Motion.busy(wheel) then
            Wheel.tryRotate(wheel, 0, 0, play, color, delta, 0)
        end
    end
    wheel.addContextMenuItem("Add " .. step .. " strength", function(color) change(color, 15) end)
    wheel.addContextMenuItem("Subtract " .. step .. " strength", function(color) change(color, -15) end)
end

local function releasePledge(owner, pledge, dial, play, restore)
    local wheel = Motion.find(pledge.wheel)
    PlanPieces.lock(play, owner, false)
    if not wheel or identify(wheel) ~= owner then return end
    wheel.setLock(true)
    wheel.interactable = true
    wheel.setInvisibleTo({})
    paint(wheel, owner, dial, play)
    if restore and not held(wheel) then
        Motion.home(wheel, {pledge.x, pledge.y, pledge.z}, {0, pledge.yaw, 0})
    end
end

function Wheel.ready(play, owner, ready)
    if not owner then return false end
    local dial = play.wheels and play.wheels[owner]
    if dial and dial.opening then return false end
    if not ready then
        if dial and dial.pledge then
            local pledge = dial.pledge
            dial.pledge = nil
            releasePledge(owner, pledge, dial, play, false)
        end
        return true
    end
    if frozen(dial) or pending(play, owner) then return false end
    local wheel
    for _, piece in ipairs(getObjects()) do
        if identify(piece) == owner then
            if wheel then return false end
            wheel = piece
        end
    end
    local zone = privateStation(wheel, owner)
    local inventory = PlanPieces.signature(play, owner)
    if not zone or not inventory or not wheel.getLock() or wheel.interactable == false then return false end
    if not BattleSpice.fund(play, owner, dial) then return false end
    local p = wheel.getPosition()
    dial = dial or {value = 0}
    dial.pledge = {
        wheel = wheel.getGUID(), zone = zone, inventory = inventory, battle = play.battle and play.battle.id,
        x = p.x, y = p.y, z = p.z, yaw = wheel.getRotation().y
    }
    play.wheels = play.wheels or {}
    play.wheels[owner] = dial
    holdStation(wheel, owner)
    PlanPieces.lock(play, owner, true)
    return true
end

local function withdraw(play, owner, dial, turnBack)
    local wheel = getObjectFromGUID(dial.seal.wheel)
    PlanPieces.lock(play, owner, false)
    dial.seal = nil
    if wheel then
        paint(wheel, owner, dial)
        if turnBack and not held(wheel) then
            Motion.home(wheel, nil, {0, wheel.getRotation().y, 0})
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
local function offerPayment(play, wheel, pieces, dial)
    if not Payments.inBattle(play) or not dial.counts or not dial.spice or dial.spice <= 0
        or wheel.getGMNotes():match(":basic$") then return end
    for _, piece in ipairs(pieces) do
        if piece.kind == "spice" then return end
    end
    dial.payment = {wheel = wheel.getGUID(), step = play.phaseStep, status = "open"}
end

local function settle(token, play, actor)
    local seat = Payments.battleSeat(token, actor)
    local color = seat and seats[seat]
    local dial = color and play.wheels and play.wheels[color]
    local payment = dial and dial.revealed and dial.payment
    if not payment or payment.step ~= play.phaseStep or not Payments.inBattle(play) then return end
    local wheel = getObjectFromGUID(payment.wheel)
    if not wheel or (displayOwner(wheel) or identify(wheel)) ~= color
        or held(wheel) or Tabletop.inHandOrHidden(wheel) or not room(wheel) then return end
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
    if dial.opening then
        dial.opening.battleStep = nil
        BattleSpice.refund(play, color)
    end
    local payment = dial.payment
    if payment and payment.status == "open" then
        payment.status = "manual"
        local wheel = getObjectFromGUID(payment.wheel)
        if wheel then paint(wheel, color, dial, play) end
    end
end

function Wheel.phase(play)
    for color in pairs(play.wheels or {}) do
        Wheel.manual(play, color)
        if not Payments.inBattle(play) then BattleSpice.refund(play, color) end
    end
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

-- Homebrew plans can include several leaders. Only single cards can join a plan.
local function kind(object, owner, mode)
    local tag = object.getGMNotes() or ""
    local seat = tonumber(tag:match("^dz:leader:(%d+)$"))
    if seat and seats[seat] == owner then return "leader" end
    if tag == "dz:spice" and mode ~= "basic" then return "spice" end
    if object.type == "Card" and tag ~= "dz:traitors" then return "card" end
end

function Wheel.accept(container, object, play)
    -- Prevent TTS from combining overlapping cards into a deck.
    return not (Forces.identify(object) or identify(object) or displayOwner(object) or identify(container)
        or PlanPieces.owner(play, object) or PlanPieces.owner(play, container))
end

-- Save the public spot and the pieces at commitment. Neither dragging a wheel
-- behind a shield nor a reload during the flip can redirect the deal.
local function capture(wheel, inventory, opponent, target, opposite)
    local p, scale = target or wheel.getPosition(), wheel.getScale()
    local yaw = wheel.getRotation().y
    local cards, shiftX, shiftZ = yaw, 0, 0
    if opponent then
        -- Keep the card rows perpendicular to the line of battle. Otherwise
        -- adjacent seats can deal their cards directly onto the opposing dial.
        local q = opposite or opponent.getPosition()
        cards = math.deg(math.atan2(p.z - q.z, q.x - p.x))
        local distance = math.sqrt((p.x-q.x)^2 + (p.z-q.z)^2)
        -- With nine or more seats a wheel may be narrower than two cards.
        local shift = math.max(0, 2.12 - distance/2)
        shiftX, shiftZ = -math.cos(math.rad(cards))*shift, math.sin(math.rad(cards))*shift
        -- Opponents sitting at different angles still read the result together.
        -- Use one heading for both sides, including wheels at the edge of the map.
        cards = (cards + 90) % 180 - 90
        local x, z = (p.x + q.x)/2, (p.z + q.z)/2
        if x*x + z*z > (Tabletop.publicRadius(#seats) - 7)^2 and
            x * math.sin(math.rad(cards)) + z * math.cos(math.rad(cards)) > 0 then
            cards = cards + 180
        end
        yaw = target and 0 or cards
    end
    local limit = Tabletop.publicRadius(#seats)
    if not opponent and p.x^2 + p.z^2 > (limit - 7)^2 and
        p.x * math.sin(math.rad(cards)) + p.z * math.cos(math.rad(cards)) > 0 then
        cards = cards + 180
    end
    return {
        x = p.x, y = p.y, z = p.z, yaw = yaw, cardYaw = cards,
        shiftX = shiftX, shiftZ = shiftZ, wheel = wheel.getGUID(), opponent = opponent and identify(opponent),
        sx = scale.x, sy = scale.y, sz = scale.z, inventory = inventory
    }
end

local leaderX, leaderZ = -0.88, -0.635
local looseX, looseZ = -1.18, 1.08
local function release(play, owner, spot, resolved)
    local pieces = PlanPieces.publish(play, owner, resolved)
    if #pieces == 0 then return end
    local leaders, spice, cards = {}, {}, {}
    for i, piece in ipairs(pieces) do
        local group = piece.kind == "leader" and leaders or piece.kind == "spice" and spice or cards
        group[#group+1] = resolved[i]
    end
    local angle = math.rad(spot.yaw)
    local c, s = math.cos(angle), math.sin(angle)
    local function take(piece, x, height, z, yaw)
        -- The physical flip reverses the local X and Y axes.
        x, z = -x * spot.sx, z * spot.sz
        piece.setRotation({0, yaw or (spot.yaw + 180) % 360, 0})
        piece.setPosition({spot.x + x*c + z*s, spot.y + height * spot.sy, spot.z - x*s + z*c})
    end
    local step = math.min(0.28, 0.46 / math.max(1, #leaders-1))
    for i, piece in ipairs(leaders) do
        if spot.lift then
            RevealFan.take(piece, spot, "leader", i, #leaders)
        else
            take(piece, leaderX - (i-1 - (#leaders-1)/3)*step, 0.28 + (#leaders+1-i)*0.16, leaderZ, 180)
        end
    end
    for i, piece in ipairs(spice) do take(piece, looseX, 0.28 + i*0.16, looseZ) end
    for i, piece in ipairs(cards) do
        if spot.lift and #cards <= 4 then
            RevealFan.take(piece, spot, "card", i, #cards)
        else
            local card = spot.cards[i]
            piece.setRotation({0, (card.yaw + 180) % 360, 0})
            piece.setPosition({card.x, spot.y + 0.28, card.z})
        end
        RevealFan.mark(play, owner, piece, spot)
    end
end

local session

-- Only the rotation changes the plan's silhouette. Both wheel centres
-- stay over the claim spots. Lift the low rim just clear of the panel.
local function pose(wheel, spot, angle)
    local lift = spot.lift * math.sin(math.rad(angle))
    if wheel and not wheel.isDestroyed() then
        wheel.setPosition({spot.x, spot.y + lift, spot.z})
        wheel.setRotation({0, 0, angle})
    end
    RevealFan.pose(spot, angle, lift)
end

local function finishTurn(wheel, plan)
    local spot = plan.turn
    pose(wheel, spot, 180)
    RevealFan.finish(spot)
    if wheel and not wheel.isDestroyed() then wheel.interactable = true end
    plan.turn = nil
end

-- The public face has no private UI or attachments. Load its mesh
-- below the table while the crests still cover both sides.
local function displayFace(owner, spot)
    for _, piece in ipairs(getObjects()) do
        if displayOwner(piece) == owner then return piece end
    end
    local wheel = getObjectFromGUID(spot.wheel)
    if not wheel or identify(wheel) ~= owner then return end
    local _, mode = identify(wheel)
    local data = wheel.getData()
    local mesh = data.CustomMesh
    local face = part("face", mesh and mesh.DiffuseURL or wheelRoot .. "face.png" .. mediaVersion)
    for _, child in ipairs(data.ChildObjects or {}) do
        -- Only mirror the fixed artwork. Attachments such as readouts
        -- and the real pieces are assembled independently at reveal.
        local name = (child.GMNotes or ""):match("^dz:wheel%-([%a%-]+)$")
        local url = child.CustomMesh and child.CustomMesh.MeshURL or ""
        local legacy = (child.GMNotes or "") == "" and (url == wheelRoot .. "crest.obj"
            or url:match("^(.-)%?v=") == wheelRoot .. "crest.obj")
        if legacy or name == "rim" or name == "token" or name == "cheap-hero" or name == "no-leader" then
            if legacy then name = "crest" else face.CustomMesh.MeshURL = mesh.MeshURL end
            local copy = part(name, child.CustomMesh.DiffuseURL)
            copy.GMNotes, copy.ColorDiffuse = child.GMNotes, child.ColorDiffuse
            copy.CustomMesh.CastShadows = false
            face.ChildObjects = face.ChildObjects or {}
            table.insert(face.ChildObjects, copy)
        end
    end
    face.GMNotes = "dz:reveal:" .. owner .. ":" .. mode
    face.Locked, face.DragSelectable = true, false
    local t = face.Transform
    t.posX, t.posY, t.posZ = spot.x, -7, spot.z
    t.scaleX, t.scaleY, t.scaleZ, t.rotZ = spot.sx, spot.sy, spot.sz, 180
    local piece = spawnObjectData({data=face})
    if piece then piece.interactable = false end
    return piece
end

local function showPlans(plans, token, backs, attempts)
    if session ~= token then return end
    -- Give cold custom tiles time to load out of sight. The public backs
    -- stay put until both sides can turn in a single uninterrupted motion.
    if backs and attempts < 120 then
        for _, entry in ipairs(plans) do
            if RevealFan.loading(entry.spot) then
                return Wait.frames(function() showPlans(plans, token, backs, attempts+1) end, 1)
            end
        end
    end
    local close = backs and crestTurnSeconds or 0
    Motion.run(0, close + .4, function(_, fraction)
        if session ~= token then return false end
        local elapsed = fraction*(close + .4)
        if backs then
            backs(math.min(1, elapsed / close))
            if elapsed < close then return end
            backs = nil
        end
        local t = (elapsed - close)/.4
        local angle = 180 - 90*(1-t)^2
        for _, entry in ipairs(plans) do
            if entry.dial.turn == entry.spot then pose(entry.wheel, entry.spot, angle) end
        end
    end, function()
        for _, entry in ipairs(plans) do
            if entry.dial.turn == entry.spot then finishTurn(entry.wheel, entry.dial) end
        end
    end)
end

-- Check both sets of physical pieces in one callback
-- before either strength or any physical piece leaves the private area.
local function reveal(wheel, owner, dial, play, backs)
    local spot = dial.opening
    if not spot then return end
    local token = session
    local faces, attempts = {}, 0
    if spot.home then
        faces[owner] = displayFace(owner, spot)
        local other = play.wheels[spot.opponent]
        if other and other.opening then faces[spot.opponent] = displayFace(spot.opponent, other.opening) end
    end
    wheel.interactable = false
    if spot.opponent and not spot.home then
        wheel.setLock(true)
        wheel.setRotationSmooth({0, spot.yaw, 180}, false, true)
    end
    local function disclose()
        if token ~= session or dial.opening ~= spot then return end
        for _, face in pairs(faces) do
            if not face.isDestroyed() and (face.spawning or face.loading_custom) and attempts < 120 then
                attempts = attempts + 1
                return Wait.frames(disclose, 1)
            end
        end
        local plans = {}
        local function check(color)
            local plan = play.wheels[color]
            local locked = plan and plan.opening
            if not locked then return false end
            local item = Motion.find(locked.wheel or wheel.getGUID())
            local pieces, resolved = PlanPieces.list(play, color), {}
            plans[#plans+1] = {owner = color, dial = plan, wheel = item, pieces = pieces, spot = locked, resolved = resolved}
            if not item or item.isDestroyed() or identify(item) ~= color then return false end
            local inventory = PlanPieces.signature(play, color, true, resolved)
            if not inventory or (locked.inventory and inventory ~= locked.inventory) then return false end
            if not BattleSpice.valid(play, color, plan) then return false end
            if spot.home then
                local face = faces[color]
                if not face or face.isDestroyed() or face.spawning or face.loading_custom
                    or not face.getGUID() or face.getGUID() == "" then return false end
                local home = locked.home
                if not home or not locked.closed or not privateStation(item, color, home.zone)
                    or not item.getLock() or item.interactable
                    or home.battle ~= (play.battle and play.battle.id) then return false end
                local p = item.getPosition()
                if (p.x-home.x)^2 + (p.z-home.z)^2 > 0.1^2 then return false end
            end
            return true
        end
        local valid = check(owner)
        if spot.opponent then valid = check(spot.opponent) and valid end
        if not valid then
            printToAll(spot.home and "A battle plan changed. Check your wheels and mark ready again."
                or "A battle plan changed. Check your wheels and flip again.")
        elseif not RevealSpace.arrange(plans, play) then
            valid = false
            printToAll(spot.home and "Clear the wheel and card areas, then mark ready again."
                or "The cards need more room. Move the wheels toward the centre and flip again.")
        end
        if not valid then
            for _, face in pairs(faces) do
                if not face.isDestroyed() then face.destruct() end
            end
        end
        for _, entry in ipairs(plans) do
            local item, color, plan = entry.wheel, entry.owner, entry.dial
            plan.opening, plan.revealed = false, valid
            if not valid then BattleSpice.refund(play, color) end
            if not valid and not entry.spot.home then PlanPieces.lock(play, color, false) end
            if not valid and entry.spot.home then
                releasePledge(color, entry.spot.home, plan, play, true)
            elseif item and not item.isDestroyed() then
                local target = entry.spot
                if target.home then
                    plan.station, plan.battle = target.home.wheel, target.home.battle
                    Plan.paint(item, color, plan, "")
                    item = faces[color]
                    entry.wheel, target.wheel = item, item.getGUID()
                    plan.floating = target.wheel
                end
                if target.home and target.y > 1.5 then
                    target.lift = 2.25 * target.sx
                    plan.turn = target
                elseif target.opponent then
                    if target.home then item.setPosition({target.x, target.y, target.z}) end
                    item.setRotation({0, target.yaw, 180})
                    item.setLock(target.home ~= nil)
                end
                item.interactable = not plan.turn
                if not valid then Motion.home(item, nil, {0, item.getRotation().y, 0}) end
                if valid and not BattleSpice.pay(play, color, plan, item)
                    and entry.spot.battleStep and entry.spot.battleStep == play.phaseStep then
                    offerPayment(play, item, entry.pieces, plan)
                end
                paint(item, color, plan, play)
            end
            if valid then
                release(play, color, entry.spot, entry.resolved)
                if not entry.spot.home and plan.counts and play.dials and play.dials[color] then
                    printToAll(color .. "   /   " .. Forces.summary(play.dials[color], plan))
                end
            end
        end
        if valid and spot.lift then showPlans(plans, token, backs, 0) end
    end
    if spot.home then Wait.time(disclose, crestTurnSeconds) else Wait.frames(disclose, 30) end
end

local function resetStation(play, owner, dial)
    local face = Motion.find(dial.floating)
    if face and displayOwner(face) == owner then
        Readout.clear(face)
        face.destruct()
    end
    play.wheels[owner] = nil
    releasePledge(owner, {wheel=dial.station}, nil, play, false)
end

function Wheel.settleBattle(play)
    RevealFan.clear()
    for owner, dial in pairs(play.wheels or {}) do
        if dial.floating and dial.battle == play.battle.id then
            if dial.station then
                resetStation(play, owner, dial)
            else
                -- Older saves moved the real wheel onto the board.
                local object = getObjectFromGUID(dial.floating)
                dial.floating = nil
                if object and identify(object) then object.setLock(false) end
            end
        end
    end
end

function Wheel.start(play)
    session = {}
    RevealFan.start(play)
    PlanPieces.start(play)
    BattleSpice.start(play)
    for first, dial in pairs(play.wheels or {}) do
        -- A public flip has already drawn the real pieces. A reload
        -- finishes their poses without publishing them twice.
        if dial.turn then finishTurn(Motion.find(dial.turn.wheel), dial) end
        if dial.station and dial.battle ~= (play.battle and play.battle.id) then
            resetStation(play, first, dial)
        end
        -- With no wheel left to run its flip callback, release the private
        -- pieces here so the battle can return to planning after a reload.
        local spot = dial.opening
        if spot and spot.home and not Motion.find(spot.wheel) then
            dial.opening = false
            releasePledge(first, spot.home, dial, play, false)
        end
        if dial.pledge and dial.pledge.battle ~= (play.battle and play.battle.id) then
            Wheel.ready(play, first, false)
        end
        if dial.seal and not together(dial.seal) then withdraw(play, first, dial, true) end
        -- Native bag callbacks are lost on reload. Never retry a transfer.
        if dial.payment and dial.payment.status == "sending" then dial.payment.status = "check" end
    end
    for _, object in ipairs(getObjects()) do
        RevealFan.restore(object)
        Forces.bind(object, play)
        local display = displayOwner(object)
        local owner = display or identify(object)
        local dial = owner and play.wheels and play.wheels[owner]
        if dial and not display then
            dial = BattleSpice.restore(play, owner, dial, privateDraft(object, owner))
            play.wheels[owner] = dial
        end
        if owner and not display and not (dial and (dial.revealed or dial.seal) and not dial.station) then
            Wheel.pin(object, play)
        end
        if display then
            if dial and dial.station and dial.floating == object.getGUID() then
                object.setLock(true)
                object.interactable = true
                paint(object, owner, dial, play)
            elseif not (dial and dial.opening and dial.opening.home) then
                object.destruct()
            end
        elseif dial and dial.station then
            holdStation(object, owner)
            Plan.paint(object, owner, dial, "")
        elseif dial then
            if (dial.pledge and dial.pledge.wheel == object.getGUID()) or (dial.opening and dial.opening.closed) then
                holdStation(object, owner)
            end
            paint(object, owner, dial, play)
        end
        if dial and not display and not dial.station and (dial.revealed or dial.opening) then
            reveal(object, owner, dial, play)
        end
    end
end

local function set(object, play, owner, mode, value)
    play.wheels = play.wheels or {}
    local previous = play.wheels[owner] or {}
    if not previous.counts then
        if mode == "kiss" then value = math.min(value, dialRules.KISS_DIAL_CAP) end
        value = math.max(0, value)
    end
    previous.value = value
    play.wheels[owner] = previous
    paint(object, owner, play.wheels[owner], play)
    Plan.change(object, owner)
end

local function commit(object, color, play, number, step, flip)
    local owner, index = Forces.identify(object)
    if not owner then return false end
    local binding = play.dials and play.dials[owner]
    if not binding or owner ~= color then return true end
    play.wheels = play.wheels or {}
    local old = play.wheels[owner] or {}
    if frozen(old) then return true end
    for _, wheel in ipairs(getObjects()) do
        if identify(wheel) == owner then
            local dial, err
            if privateDraft(wheel, owner) then
                dial, err = BattleSpice.edit(play, owner, binding, old, index, number, step, flip)
            else
                dial, err = Forces.edit(binding, old, index, number, step, flip)
                if dial then BattleSpice.refund(play, owner) end
            end
            if not dial then
                if err then Tabletop.notify(err, owner) end
                return true
            end
            play.wheels[owner] = dial
            paint(wheel, owner, dial, play)
            Plan.change(wheel, owner)
            return true
        end
    end
    return true
end

function Wheel.increment(object, color, play)
    return commit(object, color, play, nil, 1, false)
end

function Wheel.number(object, color, number, play)
    if commit(object, color, play, number) then return true end
    local owner, mode = identify(object)
    if not owner then return end
    local dial = play.wheels and play.wheels[owner]
    if color == owner and not frozen(dial) then set(object, play, owner, mode, number) end
    return true
end

-- tryObjectRotate and onObjectRotate may arrive interleaved for two players.
-- Bind each flip to the exact opponent and pieces visible when it was requested.
local flips = {}

function Wheel.tryRotate(object, flip, oldFlip, play, color, spin, oldSpin)
    if displayOwner(object) then return false end
    local owner, mode = identify(object)
    if not owner then
        local step = (spin - oldSpin) % 360 > 180 and -1 or 1
        return not commit(object, color, play, nil, step, flip ~= oldFlip)
    end
    local dial = play.wheels and play.wheels[owner]
    if not canHandle(object, owner, dial, color) or committed(dial, play) then return false end
    if dial and dial.revealed then return not dial.payment or dial.payment.status ~= "sending" end
    if dial and dial.seal then return flip ~= oldFlip end
    if flip ~= oldFlip then
        flips[owner] = nil
        if play.battle then return false end
        if private(object) or held(object) then
            Tabletop.notify("Set the wheel down outside the shield before flipping it.", owner)
            return false
        end
        local first, waiting = pending(play, owner)
        local other, ambiguous
        if first then
            local seal = waiting.seal
            if not together(seal) or PlanPieces.signature(play, first, true) ~= seal.inventory then
                withdraw(play, first, waiting, true)
                return false
            end
            other = getObjectFromGUID(seal.wheel)
            if seal.other ~= object.getGUID() or held(other) then return false end
        else
            other, ambiguous = neighbor(object, owner, play)
        end
        if ambiguous then
            Tabletop.notify("Set just the two opposing wheels side by side.", owner)
            return false
        end
        if not room(object) or (other and not room(other)) then
            Tabletop.notify("Move the battle closer to the map so both plans stay in view.", owner)
            return false
        end
        local inventory = PlanPieces.signature(play, owner)
        if not inventory then return false end
        flips[owner] = {
            wheel = object.getGUID(), other = other and other.getGUID(), inventory = inventory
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

local function commitFlip(object, owner, dial, play, opponent, target, opposite)
    local inventory = PlanPieces.signature(play, owner, target or dial.seal)
    PlanPieces.lock(play, owner, true)
    dial.opening = capture(object, inventory, opponent, target, opposite)
    if target then
        Plan.hide(object)
        dial.opening.home, dial.opening.closed = dial.pledge, true
        dial.pledge = nil
    end
    if Payments.inBattle(play) then dial.opening.battleStep = play.phaseStep end
    dial.seal, dial.revealed = nil, false
    play.wheels[owner] = dial
    paint(object, owner, dial)
    if not target then reveal(object, owner, dial, play) end
end

local function prepared(play, owner, target)
    if type(target.x) ~= "number" or type(target.y) ~= "number" or type(target.z) ~= "number" then return end
    local dial = play.wheels and play.wheels[owner]
    local pledge = dial and dial.pledge
    if not pledge or pledge.battle ~= (play.battle and play.battle.id) then return end
    if not BattleSpice.valid(play, owner, dial) then return end
    local wheel = Motion.find(pledge.wheel)
    if not privateStation(wheel, owner, pledge.zone) or identify(wheel) ~= owner or not wheel.getLock()
        or wheel.interactable
        or PlanPieces.signature(play, owner, true) ~= pledge.inventory then return end
    local p = wheel.getPosition()
    if (p.x-pledge.x)^2 + (p.z-pledge.z)^2 > 0.1^2 then return end
    if target.x^2 + target.z^2 > (Tabletop.publicRadius(#seats) - 2.25 * wheel.getScale().x)^2 then return end
    return wheel
end

function Wheel.launch(play, left, right, a, b, backs)
    if left == right or not a or not b then return false end
    local sides = play.battle and play.battle.sides
    if sides and ((sides.left and seats[sides.left.seat] ~= left)
        or (sides.right and seats[sides.right.seat] ~= right)) then return false end
    local first, second = prepared(play, left, a), prepared(play, right, b)
    if not first or not second or b.x-a.x < 2.25 * (first.getScale().x + second.getScale().x) then return false end
    commitFlip(first, left, play.wheels[left], play, second, a, b)
    commitFlip(second, right, play.wheels[right], play, first, b, a)
    reveal(first, left, play.wheels[left], play, backs)
    return true
end

function Wheel.rotate(object, flip, oldFlip, play, color)
    local owner = identify(object)
    if not owner or flip == oldFlip then return end
    play.wheels = play.wheels or {}
    local dial = play.wheels[owner] or {value = 0}
    if not canHandle(object, owner, dial, color) or committed(dial, play) then return end
    if dial.revealed then
        dial.revealed = false
        play.wheels[owner] = nil
        return paint(object, owner, nil)
    end
    if dial.seal then return withdraw(play, owner, dial, false) end
    local request = flips[owner]
    flips[owner] = nil
    local function cancel()
        Motion.home(object, nil, {0, object.getRotation().y, 0})
    end
    if play.battle or not request or request.wheel ~= object.getGUID() or private(object) or held(object) or not room(object)
        or request.inventory ~= PlanPieces.signature(play, owner) then return cancel() end
    local first, waiting = pending(play, owner)
    if first then
        local seal = waiting.seal
        if seal.wheel ~= request.other or seal.other ~= request.wheel then return cancel() end
        if not together(seal) or PlanPieces.signature(play, first, true) ~= seal.inventory then
            withdraw(play, first, waiting, true)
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
    PlanPieces.lock(play, owner, true)
    request.opponent = identify(other)
    dial.seal = request
    play.wheels[owner] = dial
    paint(object, owner, dial)
    printToAll(owner .. " sealed a plan. " .. dial.seal.opponent ..
        " can flip to reveal both. Flip the sealed wheel again to withdraw.")
end

local function receive(object, wheel, play, color)
    local owner, mode = identify(wheel)
    if not owner then owner, mode = displayOwner(wheel) end
    if not owner then return end
    local dial = play.wheels and play.wheels[owner]
    if not canHandle(wheel, owner, dial, color) then return end
    if dial and dial.station and wheel.getGUID() ~= dial.floating then return end
    local piece = kind(object, owner, mode)
    if dial and (dial.revealed or dial.opening) and mode ~= "basic" and Payments.isSpice(object) then
        piece = "spice"
    end
    if not piece then return end
    local p = object.getPosition()
    local center = wheel.getPosition()
    local dx, dz, scale = p.x-center.x, p.z-center.z, wheel.getScale().x
    if dx^2 + dz^2 > (2.25*scale)^2 then
        if piece ~= "card" then return end
        local angle = math.rad(wheel.getRotation().y)
        local c, s = math.cos(angle), math.sin(angle)
        local front = dx*s + dz*c
        if math.abs(dx*c - dz*s) > 2.25*scale or front < 0 or front > 3.62*scale then return end
    end

    if dial and dial.opening then
        if piece == "spice" and not dial.opening.home then Wheel.manual(play, owner) end
        return
    end
    if dial and dial.revealed then
        if piece == "card" then return end
        if piece == "spice" then Wheel.manual(play, owner) end
        local point = piece == "leader" and {leaderX,-0.34,leaderZ} or {looseX,-0.34,looseZ}
        Motion.home(object, wheel.positionToWorld(point), piece == "leader" and {0, 180, object.is_face_down and 180 or 0} or nil)
        return true
    end
    if private(wheel) ~= owner then return end
    if frozen(dial) or not PlanPieces.add(play, owner, wheel, object, piece) then return end
    if piece == "spice" then
        BattleSpice.refund(play, owner)
        if dial and dial.spice and dial.spice > 0 and play.dials and play.dials[owner] then
            local funded = BattleSpice.edit(play, owner, play.dials[owner], dial, 0, dial.spice)
            if funded then
                play.wheels[owner] = funded
                paint(wheel, owner, funded, play)
            end
        end
    end
    Plan.change(wheel, color)
    return true
end

local function dropDisc(object, play, owner)
    local p = object.getPosition()
    for _, wheel in ipairs(getObjects()) do
        if identify(wheel) == owner and not held(wheel) and not wheel.is_face_down and private(wheel) == owner then
            local q = wheel.getPosition()
            if (p.x-q.x)^2 + (p.z-q.z)^2 <= (2.25 * wheel.getScale().x)^2 then
                -- One turn adds a troop or advances to the next legal spice cost.
                return commit(object, owner, play, nil, 1, false)
            end
        end
    end
end

function Wheel.drop(object, play, color)
    local discOwner = (Forces.identify(object))
    if discOwner then
        if color == discOwner then dropDisc(object, play, discOwner) end
        return Forces.home(object, play)
    end
    if settle(object, play, color) then return true end
    local owner = identify(object)
    if owner then
        -- Right a wheel knocked over in transit without exposing a hidden plan.
        local dial = play.wheels and play.wheels[owner]
        if dial and (dial.pledge or dial.opening) then return true end
        local first, waiting = pending(play, owner)
        if first and not together(waiting.seal) then withdraw(play, first, waiting, true) end
        local actor = Seating.occupant(owner)
        Motion.home(object, nil, {0, object.getRotation().y, frozen(dial) and 180 or 0}, function()
            if color == owner and actor and actor == Seating.occupant(owner) then Plan.change(object, owner) end
        end)
        return true
    end
    for _, wheel in ipairs(getObjects()) do
        if receive(object, wheel, play, color) then return true end
    end
end

return Wheel
