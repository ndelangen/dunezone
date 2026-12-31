local Opening = {}
local x, z = setupAxis, setupAxis
local traitor, treachery = "dz:traitors", "dz:supply:treachery"
local gold = Pieces.tint("#EABA71")
local medal, busy = nil, false
local edition = "dz:setup:medallion" .. sceneryVersion
local traitorHelp = "Click Deal to give cards to everyone or a crest for one faction. Type a number over the gold phase icon to change the count. Keep chosen cards in hand or behind your shield."
local treacheryHelp = "Click Deal starting hands for everyone or a crest for one faction."
local stormLabel = "Place the storm"
local stormHelp = "The two players closest to the storm each choose a number from 0 to 20 in private. The storm moves by their total."

-- A card keeps its role after TTS merges two decks or changes the last card's GUID.
-- Never give the card a tooltip that tells another player what is in a hand.
function Opening.prepare(kits, plan, issues)
    local s = {players = {}, steps = {}, cardsFirst = true, index = 1, count = traitorsPerPlayer, traitors = 0, treachery = 0}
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
                    local _, back = Pieces.cardFaces(card, sheet)
                    if firstBack and firstBack ~= back then s.manualTraitors = true end
                    firstBack = back
                    s.traitors = s.traitors + 1
                else
                    s.treachery = s.treachery + 1
                end
            end
        end
    end
    OpeningCards.prepare(s, plan)
    if s.manualTraitors then
        issues[#issues + 1] = "The traitor cards have different backs. Deal them by hand."
    elseif s.traitors ~= leaders then
        issues[#issues + 1] = "The traitor deck is incomplete. Deal by hand."
        s.manualTraitors = true
    end
    OpeningCards.centralize(s, plan)
    local function step(kind, title, symbol, text, ready)
        for _, entry in ipairs(extras[kind] or {}) do s.steps[#s.steps + 1] = entry end
        s.steps[#s.steps + 1] = {
            kind = kind, title = title, symbol = "/vector/icon/" .. symbol .. ".svg", text = text, ready = ready
        }
    end
    if s.traitors > 0 and not s.manualTraitors then
        step("traitors", "Deal traitors", "traitor", traitorHelp)
    elseif s.manualTraitors then
        step("traitors", "Choose traitors", "traitor", "Choose traitors by hand.")
    elseif #extras.traitors > 0 then
        for _, entry in ipairs(extras.traitors) do s.steps[#s.steps + 1] = entry end
        -- Phase.order sorts declarations up to the next standard step. Without
        -- traitor cards, preserve that boundary until both groups are ordered.
        s.steps[#s.steps + 1] = {kind = "emptyTraitors"}
    end
    if (wanted > 0 and s.treachery > 0) or s.fate then
        step("treachery", "Deal treachery", "treachery", treacheryHelp)
    end
    step("forces", "Place troops", "shipment_disc", "Turn your crest to find your reserves and any territories named in your starting instructions. Type a number on a reserve stack to draw troops.", true)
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

local skipHint = "Rotate the gold phase icon to skip this step."

local function tooltip(play, step)
    if step.kind == "storm" then return stormHelp end
    if step.kind == "traitors" or step.kind == "treachery" then
        local hint = step.text .. "\nFlip (F) or rotate right (E) on the gold phase icon to continue."
        if step.kind == "traitors" then
            hint = hint .. "\nTo return a traitor, flip it in your hand (F) or drag it to the centre."
            if OpeningCards.canReset(play.opening) then hint = hint .. " Click Redo traitors for a fresh deck." end
        end
        return hint
    end
    if step.kind == "prediction" then
        return step.text .. "\nFlip after the prediction is sealed. " .. skipHint
    end
    local hint = step.text
    if needsReady(step) and play.turns and #play.turns.done < #play.order then
        hint = hint .. "\nFlip your crest above the phase track when ready."
    end
    return hint .. "\nFlip to continue. Turn to skip this step."
end

function Opening.ready(play)
    local step = stepOf(play.opening)
    if not step or not needsReady(step) then return end
    Phase.setupTitle(play)
    OpeningRail.guide(play, step)
    local piece = medal
    if piece and not piece.isDestroyed() then piece.setDescription(tooltip(play, step)) end
end

local finish, cards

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
            if stepOf(play.opening) ~= step then return end
            if medal == piece and piece.isDestroyed() then medal = nil end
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
    if step and step.kind == "prediction" then
        piece.addContextMenuItem("Show prediction", function(color)
            if medal == piece and stepOf(play.opening) == step and Tabletop.participating(color) then
                Prediction.phase(play, true)
            end
        end)
    elseif step and step.kind == "traitors" and OpeningCards.canReset(play.opening) then
        piece.addContextMenuItem("Reset traitor deck", function(color)
            if medal ~= piece or piece.isDestroyed() or stepOf(play.opening) ~= step
                or play.phaseStep ~= phase or play.queue or busy or Decks.dealing() then return end
            cards(play, "reset", nil, color)
        end)
    end
end

local function show(play)
    Prediction.phase(play)
    local s = play.opening
    local step = stepOf(s)
    if step and step.kind == "traitors" then
        Extras.reveal(play)
        OpeningCards.stage(play)
    elseif step and step.kind == "treachery" and s.fate then
        Extras.reveal(play, true)
    end
    if step then Order.setup(play, needsReady(step) and step or nil, s.index) end
    OpeningRail.show(play, step)
    if not step then
        local phase = weather(play)
        if phase and medal then
            local title, hint, description = Decks.weather(play)
            present(play, medal, phase.symbol, title, description or hint,
                hint:match("^Flip[^\n]*"), hint:match("\n(Turn[^\n]+)"))
        elseif medal then
            if not medal.isDestroyed() then medal.destruct() end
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
    local deal = step.kind == "traitors" or step.kind == "treachery"
    present(play, medal, step.symbol, prefix .. "   /   " .. title, tooltip(play, step),
        "Flip to continue", deal and "Turn to continue" or "Skip this step")
end

-- Older saves split the deal and returns. Fold them together, keeping the
-- active instruction and any votes. Never replay a deal after placement.
local function upgrade(play, s)
    local current, previous, first, deal = stepOf(s), s.index
    local steps = {}
    local traitors
    for _, step in ipairs(s.steps) do
        if step.kind == "traitors" then
            traitors, step.ready = step, nil
            if not s.manualTraitors then step.text = traitorHelp end
        elseif step.kind == "treachery" then
            step.text = treacheryHelp
            deal = #steps + 1
        elseif not first and (step.before == "forces" or step.kind == "forces") then
            first = #steps + 1
        end
        if step.kind ~= "returns" then steps[#steps + 1] = step end
    end
    if current and current.kind == "returns" then
        current = traitors
        s.dealt = {traitors={}, treachery={}}
        for _, row in ipairs(s.players or {}) do s.dealt.traitors[tostring(row.seat)] = s.count end
    end
    if first and deal and first < deal and current then
        for i = 1, first - 1 do
            if steps[i] == current then table.insert(steps, first, table.remove(steps, deal)) break end
        end
    end
    s.index = #steps + 1
    for i, step in ipairs(steps) do if current == step then s.index = i break end end
    if play.turns and play.turns.step == "setup:" .. previous then play.turns.step = "setup:" .. s.index end
    s.steps, s.cardsFirst = steps, true
end

-- Resolve the roster order before Phase.start draws the setup track.
function Opening.order(play)
    local s = play.opening
    if not s or not s.steps then return end
    if not s.cardsFirst then upgrade(play, s) end
    -- The public crest belongs to the declaring seat, never the secret choice.
    -- Resolve it on reload too, even if the steps are already in storm order.
    local emblems = {}
    for _, mark in ipairs(play.inlays or {}) do emblems[mark.seat] = mark.emblemObj end
    -- Older saves kept the random roll and skip instructions in the step.
    for _, step in ipairs(s.steps) do
        if step.kind == "prediction" then step.symbol = emblems[step.seat] or step.symbol end
        if step.kind == "storm" then step.title, step.text = stormLabel, stormHelp end
        if step.kind == "traitors" and not s.manualTraitors then step.text = traitorHelp end
        if step.kind == "treachery" then
            step.text = s.treachery == 0 and "" or treacheryHelp
            if s.fate then step.text = "Deal one Fate card per faction. " .. step.text end
        end
    end
    if not s.ordered then
        Phase.order(s.steps, play.storm, play.count)
        for i, step in ipairs(s.steps) do
            if step.kind == "emptyTraitors" then table.remove(s.steps, i) break end
        end
        s.ordered = true
    end
end

local function mountMedal(play)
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
    OpeningRail.restore()
    if not wanted then return OpeningRail.show(play, nil) end
    if stepOf(s) then OpeningCards.start(play) end
    mountMedal(play)
end

-- Keep the existing hands, votes and storm prompts. A normal phase exit
-- clears the reference before this callback runs.
function Opening.destroy(object, play)
    if medal ~= object then return end
    local function repair()
        if medal ~= object or not object.isDestroyed() then return end
        if busy or play.queue then return Wait.frames(repair, 2) end
        medal = nil
        if stepOf(play.opening) or weather(play) then mountMedal(play) end
    end
    Wait.frames(repair, 1)
end

finish = function(play, problem)
    local step = stepOf(play.opening)
    if not step then busy = false return end
    if problem then
        busy = false
        printToAll(problem .. " " .. skipHint, gold)
        return show(play)
    end
    local completed = false
    local function advance(issue)
        if completed or stepOf(play.opening) ~= step then return end
        completed, busy = true, false
        if issue then
            SetupProgress.clear()
            printToAll(issue .. " Flip or turn the setup medallion to retry.", gold)
            return show(play)
        end
        Terrain.clearGuides(play)
        play.opening.index = play.opening.index + 1
        -- A save during station placement resumes without the load callback.
        if not stepOf(play.opening) then Phase.prepareFirstTurn(play) end
        busy = true
        Opening.loadStep(play, function()
            SetupProgress.stage("Arranging the table")
            Layout.stations(play)
            if not Decks.placed() and Decks.stage(play) == "all" then OpeningRail.show(play, nil) end
            Layout.advance(play, function()
                busy = false
                SetupProgress.clear()
                Snaps.refresh(play)
                if not stepOf(play.opening) then return Phase.beginPlay(play) end
                show(play)
            end)
        end)
    end
    if step.kind == "traitors" or (step.kind == "treachery" and play.opening.fate) then
        busy = true
        SetupProgress.stage("Gathering cards")
        local ok, err = pcall(OpeningCards.pack, play, advance)
        if not ok then
            log(tostring(err))
            advance("Could not store the cards. Check the cards and the deck case.")
        end
        return
    end
    advance()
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

cards = function(play, action, seat, color)
    local step = stepOf(play.opening)
    busy = true
    SetupProgress.stage(action == "reset" and "Replacing decks" or "Dealing cards")
    local function done(problem)
        if stepOf(play.opening) ~= step then return end
        busy = false
        SetupProgress.clear()
        if problem then Tabletop.notify(problem, color, gold) end
        OpeningRail.show(play, step)
    end
    local ok, err = pcall(OpeningCards.act, play, action, seat, done)
    if not ok then
        log(tostring(err))
        done("Check the cards on the table and in your hands before continuing.")
    end
end

local function perform(play, skip)
    local s = play.opening
    local step = stepOf(s)
    if step.kind == "storm" then return end
    if step.kind == "treachery" and Decks.dealing() then
        -- A quick second turn can arrive while the draw pile is still flying in.
        return after(play, 2, function() perform(play, skip) end)
    end
    if not skip then
        if not Prediction.ready(play) then return finish(play, "The predicting faction still needs to lock its choice.") end
        if needsReady(step) and not Order.ready(play) then
            return finish(play, "Flip the remaining crests first.")
        end
    end
    finish(play)
end

function Opening.press(play, object, color)
    local step = stepOf(play.opening)
    if not step or play.queue or busy or Decks.dealing() then return end
    if step.kind ~= "traitors" and step.kind ~= "treachery" then return end
    local key, seat = OpeningRail.action(object)
    if not key then return end
    if seat then key = step.kind == "traitors" and "deal" or "treachery" end
    if key == "reset" or
        (step.kind == "treachery" and (key == "treachery" or (key == "fate" and play.opening.fate and not seat))) or
        (step.kind == "traitors" and (key == "deal" or (key == "skills" and not seat))) then
        if not seat then Flat.flash(object) end
        cards(play, key, seat, color)
    end
end

function Opening.canAdvance(play, color)
    local step = stepOf(play.opening)
    if play.queue or busy or Decks.dealing() then
        if color then printToColor("Wait for the table to finish this action.", color) end
        return false
    end
    if not step then return true end
    if not color then return false end
    if step.kind == "storm" then
        printToColor("Wait for both storm choices. Right-click the medallion to show the prompts again.", color)
        return false
    end
    if step.kind == "traitors" or step.kind == "treachery" then
        printToColor("Flip (F) or rotate right (E) on the gold phase icon to continue.", color)
    else
        printToColor("Finish setup first. " .. skipHint, color)
    end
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
    if not busy and Tabletop.participating(color) and step and step.kind == "traitors" and not s.manualTraitors and number > 0 then
        s.count = number
        show(play)
    end
    return true
end

function Opening.rotate(object, flip, oldFlip, play, color, spin, oldSpin)
    if not isMedal(object) or busy then return end
    if flip == oldFlip and (not spin or not oldSpin or (spin - oldSpin) % 360 == 0) then return end
    local step = stepOf(play.opening)
    if step and step.kind == "forces" and Layout.revealing(play) then
        Wait.frames(function() home(play, object) end, 16)
        return printToColor("Wait for the map to settle.", color)
    end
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
            if Tabletop.participating(color) then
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
    after(play, 18, function()
        home(play, object)
        if not Tabletop.participating(color) then
            busy = false
            return
        end
        perform(play, flip == oldFlip)
    end)
end

function Opening.drop(object, play, color)
    if not isMedal(object) or busy then return end
    local position = object.getPosition()
    home(play, object)
    if not stepOf(play.opening) and weather(play) and Tabletop.participating(color)
        and Decks.weatherDrop(play, position) then show(play) end
end

return Opening
