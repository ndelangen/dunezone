local Weather = {}
local busy, drawing = false, nil
local spice = "dz:supply:spice"
local storm = "dz:supply:storm"
local suggested, alternative = Pieces.tint("#64E6DB"), Pieces.tint("#FFF8DD")

-- Match after the shuffle. A card's GM notes travel with it when it joins another pile.
-- An effect is offered only for a card whose public definition supplies it.
function Weather.annotate(piece, supply, slot)
    if slot ~= "storm" and slot ~= "spice" and slot ~= "spiceExtras" then return end
    if piece.Name ~= "Deck" and piece.Name ~= "CardCustom" then return end
    local role = slot == "storm" and storm or spice
    local hints = {}
    local cards = supply.asset.type:match("^card%-") and {supply} or supply.members
    for _, member in ipairs(cards or {}) do
        local data = member.asset.data or {}
        local effect = role == storm and data.sectors or data.spiceBlow
        if effect then hints[Pieces.printUrl(member.front)] = "|" .. JSON.encode({effect = effect}) end
    end
    for _, card in ipairs(piece.ContainedObjects or {piece}) do
        local _, sheet = next(card.CustomDeck)
        card.GMNotes = role .. (hints[Pieces.cardFaces(card, sheet)] or "")
    end
end

local function discardKey(s)
    return s.storm and "used" or s.second and "second" or "first"
end

-- Only the three physical discard trays can hold an unfinished reveal.
-- Leave the card in place and resume it only on its original turn and phase.
local function state(play)
    local step = play.phaseStep or 0
    local old = play.weather
    if old and old.step == step then return old end
    local pending = play.weatherPending or {}
    if old and (old.move or old.returning or old.blow or drawing == old) then
        pending[discardKey(old)] = old
    end
    local resume
    for key, entry in pairs(pending) do
        if entry.step == step then
            resume, pending[key] = entry, nil
            break
        end
    end
    play.weatherPending = next(pending) and pending
    play.weather = resume or {step = step, storm = play.phases[1 + step % #play.phases].id == "storm"}
    return play.weather, resume ~= nil
end

function Weather.turn(play)
    if busy then return end
    local s = state(play)
    if s.storm then
        if s.move then s.returning = not s.returning end
    elseif s.recycle then
        s.recycle = nil
    else
        if s.blow then Terrain.clearGuides(play) end
        s.blow, s.second = nil, not s.second
    end
end

local function find(tag)
    for _, object in ipairs(getObjects()) do
        if object.getGMNotes() == tag then return object end
    end
end

-- Keep the whole token inside the face, including around holes in a custom territory.
local function fits(rings, x, z, inset)
    local inside = false
    for _, ring in ipairs(rings) do
        local a = ring[#ring]
        for _, b in ipairs(ring) do
            local u, v = b[1] - a[1], b[2] - a[2]
            local dx, dz = x - a[1], z - a[2]
            if (a[2] > z) ~= (b[2] > z) and dx < dz * u / v then inside = not inside end
            if inset then
                local d = u*u + v*v
                local t = d == 0 and 0 or math.max(0, math.min(1, (dx*u + dz*v) / d))
                if (dx - t*u)^2 + (dz - t*v)^2 < inset^2 then return false end
            end
            a = b
        end
    end
    return inside
end

local function loose(piece)
    return not piece.getLock() and (not piece.held_by_color or piece.held_by_color == "")
end

local function spot(play, index, board, points, drop, radius)
    local origin = board.tiles[index].getPosition()
    local rings = play.details[index].boundaries
    local function inside(p)
        return fits(rings, p.x - origin.x, p.z - origin.z)
    end
    if drop and not inside(drop) then return end
    local marks = {}
    if points then
        for _, point in ipairs(points) do
            local p = {x = point[1] * 30 / 488 - 15, z = 15 - point[2] * 30 / 488}
            if inside(p) then marks[#marks + 1] = p end
        end
        if #marks == 0 then return end
    end
    if not radius then
        for _, pile in ipairs(board.spice) do
            local p = pile.getPosition()
            if inside(p) then return p.x, p.z, pile end
        end
    end
    local function clear(x, z)
        local inset = radius or 0.42
        if not fits(rings, x - origin.x, z - origin.z, inset) then return false end
        for _, p in ipairs(board.occupied) do
            if (p.x - x)^2 + (p.z - z)^2 < (inset + p.radius)^2 then return false end
        end
        return true
    end
    if points then
        for _, p in ipairs(marks) do
            if clear(p.x, p.z) then return p.x, p.z end
        end
        -- A printed marker can be wider than its margin. Nudge it just
        -- inside the edge before falling back to the territory label.
        if radius then
            for ring = 0, 5 do
                local distance = 0.06 * 2^ring
                for i = 1, 16 do
                    local angle = math.pi * i / 8
                    local x, z = marks[1].x + math.sin(angle) * distance, marks[1].z + math.cos(angle) * distance
                    if clear(x, z) then return x, z end
                end
            end
        end
        return
    end
    -- Leave the label readable when this board has no usable mark.
    local label = play.labels[index]
    local cx, cz = (label.x - 0.5) * 30, (0.5 - label.y) * 30
    for ring = 1, 8 do
        for i = 1, 16 do
            local angle = math.pi * i / 8
            local x, z = cx + math.sin(angle) * ring * 0.54, cz + math.cos(angle) * ring * 0.54
            if math.abs(z - cz) >= 0.68 and clear(x, z) then return x, z end
        end
    end
    if clear(cx, cz) then return cx, cz end
end

local function layout()
    local board = {tiles = {}, occupied = {}, spice = {}}
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes()
        local index = tonumber(tag:match("^dz:terrain:(%d+)$"))
        if index then
            board.tiles[index] = piece
        elseif tag ~= "dz:setup:coin" and not tag:match("^dz:phase:") then
            local token = Payments.isSpice(piece)
            if token and loose(piece) then board.spice[#board.spice + 1] = piece end
            local marker = tag:match("^dz:discovery:") or tag:match("^dz:blow:")
            if token or marker or not piece.getLock() then
                local p = piece.getPosition()
                board.occupied[#board.occupied + 1] = {x = p.x, z = p.z, radius = marker and piece.getScale().x or 0.70}
            end
        end
    end
    return board
end

local function target(play, board, keys, points, drop, showChoices, radius)
    -- Try every territory the card marks before looking for room in the first one it names.
    local first, marked = nil, {}
    for pass = points and #points > 0 and 1 or 2, 2 do
        for _, key in ipairs(keys) do
            for i, label in ipairs(play.labels) do
                if (label.key == key or (not key and pass == 1)) and not marked[i]
                    and board.tiles[i] and play.details and play.details[i] then
                    local x, z, pile = spot(play, i, board, pass == 1 and points, drop, radius)
                    if x then
                        first = first or {tile = board.tiles[i], name = label.name:gsub("[%[%]<>%c]", ""),
                            x = x, z = z, pile = pile, radius = radius or 0.42}
                        if not showChoices then return first end
                        marked[i] = true
                        Terrain.guide(board.tiles[i], play, first.tile == board.tiles[i] and suggested or alternative, 7)
                    end
                end
            end
        end
    end
    return first
end

local function printedToken(token)
    local piece = Pieces.asset({
        asset = {name = token.name or "Token", type = token.type or "token-disc",
            data = {physicalSize = token.physicalSize}},
        front = token.front, back = token.back
    })
    piece.GMNotes = "dz:blow:" .. token.id
    Pieces.boardToken(piece, token.physicalSize)
    return piece
end

-- A card can put spice and a discovery in entirely different territories.
-- Reserve space for each piece and validate the whole card before drawing.
local function placement(play, blow, drop, showChoices)
    local board, reserved, plan = layout(), {}, {markers = {}}
    local native = blow.boardId and blow.boardId == play.boardId
    if not blow.replaceSpice then
        plan.spice = target(play, board, blow.territories, native and blow.spots, drop, showChoices)
        if not plan.spice then return nil, "No room for spice in that territory." end
        board.occupied[#board.occupied + 1] = plan.spice
    end
    for i, token in ipairs(blow.tokens or {}) do
        -- MoonSharp can reuse a previous local in a loop. A mine must
        -- never inherit a discovery case from another marker.
        local case, piece, radius = nil, nil, nil
        if token.kind == "discovery" then
            case, radius = Discoveries.reserve(play, token.key, reserved)
            if not case then return nil, "No matching discovery token is available." end
        elseif token.kind == "mine" or token.kind == "custom" then
            local ok, data = pcall(printedToken, token)
            if not ok then return nil, "The token artwork is unavailable." end
            piece, radius = data, data.Transform.scaleX
            if data.CustomImage.CustomTile.Type == 0 then radius = radius * math.sqrt(2) end
        else
            return nil, "This card needs a manual placement."
        end
        local keys = token.territory and {token.territory} or blow.replaceSpice and blow.territories or {false}
        local points = native and token.spot and {token.spot}
        local at = target(play, board, keys, points, blow.replaceSpice and i == 1 and drop, false, radius)
        if not at then return nil, "No clear spot for the token." end
        at.case, at.piece = case, piece
        board.occupied[#board.occupied + 1] = at
        plan.markers[i] = at
        if showChoices then Terrain.guide(at.tile, play, suggested, 7) end
    end
    if plan.spice or plan.markers[1] then return plan end
    return nil, "This card needs a manual placement."
end

function Weather.title(play)
    local s, resumed = state(play)
    if s.recycle then return "Recycle discards", "Flip to shuffle both piles\nTurn to cancel" end
    if s.storm then
        if s.returning then return "Return storm card", "Flip to shuffle it back in" end
        if s.move then
            local unit = s.move == 1 and " sector" or " sectors"
            return "Move " .. s.move .. unit, "Flip to move the storm\nTurn to skip movement"
        end
        return "Storm deck", "Flip to reveal a card"
    end
    if s.blow then
        local plan, issue = placement(play, s.blow, nil, resumed)
        if not plan then return "Check placement", issue .. "\nTurn to skip" end
        local name = (plan.spice or plan.markers[1]).name
        local hint = #name <= 19 and "Flip for " .. name or "Flip to place"
        local items, places = {}, {}
        if plan.spice then
            items[1] = s.blow.amount .. " spice"
            places[1] = items[1] .. " in " .. name
        end
        for i, at in ipairs(plan.markers) do
            local token = s.blow.tokens[i]
            local item = at.case and "discovery" or token.kind == "mine" and "spice mine" or "token"
            items[#items + 1] = item
            places[#places + 1] = (at.case and "a face-down discovery" or "a " .. item) .. " in " .. at.name
        end
        local title = #items > 2 and "Place pieces" or "Place " .. table.concat(items, " + ")
        local description = "Flip to place " .. table.concat(places, " and ") .. "."
        if plan.spice and #s.blow.territories > 1 then
            description = description .. "\nDrop on a named territory to choose where the spice goes."
            hint = hint .. "\nDrop to choose"
        else
            hint = hint .. "\nTurn to skip"
        end
        return title, hint, description .. "\nTurn to skip placement."
    end
    return "Spice blow   /   " .. (s.second and "B" or "A"), "Flip to reveal a card\nTurn to change piles"
end

local function dispense(bank, amount, at)
    -- Joining two loose tokens creates a new stack with its own GUID.
    local pile, x, z = at.pile, at.x, at.z
    local function merge(token)
        if not pile or pile.isDestroyed() or not loose(pile) or token.isDestroyed() then return end
        local p = pile.getPosition()
        if (p.x - x)^2 + (p.z - z)^2 < 0.42^2 then pile = pile.putObject(token) end
    end
    for i = 1, amount do
        assert(bank.takeObject({position = {x, 1 + i * 0.13, z}, rotation = {0, 180, 0},
            smooth = not at.pile, callback_function = at.pile and merge or nil}))
    end
end

local function deliver(play, plan, bank, amount)
    for _, at in ipairs(plan.markers) do
        if at.case then
            assert(Discoveries.draw(at.case, {at.x, 1, at.z}))
        else
            local t = at.piece.Transform
            t.posX, t.posY, t.posZ = at.x, 1, at.z
            assert(spawnObjectData({data = at.piece}))
        end
        Terrain.guide(at.tile, play, suggested, 3)
    end
    if plan.spice then
        dispense(bank, amount, plan.spice)
        Terrain.guide(plan.spice.tile, play, suggested, 3)
    end
end

local function place(play, blow, drop)
    local plan, issue = placement(play, blow, drop)
    if not plan then return printToAll(issue .. " Try again or skip and place by hand.") end
    local bank
    if plan.spice then
        bank = find("dz:bank")
        if not bank or (bank.type ~= "Infinite" and bank.getQuantity() < blow.amount) then
            return printToAll("The bank needs " .. blow.amount .. " spice for this card.")
        end
        for _, item in ipairs(bank.getObjects() or {}) do
            if item.gm_notes ~= "dz:spice" then return printToAll("Remove the other pieces from the spice bank first.") end
        end
    end
    -- If TTS interrupts a draw, replaying the card could duplicate a piece.
    Terrain.clearGuides(play)
    local ok = (pcall(deliver, play, plan, bank, blow.amount))
    if not ok then printToAll("Placement stopped. Check the board and finish this card by hand.") end
    return true
end

local function matches(pile, role, faceDown)
    if not pile or pile.getLock() or pile.is_face_down ~= faceDown then return false end
    if pile.held_by_color and pile.held_by_color ~= "" then return false end
    if pile.type == "Card" then return pile.getGMNotes():match("^[^|]+") == role end
    local cards = pile.getObjects()
    if not cards or #cards < 2 or #cards ~= pile.getQuantity() then return false end
    for _, c in ipairs(cards) do
        if (c.gm_notes or c.GMNotes or ""):match("^[^|]+") ~= role then return false end
    end
    return true
end

local function quantity(pile)
    return pile and math.max(1, pile.getQuantity()) or 0
end

local function shuffle(stacks, destination)
    for _, stack in ipairs(stacks) do stack.setRotation({0, 180, 180}) end
    local merged = #stacks == 1 and stacks or group(stacks)
    if not merged or #merged ~= 1 then
        return printToAll("Stack the cards by hand and shuffle the deck.")
    end
    local deck = merged[1]
    busy = true
    Wait.frames(function() busy = false end, 32)
    Wait.frames(function()
        if deck.isDestroyed() then return end
        deck.setRotation({0, 180, 180})
        Motion.home(deck, destination)
        if deck.type == "Deck" then deck.shuffle() end
    end, 3)
end

local function revealed(play, s, note, active)
    s.note = note
    local raw = note:match("|(.+)$")
    local ok, data = pcall(JSON.decode, raw or "{}")
    local effect = ok and data and data.effect
    if s.storm then
        if type(effect) == "number" and effect >= 1 and effect <= 6 then s.move = effect
        else s.returning = true end
    elseif type(effect) == "table" and type(effect.amount) == "number" and effect.amount >= 1
        and effect.amount <= 30 and type(effect.territories) == "table" then
        if not active then s.blow = effect return end
        Terrain.clearGuides(play)
        local plan, issue = placement(play, effect, nil, true)
        if plan then
            s.blow = effect
        else
            Terrain.clearGuides(play)
            printToAll(issue .. " Resolve this card by hand.")
        end
    end
end

local function draw(play, s, source, destination, refresh)
    busy, drawing = true, s
    local function landed(object)
        if drawing ~= s then return end
        drawing = nil
        local active = play.weather == s and (play.phaseStep or 0) == s.step
        local guid = object.getGUID()
        s.guid = guid ~= "" and guid or nil
        -- A player can move the same card back to a draw pile by hand.
        for key, previous in pairs(play.weatherPending or {}) do
            if previous ~= s and (key == discardKey(s) or (s.guid and previous.guid == s.guid)) then
                play.weatherPending[key] = nil
            end
        end
        revealed(play, s, object.getGMNotes(), active)
        if active and refresh then refresh() end
    end
    if source.type == "Deck" then
        source.takeObject({position = destination, rotation = {0, 180, 0}, callback_function = landed})
    else
        Motion.home(source, destination, {0, 180, 0})
        landed(source)
    end
    Wait.frames(function() busy = false end, 32)
end

local function unchanged(s, discard)
    if not discard or quantity(discard) ~= s.size then return false end
    if not s.note then return true end
    local function same(note, guid)
        return note == s.note and (not s.guid or s.guid == guid)
    end
    if discard.type == "Card" then return same(discard.getGMNotes(), discard.getGUID()) end
    local cards = discard.getObjects()
    return same(cards[1].gm_notes, cards[1].guid) or same(cards[#cards].gm_notes, cards[#cards].guid)
end

-- No phase change spends spice or moves the storm. Each effect takes its own flip.
function Weather.flip(play, refresh, advanceStorm, slots, position, drop)
    if busy then return end
    local s = state(play)
    local key = s.storm and "storm" or "spice"
    local role = s.storm and storm or spice
    local targetKey = discardKey(s)
    local conflicts = slots.conflicts or {}
    -- Players fill the eye slots by hand. Only the eye above the selected
    -- pile changes its next draw, but either eye keeps discards out of play.
    if not s.storm and not s.blow then
        local side = s.second and "B" or "A"
        local eye = "peek" .. side
        local card = slots[eye]
        local reserved = slots.peekA or slots.peekB or conflicts.peekA or conflicts.peekB
        if s.recycle and reserved then
            s.recycle = nil
            return printToAll("Recycling cancelled. Check the cards set aside for prescience.")
        end
        if conflicts[eye] or (card and (card.type ~= "Card" or card.resting == false or not matches(card, spice, true))) then
            return printToAll("Leave one face-down spice card in the eye above pile " .. side .. " or clear the slot.")
        end
        if card then
            key = eye
        elseif not slots.spice and reserved then
            return printToAll("Reveal or move the card set aside for the other pile before recycling.")
        end
    end
    local source, discard = slots[key], slots[targetKey]
    if conflicts[key] or conflicts[targetKey]
        or (not s.storm and not source and (conflicts.first or conflicts.second)) then
        return printToAll("Stack the cards in each slot before flipping again.")
    end
    if discard and not matches(discard, role, false) then
        return printToAll("Leave only face-up cards of this deck in the discard slot.")
    end
    if s.move or s.returning or s.blow then
        if not unchanged(s, discard) then
            Terrain.clearGuides(play)
            s.move, s.returning, s.blow = nil, nil, nil
            return printToAll("The discard changed. Resolve this card by hand.")
        end
        if s.blow then
            if place(play, s.blow, drop) then s.blow, s.second = nil, not s.second end
            return
        end
        if not s.returning then
            if advanceStorm(play, s.move) then
                s.move, s.returning = nil, true
            else
                printToAll("Set down the storm marker before moving it.")
            end
            return
        end
    end
    if source and not matches(source, role, true) then
        return printToAll("Place the matching draw deck face down in its slot.")
    end
    if s.recycle and source then
        s.recycle = nil
        return printToAll("The draw deck is back. Flip again to reveal a card.")
    elseif s.storm and discard then
        if not s.returning then
            s.size, s.returning, s.note, s.guid = quantity(discard), true, nil, nil
            return
        end
        shuffle({discard, source}, position("storm"))
        if play.weatherPending then play.weatherPending.used = nil end
        s.move, s.returning = nil, nil
    elseif not source then
        if s.storm or not (slots.first or slots.second) then return printToAll("The draw slot is empty.") end
        if not s.recycle then s.recycle = true return end
        local stacks = {}
        for _, k in ipairs({"first", "second"}) do
            if slots[k] then
                if not matches(slots[k], spice, false) then return printToAll("Check both spice discard piles.") end
                stacks[#stacks + 1] = slots[k]
            end
        end
        shuffle(stacks, position("spice"))
        if play.weatherPending then play.weatherPending.first, play.weatherPending.second = nil, nil end
        s.recycle, s.second = nil, false
    else
        s.recycle = nil
        s.size = quantity(discard) + 1
        local p = position(targetKey)
        p[2] = p[2] + s.size * 0.015
        draw(play, s, source, p, refresh)
    end
end

return Weather
