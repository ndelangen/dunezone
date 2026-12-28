local Phase = {}
local pieces, spinning = {}
local radius, height = 18.82, 0.56
local gold, ink = Pieces.tint("#EABA71"), Pieces.tint("#0B0B09")
local ivory, white, highlight = Pieces.tint("#FFFCC7"), Pieces.tint("#FFFFFF"), Pieces.tint("#A9EFFF")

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

local function position(i, count, lift)
    -- Keep the first coin clear of the bank even on an eleven-phase arc.
    local step = math.min(6.05, 53.2 / math.max(1, count - 1))
    local angle = math.rad((i - (count + 1) / 2) * step)
    return {math.sin(angle) * radius, height + (lift or 0), math.cos(angle) * radius}
end

-- A long list of faction phases advances in groups so the pieces stay large enough to pick up.
local function view(play)
    local index = (play.phaseStep or 0) % #play.phases
    local first = index - index % 11
    return first, math.min(11, #play.phases - first), index - first + 1
end

local function rail(count)
    if count == 1 then return {} end
    local arc = {}
    for i = 0, 48 do arc[#arc + 1] = position(1 + i * (count - 1) / 48, count, 0.49) end
    return {{points = arc, color = ivory, thickness = 0.09}}
end

local hints = {
    storm = "Flip the storm coin to reveal a card. You can also drag the storm or type a distance on its marker.",
    ["spice-blow"] = "Flip the spice coin to reveal a card. Turn to switch discard piles.",
    ["choam-charity"] = "Flip your crest for one spice from the bank, or type the amount on your crest.",
    bidding = "Turn the bidding coin to set the lot count. The winner can flip the hammer to take the card.",
    revival = "Click the gold figure beside the Tanks for free troops, or type a count on a troop stack. Hover over the figure to check progress.\nThe row shows who can still revive. Right-click your crest to pass. Right-click the figure to undo a pass or manual mark.",
    ["shipment-and-movement"] = "Type a number on a reserve stack to draw troops. Move the stack and pay for shipping. Flip your crest on the turn track when done.",
    battle = "Drop the floating marker on a territory. Flip a side to claim it, then flip your crest when ready. Both plans reveal together. After traitor calls, drop your faction token on your wheel to pay the bank or settle by hand.",
    ["spice-collection"] = "Drop your crest on a spice pile to collect it.",
    ["mentat-pause"] = "Drop the winners' turn crests on the wreath and flip it to declare victory. To keep playing, flip your turn crest when ready."
}

-- The setup coin owns the table until the first storm. A player should
-- see which action is due even when the chat has faded.
function Phase.setupTitle(play)
    if not pieces.title or pieces.title.isDestroyed() then return end
    local s = play.opening
    local step = s and s.steps[s.index]
    if not step or step.kind == "storm" then return end
    local label = "Setup"
    if play.queue then
        label = "Setting out pieces"
    elseif play.turns then
        if not step.before then label = step.title end
        label = label .. "    /    " .. #play.turns.done .. " of " .. #play.order .. " ready"
    else
        label = label .. "    /    Step " .. s.index .. " of " .. #s.steps
    end
    pieces.title.TextTool.setValue(label)
    return true
end

function Phase.revivalTitle(play, remaining)
    if not pieces.title or pieces.title.isDestroyed() or play.result then return end
    local turn = 1 + math.floor(play.phaseStep / #play.phases)
    local phase = play.phases[1 + play.phaseStep % #play.phases]
    local label = phase.label:gsub("[%[%]<>]", ""):gsub("%s+", " ")
    pieces.title.TextTool.setValue("Turn " .. turn .. " / " .. label .. " (" .. remaining .. " not ready)")
end

function Phase.refresh(play)
    if not pieces.title or pieces.title.isDestroyed() then return end
    local first, count, current = view(play)
    local turn = 1 + math.floor(play.phaseStep / #play.phases)
    local prefix = "Turn " .. turn .. "  /  "
    local setup = Phase.setupTitle(play)
    for i = 1, count do
        local coin = pieces[tostring(i)]
        local name = play.phases[first + i].label:gsub("[%[%]<>]", ""):gsub("%s+", " ")
        if i == current and not setup then
            if play.result then
                if play.result.kind == "alliance" then name = "Alliance victory"
                elseif play.result.kind == "faction" then name = "Victory"
                else name = "No winner" end
            end
            coin.setName(prefix .. name)
            local phase = play.phases[first + i]
            local help = phase.before and (phase.instructions or "") or hints[phase.id] or ""
            if not play.result then coin.setDescription(help .. "\nFlip to advance or drop on another phase.") end
            coin.setColorTint(white)
            coin.highlightOn(highlight)
            if #name > 32 then name = name:sub(1, 31):gsub("[\194-\244][\128-\191]*$", "") .. "…" end
            if not play.result and play.turns and play.turns.revival and play.turns.step == play.phaseStep then
                Phase.revivalTitle(play, #Order.revivalPending(play))
            else
                pieces.title.TextTool.setValue(prefix .. name)
            end
        else
            coin.setName(name)
            coin.setDescription(setup and "Finish setup with the gold coin first." or "Flip to jump to this phase.")
            coin.setColorTint(ivory)
            coin.highlightOff()
        end
        if play.result then coin.setDescription("Flip the wreath to resume play.") end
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

local function home(coin, i, count)
    coin.setRotation({0, 0, 0})
    coin.setPosition(position(i, count))
    coin.setLock(false)
    coin.setVelocity({0, 0, 0})
    coin.setAngularVelocity({0, 0, 0})
end

function Phase.start(play)
    if not play.map or not getObjectFromGUID(play.map) or not play.phases or #play.phases == 0 then return end
    play.phaseStep = play.phaseStep or 0
    local first, count, _ = view(play)
    pieces, spinning = {}, nil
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
    part("rail", "BlockSquare", ivory, {0, -0.5, 0}).setVectorLines(rail(count))
    part("title", "3DText", gold, Order.heading(play), {Text = "Turn", fontSize = 32, colorstate = gold})
    for i = 1, count do
        local coin = part(tostring(i), "backgammon_piece_white", ivory, position(i, count))
        -- The native backgammon piece measures 0.915 by 0.2305 by 0.919 inches.
        coin.setScale({1.5 / 0.915, 0.102 / 0.2305, 1.5 / 0.919})
        home(coin, i, count)
        face(coin, play.phases[first + i])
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
    if not coin then return play.phases[first + current] end
    local index = indexOf(coin)
    if index and index <= count then return play.phases[first + index] end
end

local function selectPhase(play, delta)
    local first = (view(play))
    play.phaseStep = play.phaseStep + delta
    local newTurn = play.phaseStep % #play.phases == 0 and delta > 0
    if newTurn then Phase.order(play.phases, play.storm, play.count) end
    if newTurn or first ~= view(play) then Phase.start(play) else Phase.refresh(play) end
    return play.phases[1 + play.phaseStep % #play.phases]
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

local override
local function proceed(play, color, target, canAdvance, dragged)
    if play.battle then
        Tabletop.notify("Finish the battle first.", color)
        return false
    end
    if play.result then
        printToColor("Flip the wreath to resume play first.", color)
        return false
    end
    local _, _, current = view(play)
    local delta = target == current and 1 or target - current
    local destination = play.phases[1 + (play.phaseStep + delta) % #play.phases]
    if not canAdvance(play, color, destination) then return false end
    local pending = play.turns and play.turns.revival and Order.revivalPending(play)
    if (pending and #pending == 0) or (not pending and Order.ready(play)) then
        override = nil
        return true
    end
    local player = pending and Seating.occupant(color)
    if pending and not player then return false end
    if not pending and (not Player[color] or not Player[color].host) then
        printToColor("Some crests are still pending.", color)
        return false
    end
    -- Revival allows any seated player to confirm their own flip or drag.
    -- Ordinary readiness votes retain the host's destination override.
    if override and override.from == play.phaseStep and override.to == target and override.color == color
        and (not pending or (override.player == player and override.dragged == dragged)) then
        override = nil
        return true
    end
    local request = {from = play.phaseStep, to = target, color = color, player = player, dragged = dragged}
    override = request
    Wait.frames(function() if override == request then override = nil end end, 240)
    if pending then remind(pending, color)
    else printToColor("Some crests are still pending. Repeat now to advance anyway.", color) end
    return false
end

function Phase.drop(object, play, color, canAdvance)
    local source = indexOf(object)
    if not source then return end
    if spinning == source then return end
    local _, count, current = view(play)
    local p = object.getPosition()
    home(object, source, count)
    if spinning then return end
    for i = 1, count do
        local spot = position(i, count)
        if i ~= source and i ~= current and (spot[1] - p.x)^2 + (spot[3] - p.z)^2 < 0.9^2 then
            if proceed(play, color, i, canAdvance, source) then return selectPhase(play, i - current) end
        end
    end
end

function Phase.rotate(object, flip, oldFlip, play, color, canAdvance)
    local source = indexOf(object)
    if not source then return end
    if spinning == source then return end
    if spinning or flip == oldFlip or not proceed(play, color, source, canAdvance) then
        -- Restore an idle disc after TTS finishes a manual rotation.
        Wait.frames(function()
            if object.isDestroyed() or spinning == source then return end
            if object.held_by_color and object.held_by_color ~= "" then return end
            local _, count, _ = view(play)
            home(object, source, count)
        end, 16)
        return
    end
    local _, count, current = view(play)
    local phase = selectPhase(play, source == current and 1 or source - current)
    -- Turning the last coin can replace the whole arc with the next group.
    local _, nextCount, _ = view(play)
    if nextCount ~= count or object.isDestroyed() then return phase end
    spinning = source
    local function spin(frame)
        if object.isDestroyed() then spinning = nil return end
        if frame == 0 then object.setLock(true) end
        local t = frame / 20
        object.setRotation({0, 0, 360 * t * t * (3 - 2 * t)})
        object.setPosition(position(source, count, 0.94 * math.sin(math.pi * t)))
        if frame < 20 then
            Wait.frames(function() spin(frame + 1) end, 1)
        else
            home(object, source, count)
            spinning = nil
        end
    end
    Wait.frames(function() spin(0) end, 1)
    return phase
end

return Phase
