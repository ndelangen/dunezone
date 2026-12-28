local Opening = {}
local x, z = 12.98, 13.16
local traitor, treachery = "dz:traitors", "dz:supply:treachery"
local gold, aqua = Pieces.tint("#EABA71"), Pieces.tint("#78D1CA")
local parts, busy = {}, false

-- A card keeps its role after TTS merges two decks or changes the last card's GUID.
-- Never give the card a tooltip that tells another player what is in a hand.
function Opening.prepare(kits, plan, issues)
    local s = {players = {}, steps = {}, index = 1, count = 4, traitors = 0, treachery = 0}
    local extras = {traitors = {}, forces = {}}
    local firstBack, wanted, leaders = nil, 0, 0
    for _, kit in ipairs(kits) do
        local data = kit.definition.data
        local count = data.rules.treacheryCount or 1
        leaders = leaders + #data.leaders
        wanted = wanted + count
        s.players[#s.players + 1] = {seat = kit.seat, count = count}
        for i, entry in ipairs(data.extraPhases or {}) do
            local slot = extras[entry.before]
            if slot then
                slot[#slot + 1] = {
                    id = entry.id, kind = entry.type or "instruction",
                    ready = entry.type ~= "prediction" and entry.allPlayersMustBeReady,
                    seat = kit.seat, before = entry.before, order = i,
                    priority = entry.priority or 10, title = entry.label, symbol = entry.symbol,
                    text = (kit.variant.name .. "   /   " .. (entry.instructions or entry.label)):gsub("[%[%]<>]", "")
                }
            end
        end
    end
    for _, piece in ipairs(plan) do
        local role = piece.GMNotes
        if (role == traitor or role == treachery) and (piece.Name == "Deck" or piece.Name == "CardCustom") then
            local cards = piece.ContainedObjects or {piece}
            for _, card in ipairs(cards) do
                card.GMNotes = role
                if role == traitor then
                    local _, sheet = next(card.CustomDeck)
                    if firstBack and firstBack ~= sheet.BackURL then s.manualTraitors = true end
                    firstBack = sheet.BackURL
                    s.traitors = s.traitors + 1
                else
                    s.treachery = s.treachery + 1
                end
            end
        end
    end
    if s.manualTraitors then
        issues[#issues + 1] = "The traitor cards have different backs. Deal them by hand."
    elseif s.traitors ~= leaders then
        issues[#issues + 1] = "The traitor deck is incomplete. Deal by hand."
        s.manualTraitors = true
    end
    local function step(kind, title, symbol, text, ready)
        for _, entry in ipairs(extras[kind] or {}) do s.steps[#s.steps + 1] = entry end
        s.steps[#s.steps + 1] = {
            kind = kind, title = title, symbol = "/vector/icon/" .. symbol .. ".svg", text = text, ready = ready
        }
    end
    if s.traitors > 0 and not s.manualTraitors then
        step("traitors", "Deal traitors", "traitor", "Flip to shuffle and deal. Type a number over this coin to change the count.")
        step("returns", "Gather returns", "hand-receiving", "Keep your chosen cards in hand. Put the rest face down outside your shield.", true)
    elseif s.manualTraitors then
        step("traitors", "Choose traitors", "traitor", "Choose traitors by hand.", true)
    elseif #extras.traitors > 0 then
        for _, entry in ipairs(extras.traitors) do s.steps[#s.steps + 1] = entry end
        -- Phase.order sorts declarations up to the next standard step. Without
        -- traitor cards, preserve that boundary until both groups are ordered.
        s.steps[#s.steps + 1] = {kind = "emptyTraitors"}
    end
    step("forces", "Place troops", "shipment_disc", "Turn your crest to find your reserves and any territories named in your starting instructions. Type a troop count on a reserve case.", true)
    if wanted > 0 and s.treachery > 0 then
        step("treachery", "Deal treachery", "treachery", "Deal each faction its starting treachery cards.")
    end
    step("storm", "Random storm", "storrm_standalone", "Flip for a random sector on Turn 1, or turn to keep the current sector.")
    return s
end

local function stepOf(s)
    return s and s.steps[s.index]
end

local function needsReady(step)
    return step.ready and step.kind ~= "prediction"
end

local function home()
    parts.coin.setRotation({0, 0, 0})
    parts.coin.setPosition({-x, 0.63, z})
    parts.coin.setVelocity({0, 0, 0})
    parts.coin.setAngularVelocity({0, 0, 0})
end

local function weather(play)
    if not play.phases or #play.phases == 0 then return end
    local phase = play.phases[(play.phaseStep or 0) % #play.phases + 1]
    if not phase.before and (phase.id == "storm" or phase.id == "spice-blow") then return phase end
end

function Opening.ready(play)
    local step = stepOf(play.opening)
    if not step or not needsReady(step) or not parts.hint or parts.hint.isDestroyed() then return end
    Phase.setupTitle(play)
    if play.turns and #play.turns.done < #play.order then
        parts.hint.TextTool.setValue(step.kind == "forces" and "Turn your crest for help" or "Flip your crest when ready")
    else
        parts.hint.TextTool.setValue((step.seat and seats[step.seat] or "Host") .. " flips")
    end
end

local function show(play)
    Prediction.phase(play)
    local s = play.opening
    local step = stepOf(s)
    if step and step.kind ~= "storm" then
        Order.setup(play, needsReady(step) and step or nil, s.index)
    elseif step and s.shown ~= s.index then
        -- The random storm action belongs to Turn 1. Its preceding homebrew
        -- phases use the normal turn order and their own readiness votes.
        Order.phase(play)
    end
    if not step then
        local phase = weather(play)
        if phase and parts.coin then
            local title, hint, description = Decks.weather(play)
            parts.title.TextTool.setValue(title)
            parts.hint.TextTool.setValue(hint)
            parts.coin.setName(title)
            parts.coin.setDescription(description or hint)
            home()
            Pieces.relief(parts.coin, phase.symbol, 1.17, 0.104, Pieces.tint("#291C12"))
            return
        end
        for _, key in ipairs({"title", "coin", "hint"}) do
            if parts[key] then parts[key].destruct() parts[key] = nil end
        end
        return
    end
    Phase.refresh(play)
    local title = step.title:gsub("[%[%]<>]", ""):gsub("%s+", " ")
    if step.kind == "traitors" and not s.manualTraitors then
        title = s.count == 1 and "Deal 1 traitor" or "Deal " .. s.count .. " traitors"
    end
    local prefix = step.seat and seats[step.seat] or "Setup"
    local label = #title <= 24 and title or prefix .. " setup"
    parts.title.TextTool.setValue(label)
    local readyHint = needsReady(step) and " Flip your crest above the phase track when ready." or ""
    if needsReady(step) then Opening.ready(play)
    else parts.hint.TextTool.setValue((step.seat and prefix or "Host") .. " flips   /   Turn to skip") end
    parts.coin.setName(prefix .. "   /   " .. title)
    parts.coin.setDescription(step.text .. readyHint .. " The host can turn this coin to skip.")
    home()
    Pieces.relief(parts.coin, step.symbol, 1.17, 0.104, Pieces.tint("#291C12"))
    if s.shown ~= s.index then
        s.shown = s.index
        local hint = #step.text < 320 and step.text or "Hover over the setup coin for your faction's instructions."
        printToAll(prefix .. "   /   " .. title .. "\n" .. hint .. readyHint, gold)
    end
end

function Opening.start(play)
    local s = play.opening
    if not s or (not stepOf(s) and not weather(play)) then return end
    if not s.ordered then
        Phase.order(s.steps, play.storm, play.count)
        for i, step in ipairs(s.steps) do
            if step.kind == "emptyTraitors" then table.remove(s.steps, i) break end
        end
        s.ordered = true
    end
    parts, busy = {}, false
    for _, object in ipairs(getObjects()) do
        local key = (object.getGMNotes() or ""):match("^dz:setup:(%a+)$")
        if key then parts[key] = object end
    end
    local function add(key, kind, px, py, pz, scale, text, size, tint)
        local coin = key == "coin"
        if parts[key] then
            parts[key].interactable = coin
            if text then parts[key].setPosition({px, py, pz}) end
            return
        end
        local object = spawnObjectData({data = {
            Name = kind, GMNotes = "dz:setup:" .. key, Locked = not coin, Tooltip = coin,
            Sticky = false, Snap = false, Grid = false, Hands = false, DragSelectable = false,
            Text = text and {Text = text, colorstate = tint, fontSize = size},
            ColorDiffuse = tint,
            Transform = {posX = px, posY = py, posZ = pz, rotX = text and 90 or 0, rotY = 0,
                rotZ = 0, scaleX = scale, scaleY = coin and 0.9 or scale, scaleZ = scale}
        }})
        object.interactable = coin
        parts[key] = object
    end
    add("title", "3DText", -x, 0.54, z + 1.55, 1, "", 27, gold)
    add("coin", "backgammon_piece_white", -x, 0.63, z, 1.89, nil, nil, gold)
    add("hint", "3DText", -x, 0.54, z - 1.31, 1, "", 20, aqua)
    if s.traitors > 0 then
        add("label", "3DText", x, 0.54, z + 2.03, 1, "Traitors", 25, gold)
        add("slot", "BlockSquare", 0, -0.5, 0, 1, nil, nil, gold)
        local path = {}
        for _, corner in ipairs({{-1,-1.30},{-0.86,-1.44},{0.86,-1.44},{1,-1.30},
                                 {1,1.30},{0.86,1.44},{-0.86,1.44},{-1,1.30}}) do
            path[#path + 1] = {x + corner[1], 1.024, z + corner[2]}
        end
        parts.slot.setVectorLines({{color = gold, thickness = 0.035, loop = true, points = path}})
    end
    Wait.frames(function() show(play) end, 2)
end

local function countRole(piece, role)
    if piece.type == "Card" then return piece.getGMNotes() == role and 1 or 0 end
    if piece.type ~= "Deck" then return 0 end
    local count = 0
    for _, card in ipairs(piece.getObjects()) do
        if card.gm_notes == role then count = count + 1 end
    end
    return count
end

-- Only handle unlocked face-down cards outside all hands. A different card mixed
-- into a stack must never get dealt as a traitor.
local function availablePile(object)
    return not object.getLock() and object.is_face_down and (not object.held_by_color or object.held_by_color == "")
end

local function behindShield(object)
    for _, zone in ipairs(object.getZones()) do
        if zone.getGMNotes() == "dz:private" then return true end
    end
    return false
end

local function sources(role, gather)
    local private, cards, total = {}, {}, 0
    for _, color in ipairs(seats) do
        local player = Player[color]
        for i = 1, player.getHandCount() do
            for _, o in ipairs(player.getHandObjects(i)) do private[o.getGUID()] = true end
        end
    end
    for _, object in ipairs(getObjects()) do
        if not private[object.getGUID()] then
            local count = countRole(object, role)
            -- The original traitor packs start behind each shield. Later returns
            -- and the treachery draw pile must be in public view.
            if count > 0 and not ((gather or role == treachery) and behindShield(object)) then
                if count ~= math.max(1, object.getQuantity()) then return nil, 0, "Separate the mixed deck first." end
                if not availablePile(object) then
                    return nil, 0, "Leave every stack unlocked and face down on the table."
                end
                total = total + count
                cards[#cards + 1] = object
            end
        end
    end
    return cards, total
end

local function finish(play, problem)
    busy = false
    if not stepOf(play.opening) then return end
    if problem then
        printToAll(problem .. " The host can turn the setup coin to skip this step.", gold)
    else
        Terrain.clearGuides(play)
        play.opening.index = play.opening.index + 1
    end
    show(play)
end

local function after(play, frames, action)
    Wait.frames(function()
        if not stepOf(play.opening) then busy = false return end
        local ok, err = pcall(action)
        if not ok then
            finish(play, "Setup paused. Check the pieces and your hands before continuing.")
            log(tostring(err))
        end
    end, frames)
end

local function deal(play, role, gather)
    local s = play.opening
    local piles, total, problem = sources(role, gather)
    if not piles then return finish(play, problem) end
    local needed = 0
    if not gather then
        if total ~= (role == traitor and s.traitors or s.treachery) then
            return finish(play, "Some cards have already moved. Check your hands before dealing.")
        end
        for _, player in ipairs(s.players) do
            if Player[seats[player.seat]].getHandCount() == 0 then return finish(play, "A player has no hand zone.") end
            needed = needed + (role == traitor and s.count or player.count)
        end
        if needed > total then return finish(play, "The deal needs " .. needed .. " cards. The table has " .. total .. ".") end
    end
    if total == 0 then return finish(play) end
    if role == treachery and #piles ~= 1 then return finish(play, "Stack the treachery deck first.") end
    local groups = #piles == 1 and piles or group(piles)
    if not groups or #groups ~= 1 then return finish(play, "Stack the traitor cards first.") end
    local pile = groups[1]
    local function ready()
        return not pile.isDestroyed() and availablePile(pile)
            and countRole(pile, role) == total and math.max(1, pile.getQuantity()) == total
    end
    local function distribute()
        if not ready() then return finish(play, "Check the deck.") end
        if role == traitor and total > 1 then pile.shuffle() end
        if gather then return finish(play) end
        for _, player in ipairs(s.players) do
            local n = role == traitor and s.count or player.count
            if n > 0 then
                pile.deal(n, seats[player.seat])
                total = total - n
                if total == 1 and pile.remainder then pile = pile.remainder end
            end
        end
        after(play, 30, function() finish(play) end)
    end
    if role == treachery then return distribute() end
    after(play, 4, function()
        if not ready() then return finish(play, "Check the deck.") end
        pile.setRotation({0, 180, 180})
        pile.setPositionSmooth({x, 1.15, z}, false, false)
        after(play, 36, distribute)
    end)
end

local function stormTurn(play)
    if not play.phases or #play.phases == 0 then return true end
    local index = play.phaseStep or 0
    local active = play.phases[index + 1]
    return active and active.id == "storm" and not active.before
end

local function perform(play, skip)
    local s = play.opening
    local step = stepOf(s)
    if not skip then
        if not Prediction.ready(play) then return finish(play, "Seal your prediction behind the shield.") end
        if needsReady(step) and not Order.ready(play) then
            return finish(play, "Everyone needs to flip their crest first.")
        end
        if step.kind == "traitors" and not s.manualTraitors then return deal(play, traitor, false) end
        if step.kind == "returns" then return deal(play, traitor, true) end
        if step.kind == "treachery" then return deal(play, treachery, false) end
        if step.kind == "storm" then
            if not stormTurn(play) then return finish(play, "Select Storm on the first turn.") end
            local marker = play.stormGuid and getObjectFromGUID(play.stormGuid)
            if not marker then return finish(play, "Wait for the storm marker.") end
            local angle = (math.random(18) - 0.5) * math.pi / 9
            marker.setPosition({15.55 * math.cos(angle), 0.67, -15.55 * math.sin(angle)})
            Storm.drop(marker, play)
        end
    end
    finish(play)
end

function Opening.canAdvance(play, color, destination)
    local step = stepOf(play.opening)
    if play.queue or busy or Decks.dealing() then
        printToColor("Wait for the table to finish this action.", color)
        return false
    end
    if not step then return true end
    local current = play.phases and play.phases[(play.phaseStep or 0) + 1]
    if step.kind == "storm" and current and current.before == "storm" then
        if not destination or destination.before == "storm" or (destination.id == "storm" and not destination.before) then
            return true
        end
    end
    printToColor("Finish setup first. The host can turn the setup coin to skip a step.", color)
    return false
end

function Opening.phase(play)
    local s = play.opening
    if not s or play.queue or stepOf(s) then return end
    if not parts.coin and weather(play) then return Opening.start(play) end
    show(play)
end

local function isCoin(object)
    return parts.coin and not parts.coin.isDestroyed() and object.getGUID() == parts.coin.getGUID()
end

function Opening.number(object, color, number, play)
    if not isCoin(object) then return end
    local s = play.opening
    local step = stepOf(s)
    if not busy and Player[color].host and step and step.kind == "traitors" and not s.manualTraitors and number > 0 then
        s.count = number
        show(play)
    end
    return true
end

function Opening.rotate(object, flip, oldFlip, play, color, spin, oldSpin)
    if not isCoin(object) or busy then return end
    if flip == oldFlip and (not spin or not oldSpin or (spin - oldSpin) % 360 == 0) then return end
    local step = stepOf(play.opening)
    if not step then
        if not weather(play) then return end
        local current = play.phaseStep
        busy = true
        Wait.frames(function()
            busy = false
            if current ~= play.phaseStep or not parts.coin then return end
            local function refresh()
                if current == play.phaseStep and parts.coin then show(play) end
            end
            if Player[color] and (Player[color].host or Player[color].seated) then
                if flip ~= oldFlip then
                    Decks.weatherFlip(play, refresh, Storm.advance)
                else
                    Decks.weatherTurn(play, (spin - oldSpin) % 360 > 180 and -1 or 1)
                end
            end
            refresh()
        end, 16)
        return
    end
    busy = true
    local allowed = Player[color].host or (step.seat and seats[step.seat] == color and flip ~= oldFlip)
    after(play, 18, function()
        home()
        if not allowed then
            busy = false
            return printToColor("The host handles setup. You can also confirm your faction's step.", color)
        end
        perform(play, flip == oldFlip)
    end)
end

function Opening.drop(object, play, color)
    if not isCoin(object) or busy then return end
    local position = object.getPosition()
    home()
    local player = Player[color]
    if not stepOf(play.opening) and weather(play) and player and (player.host or player.seated)
        and Decks.weatherDrop(play, position) then show(play) end
end

return Opening
