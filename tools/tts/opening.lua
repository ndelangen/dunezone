local Opening = {}
local x, z = setupAxis, setupAxis
local traitor, treachery = "dz:traitors", "dz:supply:treachery"
local gold = Pieces.tint("#EABA71")
local medal, busy = nil, false
local edition = "dz:setup:medallion" .. mediaVersion
local stormLabel = "Place the storm"
local stormHelp = "The two players closest to the storm each choose a number from 0 to 20 in private. The storm moves by their total."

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
        step("traitors", "Deal traitors", "traitor", "Flip to shuffle and deal. Type a number over the medallion to change the count.")
        step("returns", "Gather returns", "hand-receiving", "Keep your chosen cards in hand. Put the rest face down outside your shield.", true)
    elseif s.manualTraitors then
        step("traitors", "Choose traitors", "traitor", "Choose traitors by hand.", true)
    elseif #extras.traitors > 0 then
        for _, entry in ipairs(extras.traitors) do s.steps[#s.steps + 1] = entry end
        -- Phase.order sorts declarations up to the next standard step. Without
        -- traitor cards, preserve that boundary until both groups are ordered.
        s.steps[#s.steps + 1] = {kind = "emptyTraitors"}
    end
    step("forces", "Place troops", "shipment_disc", "Turn your crest to find your reserves and any territories named in your starting instructions. Type a number on a reserve stack to draw troops.", true)
    if wanted > 0 and s.treachery > 0 then
        step("treachery", "Deal treachery", "treachery", "Deal each faction its starting treachery cards.")
    end
    step("storm", stormLabel, "storrm_standalone", stormHelp)
    return s
end

local function stepOf(s)
    return s and s.steps and s.steps[s.index]
end

local function needsReady(step)
    return step.ready and step.kind ~= "prediction"
end

local function pose(play)
    if stepOf(play.opening) then
        local spot = Phase.setupSpot(play)
        if spot and spot[1] and spot[2] and spot[3] then return spot, 0 end
    end
    return {-x, 0.58, z}, -45
end

local function home(play, piece)
    if not piece or piece.isDestroyed() then return end
    local position, yaw = pose(play)
    piece.setRotation({0, yaw, 0})
    piece.setPosition(position)
    piece.setVelocity({0, 0, 0})
    piece.setAngularVelocity({0, 0, 0})
end

local function weather(play)
    if not play.phases or #play.phases == 0 then return end
    local phase = play.phases[(play.phaseStep or 0) % #play.phases + 1]
    if not phase.before and (phase.id == "storm" or phase.id == "spice-blow") then return phase end
end

local function tooltip(play, step)
    if step.kind == "storm" then return stormHelp end
    local who = step.seat and seats[step.seat] or "Host"
    local hint = step.text
    if needsReady(step) and play.turns and #play.turns.done < #play.order then
        hint = hint .. "\nFlip your crest above the phase track when ready."
    end
    return hint .. "\n" .. who .. " flips to continue. The host can turn the medallion to skip."
end

function Opening.ready(play)
    local step = stepOf(play.opening)
    if not step or not needsReady(step) then return end
    Phase.setupTitle(play)
    local piece = medal
    if piece and not piece.isDestroyed() then piece.setDescription(tooltip(play, step)) end
end

local finish

-- The menu and the physical gestures share the same seat and readiness checks.
local function present(play, piece, symbol, title, description, flip, turn)
    if not piece or piece.isDestroyed() then return end
    home(play, piece)
    piece.setName(title)
    piece.setDescription(description)
    Phase.style(piece, stepOf(play.opening) or {symbol=symbol})
    local step, phase = stepOf(play.opening), play.phaseStep
    piece.clearContextMenu()
    if step and step.kind == "storm" then
        piece.setLock(true)
        piece.addContextMenuItem("Show storm prompts", function(color)
            if medal == piece and not piece.isDestroyed() and stepOf(play.opening) == step then
                FirstStorm.again(play, color)
            end
        end)
        FirstStorm.start(play, piece, function()
            if medal ~= piece or stepOf(play.opening) ~= step then return end
            if piece.isDestroyed() then medal = nil end
            finish(play)
        end)
        return
    end
    local function action(label, skip)
        if not label then return end
        piece.addContextMenuItem(label, function(color)
            if medal ~= piece or piece.isDestroyed() or not Player[color] or stepOf(play.opening) ~= step
                or play.phaseStep ~= phase then return end
            Opening.rotate(piece, not skip, false, play, color, skip and 15 or 0, 0)
        end)
    end
    action(flip, false)
    action(turn, true)
end

local function show(play)
    Prediction.phase(play)
    local s = play.opening
    local step = stepOf(s)
    if step then Order.setup(play, needsReady(step) and step or nil, s.index) end
    if not step then
        local phase = weather(play)
        if phase and medal then
            local title, hint, description = Decks.weather(play)
            present(play, medal, phase.symbol, title, description or hint,
                hint:match("^Flip[^\n]*"), hint:match("\n(Turn[^\n]+)"))
        elseif medal then
            medal.destruct()
            medal = nil
        end
        return
    end
    Phase.refresh(play)
    local title = Phase.setupLabel(s, step)
    local prefix = step.seat and seats[step.seat] or "Setup"
    local readyHint = needsReady(step) and " Flip your crest above the phase track when ready." or ""
    if s.shown ~= s.index then
        s.shown = s.index
        local hint = #step.text < 320 and step.text or "Hover over the setup medallion for your faction's instructions."
        printToAll(prefix .. "   /   " .. title .. "\n" .. hint .. readyHint, gold)
    end
    present(play, medal, step.symbol, prefix .. "   /   " .. title, tooltip(play, step), "Flip to continue", "Skip this step")
end

-- Resolve the roster order before Phase.start draws the setup track.
function Opening.order(play)
    local s = play.opening
    if not s or not s.steps then return end
    -- Older saves kept the random roll and skip instructions in the step.
    for _, step in ipairs(s.steps) do
        if step.kind == "storm" then step.title, step.text = stormLabel, stormHelp end
    end
    if not s.ordered then
        Phase.order(s.steps, play.storm, play.count)
        for i, step in ipairs(s.steps) do
            if step.kind == "emptyTraitors" then table.remove(s.steps, i) break end
        end
        s.ordered = true
    end
end

function Opening.start(play)
    Opening.order(play)
    local s = play.opening
    local wanted = s and (stepOf(s) or weather(play))
    medal, busy = nil, false
    for _, object in ipairs(getObjects()) do
        local key = (object.getGMNotes() or ""):match("^dz:setup:(%a+)$")
        -- A legacy coin can have the correct icon at the wrong scale.
        -- Keep only the current medallion so the relief fits its new face.
        if key == "coin" and wanted and not medal and object.memo == edition then
            medal = object
        elseif key == "coin" or key == "slot" or key == "label" or key == "title" or key == "hint" then
            object.destruct()
        end
    end
    if not wanted then return end
    if not medal then
        local position, yaw = pose(play)
        medal = spawnObjectData({data={
            Name = "backgammon_piece_white", GMNotes = "dz:setup:coin", Tooltip = true,
            Sticky = false, Snap = false, Grid = false, Hands = false, DragSelectable = false,
            HideWhenFaceDown = false,
            Transform = {posX = position[1], posY = position[2], posZ = position[3], rotX = 0, rotY = yaw,
                rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
        }})
    end
    local current = medal
    if not current then return end
    current.memo = edition
    current.interactable = true
    Wait.frames(function() if medal == current and not current.isDestroyed() then show(play) end end, 2)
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

finish = function(play, problem)
    busy = false
    if not stepOf(play.opening) then return end
    if problem then
        printToAll(problem .. " The host can turn the setup medallion to skip this step.", gold)
    else
        Terrain.clearGuides(play)
        play.opening.index = play.opening.index + 1
        Layout.reveal(play)
        if not stepOf(play.opening) then return Phase.beginPlay(play) end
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
        Motion.home(pile, {x, 1.15, z}, nil, function() after(play, 12, distribute) end)
    end)
end

local function perform(play, skip)
    local s = play.opening
    local step = stepOf(s)
    if step.kind == "storm" then return end
    if not skip then
        if not Prediction.ready(play) then return finish(play, "Seal your prediction behind the shield.") end
        if needsReady(step) and not Order.ready(play) then
            return finish(play, "Everyone needs to flip their crest first.")
        end
        if step.kind == "traitors" and not s.manualTraitors then return deal(play, traitor, false) end
        if step.kind == "returns" then return deal(play, traitor, true) end
        if step.kind == "treachery" then return deal(play, treachery, false) end
    end
    finish(play)
end

function Opening.canAdvance(play, color)
    local step = stepOf(play.opening)
    if play.queue or busy or Decks.dealing() then
        printToColor("Wait for the table to finish this action.", color)
        return false
    end
    if not step then return true end
    if step.kind == "storm" then
        printToColor("Wait for both storm choices. Right-click the medallion to show the prompts again.", color)
        return false
    end
    printToColor("Finish setup first. The host can turn the setup medallion to skip a step.", color)
    return false
end

function Opening.phase(play)
    local s = play.opening
    if not s or play.queue or stepOf(s) then return end
    if not medal and weather(play) then return Opening.start(play) end
    show(play)
end

local function isMedal(object)
    return medal and not medal.isDestroyed() and object.getGUID() == medal.getGUID()
end

function Opening.number(object, color, number, play)
    if not isMedal(object) then return end
    local s = play.opening
    local step = stepOf(s)
    if not busy and Player[color].host and step and step.kind == "traitors" and not s.manualTraitors and number > 0 then
        s.count = number
        show(play)
    end
    return true
end

function Opening.rotate(object, flip, oldFlip, play, color, spin, oldSpin)
    if not isMedal(object) or busy then return end
    if flip == oldFlip and (not spin or not oldSpin or (spin - oldSpin) % 360 == 0) then return end
    local step = stepOf(play.opening)
    if step and step.kind == "storm" then
        FirstStorm.again(play, color)
        return
    end
    if not step then
        if not weather(play) then return end
        local current = play.phaseStep
        busy = true
        Wait.frames(function()
            busy = false
            if current ~= play.phaseStep or not medal then return end
            local function refresh()
                if current == play.phaseStep and medal then show(play) end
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
        home(play, object)
        if not allowed then
            busy = false
            return printToColor("The host handles setup. You can also confirm your faction's step.", color)
        end
        perform(play, flip == oldFlip)
    end)
end

function Opening.drop(object, play, color)
    if not isMedal(object) or busy then return end
    local position = object.getPosition()
    home(play, object)
    local player = Player[color]
    if not stepOf(play.opening) and weather(play) and player and (player.host or player.seated)
        and Decks.weatherDrop(play, position) then show(play) end
end

return Opening
