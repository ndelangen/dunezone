local Phase = {}
local pieces, spinning, override = {}
local radius, height = 18.82, 0.551
local gold, ink = Pieces.tint("#EABA71"), Pieces.tint("#0B0B09")
local ivory = Pieces.tint("#FFFCC7")
local clear = {r = 0, g = 0, b = 0, a = 0}

-- The reliefs in Dreamrules are 1.36 inches across on a 1.5 inch disc.
-- The disc variants in the media library include their own black rim.
local medallions = {
    ["/vector/icon/storrm_standalone.svg"] = "/vector/icon/storm_disc.svg",
    ["/vector/icon/spice-blow_standalone.svg"] = "/vector/icon/spice-blow_disc.svg",
    ["/vector/icon/bidding_standalone.svg"] = "/vector/icon/bidding_disc.svg",
    ["/vector/icon/combat.svg"] = "/vector/icon/combat_disc.svg",
    ["/vector/icon/collection_standalone.svg"] = "/vector/icon/collection_disc.svg"
}

local function face(coin, phase)
    local symbol = medallions[phase.symbol] or phase.symbol
    local rimmed = symbol:match("_disc%.svg$")
    local lines = {}
    if not rimmed then
        local ring = {}
        for i = 0, 64 do
            local a = i * math.pi / 32
            ring[#ring + 1] = {0.4 * math.cos(a), 0.15, 0.4 * math.sin(a)}
        end
        lines[1] = {points = ring, color = ink, thickness = 0.03}
    end
    coin.setVectorLines(lines)
    local width = rimmed and 1.36 or (phase.before and 0.89 or 1.04)
    Pieces.relief(coin, symbol, width, 0.051, ink)
end

-- The native backgammon piece measures 0.915 by 0.2305 by 0.919 inches.
local function size(coin)
    coin.setScale({1.5 / 0.915, 0.102 / 0.2305, 1.5 / 0.919})
end

function Phase.style(coin, entry)
    size(coin)
    coin.setColorTint(gold)
    face(coin, entry)
end

local function position(i, count, lift)
    -- Keep the first coin clear of the bank even on an eleven-phase arc.
    local step = math.min(6.05, 53.2 / math.max(1, count - 1))
    local angle = math.rad((i - (count + 1) / 2) * step)
    return {math.sin(angle) * radius, height + (lift or 0), math.cos(angle) * radius}
end

-- Only one track occupies the arc at a time. Page long homebrew lists
-- rather than shrinking their pieces.
local function setup(play)
    local s = play.opening
    if s and s.steps[s.index] then return s end
end

local function view(play)
    local s = setup(play)
    local index = s and (s.index - 1) or (play.phaseStep or 0) % #play.phases
    local first = index - index % 11
    local total = s and #s.steps or #play.phases
    return first, math.min(11, total - first), index - first + 1
end

function Phase.currentSpot(play)
    local _, count, current = view(play)
    return position(current, count), pieces[tostring(current)]
end

function Phase.setupSpot(play)
    if setup(play) then return (Phase.currentSpot(play)) end
end

local function rail(count)
    if count == 1 then return {} end
    local arc = {}
    for i = 0, 48 do arc[#arc + 1] = position(1 + i * (count - 1) / 48, count, 0.49) end
    return {{points = arc, color = ivory, thickness = 0.09}}
end

local hints = {
    storm = "Flip the weather coin to reveal a card. You can also drag the storm or type a distance on its marker.",
    ["spice-blow"] = "Flip the weather coin to reveal a card. Turn to switch discard piles.",
    ["choam-charity"] = "Flip your crest for one spice from the bank, or type the amount on your crest.",
    bidding = "Bid or pass on the centre dial. Flip your crest to sit out. Find hand counts and History below the current card, beside the reserve slot.",
    revival = "Click the gold figure for your free troops. To help another faction, type a count on its stack in the Tanks. Hover over the figure to check progress.\nRight-click a waiting crest to pass or mark a revival. Right-click the figure to undo either choice.",
    ["shipment-and-movement"] = "Gold arrows mark the first face-up crest in storm order. Flip it when done. It flips after three minutes. Flip it back for more time. The last flip resets the crests and advances the phase.",
    battle = "Flip your rim crest when you finish all your battles. The phase advances when everyone is done and the last battle closes.\nDrop the marker on a territory. Flip a side to claim it, then flip that side when ready. Both plans reveal together. After traitor calls, drop your faction token on your wheel to pay the bank or settle by hand.",
    ["spice-collection"] = "Drop your crest on a spice pile to collect it.",
    ["mentat-pause"] = "Drop the winners' turn crests on the wreath and flip it to declare victory. To keep playing, flip each faction's crest when ready."
}

function Phase.setupLabel(s, step)
    if step.kind == "traitors" and not s.manualTraitors then
        return s.count == 1 and "Deal 1 traitor" or "Deal " .. s.count .. " traitors"
    end
    return (step.title:gsub("[%[%]<>]", ""):gsub("%s+", " "))
end

local function short(name)
    if #name <= 32 then return name end
    return name:sub(1, 31):gsub("[\194-\244][\128-\191]*$", "") .. "…"
end

local function setupHeading(play, s)
    if play.queue then return "Setting out pieces" end
    local label = short(Phase.setupLabel(s, s.steps[s.index]))
    if play.turns then return label .. "  /  " .. #play.turns.done .. " of " .. #play.order .. " ready" end
    return "Setup  /  " .. label
end

function Phase.setupTitle(play)
    local s = setup(play)
    if not s or not pieces.title or pieces.title.isDestroyed() then return end
    pieces.title.TextTool.setValue(setupHeading(play, s))
    return true
end

function Phase.revivalTitle(play, remaining)
    if not pieces.title or pieces.title.isDestroyed() or play.result then return end
    local turn = 1 + math.floor(play.phaseStep / #play.phases)
    local phase = play.phases[1 + play.phaseStep % #play.phases]
    local label = phase.label:gsub("[%[%]<>]", ""):gsub("%s+", " ")
    local title = play.suddenDeath and "Sudden death" or ("Turn " .. turn)
    local status = remaining == 0 and "all ready" or (remaining .. " not ready")
    pieces.title.TextTool.setValue(title .. " / " .. label .. " (" .. status .. ")")
end

local lastTurn = 10
local suddenStart = lastTurn * 3

local function controls(coin, play, turn, help)
    local step = play.phaseStep
    local index = step % #play.phases
    local forward, back = "Next phase", "Previous phase"
    local keys = "Hover here and press E to advance or Q to go back."
    if play.suddenDeath then
        if step == suddenStart then
            back = "Back to turn " .. lastTurn
            keys = "Press E to advance or Q to return to turn " .. lastTurn .. "."
        end
    elseif index == #play.phases - 1 then
        if turn == lastTurn then
            forward = "Start sudden death"
            keys = "Press E to start sudden death or Q to go back."
        else
            forward = "Start turn " .. (turn + 1)
            keys = "Press E to start turn " .. (turn + 1) .. " or Q to go back."
        end
    elseif index == 0 and turn > 1 then
        back = "Back to turn " .. (turn - 1)
        keys = "Press E to advance or Q to return to turn " .. (turn - 1) .. "."
    end
    local function option(name, delta)
        coin.addContextMenuItem(name, function(color)
            if play.phaseStep == step then Phase.request(play, coin, color, delta) end
        end)
    end
    option(forward, 1)
    option(back, -1)
    local phase = play.phases[index + 1]
    if not phase.before and phase.id == "shipment-and-movement" then MoveClock.controls(play, coin, Phase.refresh) end
    coin.setDescription(keys .. (help ~= "" and "\n" .. help or ""))
end

function Phase.refresh(play)
    if not pieces.title or pieces.title.isDestroyed() then return end
    local first, count, current = view(play)
    local turn = 1 + math.floor(play.phaseStep / #play.phases)
    local prefix = play.suddenDeath and "Sudden death  /  " or ("Turn " .. turn .. "  /  ")
    local s = setup(play)
    if s then
        if first ~= pieces.first or count ~= pieces.count or pieces.steps ~= s.ordered then return Phase.start(play) end
        Phase.setupTitle(play)
        for i = 1, count do
            local coin = pieces[tostring(i)]
            local step = s.steps[first + i]
            coin.setLock(true)
            coin.clearContextMenu()
            coin.highlightOff()
            coin.setName(Phase.setupLabel(s, step))
            coin.setDescription(step.text or "")
            coin.setColorTint(ivory)
            -- The setup control fills the current slot. Keep its disc
            -- out of sight until the tile moves on to the next step.
            if i == current then
                Tabletop.onlyFor(coin)
                coin.setPosition(position(i, count, -4))
                coin.interactable = false
            else
                coin.setPosition(position(i, count))
                coin.setInvisibleTo({})
                coin.interactable = true
            end
        end
        return
    end
    for i = 1, count do
        local coin = pieces[tostring(i)]
        local phase = play.phases[first + i]
        local name = phase.label:gsub("[%[%]<>]", ""):gsub("%s+", " ")
        local help = phase.before and (phase.instructions or "") or hints[phase.id] or ""
        if play.suddenDeath then help = help .. "\nTo declare victory, drop the winners' rim crests on the wreath and flip it." end
        local active = i == current
        coin.clearContextMenu()
        coin.highlightOff()
        coin.setLock(not active or play.result ~= nil or play.queue ~= nil)
        coin.setColorTint(active and gold or ivory)
        if active then
            if play.result then
                if play.result.kind == "alliance" then name = "Alliance victory"
                elseif play.result.kind == "faction" then name = "Victory"
                else name = "No winner" end
                coin.setDescription("Flip the wreath to resume play.")
            else
                controls(coin, play, turn, help)
            end
            coin.setName(prefix .. name)
            if not play.result and play.turns and play.turns.revival and play.turns.step == play.phaseStep then
                Phase.revivalTitle(play, #Order.revivalPending(play))
            else
                pieces.title.TextTool.setValue(prefix .. short(name))
            end
        else
            coin.setName(name)
            coin.setDescription(help)
        end
    end
end

-- Only declarations ahead of the same standard phase compete for priority.
-- A faction directly under the storm goes last. Equal ranks retain author order.
function Phase.order(phases, storm, seatsCount)
    local ring = Storm.ring()
    local function distance(entry)
        return Storm.distance(entry.seat, storm, seatsCount, ring)
    end
    local extras = {}
    local function precedes(a, b)
        if a.priority ~= b.priority then return a.priority < b.priority end
        local first, second = distance(a), distance(b)
        if first ~= second then return first < second end
        return a.order < b.order
    end
    for i, phase in ipairs(phases) do
        if phase.before then
            extras[#extras+1] = phase
        elseif #extras > 0 then
            table.sort(extras, precedes)
            for j, entry in ipairs(extras) do phases[i - #extras + j - 1] = entry end
            extras = {}
        end
    end
end

local function home(coin, target)
    coin.setRotation({0, 0, 0})
    coin.setPosition(target)
    coin.setLock(true)
end

function Phase.start(play)
    if not play.map or not getObjectFromGUID(play.map) or not play.phases or #play.phases == 0 then return end
    play.phaseStep = play.phaseStep or 0
    local first, count, current = view(play)
    Payments.bankSpot(play, position(0, count))
    local s = setup(play)
    pieces, spinning, override = {first = first, count = count, steps = s and s.ordered}, nil, nil
    for _, object in ipairs(getObjects()) do
        local key = (object.getGMNotes() or ""):match("^dz:phase:(.+)$")
        if key then
            if key == "title" or key == "rail" or (tonumber(key) and tonumber(key) <= count) then
                pieces[key] = object
            else
                object.destruct()
            end
        end
    end
    local function part(key, kind, color, p, text)
        local coin = tonumber(key)
        local object = pieces[key]
        if not object then
            object = spawnObjectData({data = {
                Name = kind, GMNotes = "dz:phase:" .. key, ColorDiffuse = color, Text = text,
                Locked = true, Sticky = false, Snap = false, Grid = false, DragSelectable = false,
                Hands = false, HideWhenFaceDown = false,
                Transform = {posX = p[1], posY = p[2], posZ = p[3], rotX = text and 90 or 0, rotY = 0,
                    rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
            }})
            pieces[key] = object
        end
        object.interactable = coin ~= nil
        return object
    end
    local line = part("rail", "BlockSquare", clear, {0, -0.5, 0})
    line.setColorTint(clear)
    line.setVectorLines(rail(count))
    local title = s and setupHeading(play, s) or ""
    local heading = {0, 0.56, Tabletop.phaseHeadingZ}
    -- Older tables moved the heading whenever the turn crests appeared.
    if pieces.title then pieces.title.setPosition(heading) end
    part("title", "3DText", gold, heading, {Text = title, fontSize = 32, colorstate = gold})
    for i = 1, count do
        local hidden = s and i == current
        local target = position(i, count, hidden and -4 or 0)
        local coin = part(tostring(i), "backgammon_piece_white", hidden and clear or ivory, target)
        if hidden then Tabletop.onlyFor(coin) end
        size(coin)
        home(coin, target)
        if not hidden then coin.setInvisibleTo({}) end
        local entry = s and s.steps[first + i] or play.phases[first + i]
        if entry.symbol then face(coin, entry) end
    end
    Phase.refresh(play)
end

local function indexOf(object)
    local key = (object.getGMNotes() or ""):match("^dz:phase:(%d+)$")
    if key and pieces[key] and pieces[key].getGUID() == object.getGUID() then return tonumber(key) end
end

-- The same eleven physical coins can represent several groups of phases.
function Phase.at(play, coin)
    if not play.phases or #play.phases == 0 then return end
    local first, count, current = view(play)
    local index = current
    if coin then index = indexOf(coin) end
    if not index then return end
    local s = setup(play)
    if index <= count then return (s and s.steps or play.phases)[first + index] end
end

-- Only faction declarations change places. Remember their original IDs,
-- since both the storm and the seats can move during a turn.
local function changeTurn(play, turn, nextTurn)
    local slots, entries, sequence = {}, {}, {}
    for i, phase in ipairs(play.phases) do
        if phase.before and phase.order then
            slots[#slots + 1] = i
            entries[phase.order] = phase
            sequence[#sequence + 1] = phase.order
        end
    end
    if #slots < 2 then return end
    local history = play.phaseHistory or {}
    history[tostring(turn)] = sequence
    play.phaseHistory = history
    local saved = history[tostring(nextTurn)]
    if not saved then
        if nextTurn > turn then Phase.order(play.phases, play.storm, play.count) end
        return
    end
    for i, slot in ipairs(slots) do play.phases[slot] = entries[saved[i]] end
end

-- The opening already placed the first storm. A faction may still have
-- instructions immediately before it, so skip only the standard entry.
local function skipStorm(play, index, delta)
    local phase = play.phases[index + 1]
    if play.opening and phase and phase.id == "storm" and not phase.before then return index + delta end
    return index
end

function Phase.prepareFirstTurn(play)
    if not play.phases or #play.phases == 0 then return end
    Phase.order(play.phases, play.storm, play.count)
    play.phaseStep = skipStorm(play, 0, 1)
end

function Phase.resume(play)
    if play.phases and play.opening and not setup(play) then
        play.phaseStep = skipStorm(play, play.phaseStep or 0, 1)
    end
end

local function suddenPhases(play)
    local byId = {}
    for _, phase in ipairs(play.phases) do
        if not phase.before then byId[phase.id] = phase end
    end
    local revival = byId.revival
    if not revival or not byId["shipment-and-movement"] or not byId.battle then return end
    local symbol = "/vector/troop/fremen.svg"
    for _, row in ipairs(play.order or {}) do
        if row.fremenTroop then symbol = row.fremenTroop break end
    end
    return {
        {id = "revival", label = "Fremen revival", symbol = symbol},
        byId["shipment-and-movement"], byId.battle
    }
end

local function selectPhase(play, target)
    local first = (view(play))
    local turn = math.floor(play.phaseStep / #play.phases)
    local nextTurn = math.floor(target / #play.phases)
    if play.suddenDeath then
        if target < suddenStart then
            play.phases, play.regularPhases, play.suddenDeath = play.regularPhases, nil, nil
            play.phaseStep = lastTurn * #play.phases - 1
            return Phase.start(play)
        end
        play.phaseStep = target
        return Phase.refresh(play)
    end
    if nextTurn == lastTurn then
        local phases = suddenPhases(play)
        if phases then
            play.suddenDeath, play.regularPhases, play.phases = true, play.phases, phases
            -- Keep each revival ledger distinct without numbering overtime.
            play.phaseStep = suddenStart
            return Phase.start(play)
        end
    end
    play.phaseStep = target
    if turn ~= nextTurn then changeTurn(play, turn, nextTurn) end
    if turn ~= nextTurn or first ~= view(play) then Phase.start(play) else Phase.refresh(play) end
end

local function remind(pending, color)
    local names = {}
    for i, row in ipairs(pending) do
        local name = (row.name:gsub("[%[%]<>%c]", ""))
        names[i] = name ~= "" and name or seats[row.seat]
        Tabletop.notify("Your revival is still open. Take it now or right-click your crest above the phases to pass.", seats[row.seat])
    end
    Tabletop.notify("Revival is still open for " .. table.concat(names, ", ") ..
        ". Repeat the same move to advance anyway.", color)
end

local function proceed(play, color, target, canAdvance)
    if play.battle then
        Tabletop.notify("Finish the battle first.", color)
        return false
    end
    if play.result then
        Tabletop.notify("Flip the wreath to resume play first.", color)
        return false
    end
    if target < 0 then
        Tabletop.notify("This is the first phase of turn 1.", color)
        return false
    end
    if not canAdvance(play, color) then return false end
    local pending = play.turns and play.turns.revival and Order.revivalPending(play)
    if (pending and #pending == 0) or (not pending and Order.ready(play)) then
        override = nil
        return true
    end
    -- Anyone can request a skip. The same player must confirm the same destination.
    local player = Seating.occupant(color)
    if override and override.from == play.phaseStep and override.to == target and override.color == color
        and override.player == player then
        override = nil
        return true
    end
    local request = {from = play.phaseStep, to = target, color = color, player = player}
    override = request
    Wait.frames(function() if override == request then override = nil end end, 240)
    if pending then remind(pending, color)
    else Tabletop.notify("Some crests are still pending. Repeat now to advance anyway.", color) end
    return false
end

function Phase.isCoin(object)
    return indexOf(object) ~= nil
end

-- A page change retires spare coins on purpose. Rebuild only the page
-- that lost a piece, once TTS has removed it from the table.
function Phase.destroy(object, play)
    local key = (object.getGMNotes() or ""):match("^dz:phase:(.+)$")
    if not key or pieces[key] ~= object then return end
    local page = pieces
    Wait.frames(function()
        if pieces == page and object.isDestroyed() then Phase.start(play) end
    end, 1)
end

function Phase.drop(object, play)
    local source = indexOf(object)
    if not source or spinning == object then return end
    local _, count, current = view(play)
    local hidden = setup(play) and source == current
    home(object, position(source, count, hidden and -4 or 0))
    Phase.refresh(play)
end

-- TTS sends the same turn request for a hovered and a held piece. Consume
-- the intent before the default physics turn so the relief always faces up.
function Phase.turn(object, play, color, spin, flip, oldSpin, oldFlip)
    if not indexOf(object) then return false end
    local yaw = (spin - oldSpin) % 360
    if flip == oldFlip and yaw ~= 0 then
        Phase.request(play, object, color, yaw > 180 and -1 or 1)
    end
    return true
end

-- The turn tracker can finish without a player action, including on load.
-- Recheck the current phase while a battle, auction or deal is still open.
function Phase.finishTurns(play, delta, canAdvance)
    local turns = play.turns
    if turns.step ~= play.phaseStep or #turns.done ~= #play.order or spinning or play.queue
        or play.battle or play.result or (play.auction and play.auction.standalone) then return end
    if not canAdvance(play) or not Order.finishTurns(play, delta) then return end
    override = nil
    selectPhase(play, skipStorm(play, play.phaseStep + 1, 1))
    return true
end

function Phase.step(play, object, color, delta, canAdvance)
    if spinning or play.queue or object.isDestroyed() or object.getLock() then return end
    local _, _, current = view(play)
    if indexOf(object) ~= current or not Tabletop.participating(color) then return end
    local target = skipStorm(play, play.phaseStep + delta, delta)
    local accepted = proceed(play, color, target, canAdvance)
    local page = pieces
    if accepted then selectPhase(play, target) end
    -- A page change replaces the faces. Never turn a replacement piece.
    if page == pieces then
        spinning = object
        object.setLock(true)
        local function turn(frame)
            if page ~= pieces then return end
            if frame < 14 and not object.isDestroyed() then
                local angle = (accepted and 18 or 7) * delta * math.sin(math.pi * frame / 14)
                object.setRotation({0, angle, 0})
                Wait.frames(function() turn(frame + 1) end, 1)
            else
                spinning = nil
                if not object.isDestroyed() then
                    object.setRotation({0, 0, 0})
                    if not accepted and not play.result then object.setLock(false) end
                end
            end
        end
        turn(1)
    end
    return accepted
end

return Phase
