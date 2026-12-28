local Decks = {}
local inside, outside, row = 17.52, 19.92, 4.5
local brass, jade = Pieces.tint("#EABA71"), Pieces.tint("#78D1CA")
local coin, counter, busy, pending
local move = 0
local treachery = "dz:supply:treachery"

-- Follow Play's two card bays. The storm deck sits beside the first spice discard.
local wells = {
    treachery = {x = -inside, z = row, title = "Treachery"},
    spent = {x = -outside, z = row, title = "Discard"},
    waiting = {x = -outside, z = 0, title = "Set aside"},
    current = {x = -inside, z = 0, title = "Up for bid"},
    spice = {x = inside, z = row, title = "Spice"},
    first = {x = inside, z = 0, title = "Discard A"},
    second = {x = inside, z = -row, title = "Discard B"},
    storm = {x = outside, z = 0, title = "Storm"},
    used = {x = outside, z = -row, title = "Revealed"}
}

function Decks.plan(plan, shared, spice, place)
    local taken, extras = {}, {}
    for _, piece in ipairs(shared) do
        local slot = (piece.GMNotes or ""):match("^dz:supply:([^|]+)")
        if slot == "treachery" then
            for _, card in ipairs(piece.ContainedObjects or {piece}) do card.GMNotes = treachery end
        end
        local well = wells[slot]
        if well and not taken[slot] then
            place(plan, piece, well.x, well.z)
            taken[slot] = true
        else
            extras[#extras + 1] = piece
        end
    end
    if #extras > 0 then place(plan, Pieces.bag("More decks and tokens", extras), -outside, -row) end
    local tokens = {}
    for i = 1, 100 do tokens[i] = Pieces.spice(spice.front) end
    local bank = Pieces.bag("Spice bank", tokens, "#d59b40")
    bank.GMNotes = "dz:bank"
    place(plan, bank, outside, row)
end

function Decks.prepare(kits)
    local limits = {}
    for _, kit in ipairs(kits) do
        local color = seats[kit.seat]
        limits[color] = kit.definition.data.rules.handLimit or 4
    end
    return {limits = limits}
end

local function bidding(play)
    if not play.phases or #play.phases == 0 then return false end
    local phase = play.phases[(play.phaseStep or 0) % #play.phases + 1]
    return phase.id == "bidding" and not phase.before
end

local function counts(tag)
    return tag == treachery or tag == "dz:treachery"
end

local function card(object)
    return object.type == "Card" or object.type == "Deck"
end

local function wellAt(p)
    for key, w in pairs(wells) do
        if math.abs(p.x - w.x) <= 1 and math.abs(p.z - w.z) <= 1.44 then return key end
    end
end

-- TTS gives merged decks and the last card of a deck new identities. Read the actual piles each time.
local function piles()
    local result = {conflicts = {}}
    for _, o in ipairs(getObjects()) do
        if card(o) then
            local key = wellAt(o.getPosition())
            if key then
                if result[key] then result.conflicts[key] = true end
                result[key] = o
            end
        end
    end
    return result
end

-- A stack keeps its name when someone adds a traitor. Only the cards can vouch for it.
local function canDraw(pile)
    if not pile or pile.isDestroyed() or not pile.is_face_down or pile.getLock() then return false end
    if pile.held_by_color and pile.held_by_color ~= "" then return false end
    if pile.type == "Card" then return counts(pile.getGMNotes()) end
    if pile.type ~= "Deck" then return false end
    local members = pile.getObjects()
    if not members or #members < 2 or #members ~= pile.getQuantity() then return false end
    for _, member in ipairs(members) do
        if not counts(member.gm_notes or member.GMNotes) then return false end
    end
    return true
end

local function current(play)
    if busy then return false end
    local previous = play.auction.current and getObjectFromGUID(play.auction.current)
    if previous and previous.held_by_color and previous.held_by_color ~= "" then
        -- Wait for the drop. Picking a lot up to inspect it does not cancel the bid.
        return false
    end
    local slots = piles()
    local lot = slots.current
    play.auction.current = not slots.conflicts.current and lot and lot.type == "Card"
        and canDraw(lot) and lot.getGUID() or nil
    return play.auction.current and lot.resting ~= false and play.bidder and play.bidder.lot == play.auction.current
end

-- A deck in a hand may also contain traitors, alliance cards or faction extras.
local function held(color, wanted)
    local player = Player[color]
    local n, found = 0, false
    if not player or not player.getHandObjects then return n end
    for zone = 1, player.getHandCount() do
        for _, object in ipairs(player.getHandObjects(zone)) do
            if object.type == "Card" and counts(object.getGMNotes()) then
                n = n + 1
                if wanted and object.getGUID() == wanted then found = true end
            elseif object.type == "Deck" then
                for _, entry in ipairs(object.getObjects()) do
                    if counts(entry.gm_notes) then
                        n = n + 1
                        if wanted and entry.guid == wanted then found = true end
                    end
                end
            end
        end
    end
    return n, found
end

local function handLimit(play, color)
    return (play.auction.limits or {})[color] or 4
end

local function participants(play)
    local show, active, found = bidding(play), 0, false
    local stations, bidders = {}, {}
    for _, row in ipairs(play.tanks or {}) do stations[tostring(row.seat)] = {} end
    for _, o in ipairs(getObjects()) do
        local kind, seat = (o.getGMNotes() or ""):match("^dz:(%a+):(%d+)$")
        if (kind == "faction" or kind == "receive") and (not play.tanks or stations[seat]) then
            stations[seat] = stations[seat] or {}
            stations[seat][kind] = o
        end
    end
    for seat, station in pairs(stations) do
        found = true
        local eligible = not station.faction or not station.faction.is_face_down
        local hand = nil
        if show then
            local color = seats[tonumber(seat)]
            local limit = handLimit(play, color)
            local count = (held(color))
            hand = count .. "/" .. limit
            if count >= limit then eligible = false end
        end
        if eligible then
            active = active + 1
            bidders[tonumber(seat)] = true
        end
        if station.receive then Payments.caption(station.receive, play, seat, hand) end
    end
    return found and active or #play.roster, bidders
end

local function update(play, action, color, value)
    local active, bidders = participants(play)
    local show = bidding(play)
    -- Hotkeys and containers can take a card without an onObjectDrop event.
    if show and not current(play) then action = action and "reset" end
    local winner = Bidder.sync(play, show and bidders or nil, action, color, value)
    local n = play.auction.count or active
    local text = n == 0 and "Manual" or (play.auction.count and "Deal " or "Auto ") .. n
    if counter and not counter.isDestroyed() then counter.TextTool.setValue(text) end
    if coin and not coin.isDestroyed() then
        coin.setName("Bidding   /   " .. text)
        coin.setDescription("Auto skips full hands and face-down factions. The host can turn to change the count or choose Manual. Flip during Bidding to offer a card.")
    end
    return n, winner
end

local function bays(play)
    local existing, lines = {}, {}
    for _, object in ipairs(getObjects()) do
        local key = (object.getGMNotes() or ""):match("^dz:bay:(.+)$")
        if key then existing[key] = object end
    end
    local function part(key, kind, color, x, y, z, text)
        local object = existing[key]
        if not object then
            local dial = key == "auction"
            object = spawnObjectData({data = {
                Name = kind, GMNotes = "dz:bay:" .. key, Locked = not dial, DragSelectable = false,
                Sticky = false, Snap = false, Grid = false, Hands = false, Tooltip = dial,
                ColorDiffuse = color, Text = text and {Text = text, colorstate = color, fontSize = 30},
                AttachedVectorLines = key == "lines" and lines or nil,
                Transform = {posX = x, posY = y, posZ = z, rotX = text and 90 or 0, rotY = 0, rotZ = 0,
                    scaleX = dial and 1.63 or 1, scaleY = dial and 1.2 or 1, scaleZ = dial and 1.63 or 1}
            }})
        end
        object.interactable = key == "auction"
        return object
    end
    for key, w in pairs(wells) do
        local color = key == "current" and jade or brass
        local path = {}
        for _, corner in ipairs({{-1.04,-1.36},{-0.9,-1.5},{0.9,-1.5},{1.04,-1.36},
                                 {1.04,1.36},{0.9,1.5},{-0.9,1.5},{-1.04,1.36}}) do
            path[#path + 1] = {x = w.x + corner[1], y = 1.024, z = w.z + corner[2]}
        end
        lines[#lines + 1] = {points3 = path, loop = true, color = color, thickness = key == "current" and 0.065 or 0.035}
        part(key, "3DText", color, w.x, 0.54, w.z - 1.95, w.title)
    end
    part("lines", "BlockSquare", brass, 0, -0.5, 0)
    counter = part("count", "3DText", jade, -inside, 0.54, -row - 1.05, "")
    coin = part("auction", "backgammon_piece_white", jade, -inside, 0.67, -row)
    Wait.frames(function()
        Pieces.relief(coin, "/vector/icon/bidding_standalone.svg", 1.08, 0.13, Pieces.tint("#182433"))
        update(play)
    end, 2)
end

local function position(key)
    local w = wells[key]
    return {w.x, 0.96, w.z}
end

Decks.annotate = Weather.annotate
Decks.weather = Weather.title
Decks.weatherTurn = Weather.turn

function Decks.weatherFlip(play, refresh, advanceStorm)
    Weather.flip(play, refresh, advanceStorm, piles(), position)
end

function Decks.weatherDrop(play, point)
    local s = play.weather
    if not s or not s.blow or s.step ~= (play.phaseStep or 0) then return false end
    Weather.flip(play, nil, nil, piles(), position, point)
    return true
end

local function moving(frames)
    move = move + 1
    busy = true
    if not frames then return end
    local id = move
    Wait.frames(function() if id == move then busy = false end end, frames)
end

local function offer(play, pile)
    if not canDraw(pile) then return end
    moving(24)
    local function remember(o)
        if bidding(play) and not o.isDestroyed() and counts(o.getGMNotes()) then
            play.auction.current = o.getGUID()
            update(play)
        end
    end
    if pile.type == "Card" then
        remember(pile)
        pile.setRotation({0, 180, 180})
        pile.setPositionSmooth(position("current"), false, false)
    else
        pile.takeObject({position = position("current"), rotation = {0, 180, 180}, callback_function = remember})
    end
end

-- A saved transfer can finish but must never deal twice. Wait for this exact
-- card in the winner's hand before touching the pile that was set aside.
local function awaitHand(play, award)
    local tries = 0
    local function check()
        if play.auction.award ~= award then return end
        local _, received = held(award.owner, award.lot)
        local slots = received and piles()
        local pile = slots and slots.waiting
        -- Native hand membership can change before the card finishes moving.
        local departing = slots and slots.current and slots.current.getGUID() == award.lot
        local settling = pile and pile.getGUID() == award.waiting and pile.resting == false
        tries = tries + 1
        if tries < 20 and (not received or departing or settling) then return Wait.frames(check, 6) end
        busy, play.auction.award = false, nil
        if not received then
            printToAll("Check the winner's hand before offering the next card.")
        elseif play.phaseStep == award.step and bidding(play) then
            play.auction.current = nil
            if not slots.current and not slots.conflicts.waiting and pile and not settling
                and pile.getGUID() == award.waiting and pile.getQuantity() == award.size and canDraw(pile) then
                offer(play, pile)
            elseif award.waiting then
                printToAll("Check the set-aside cards. Once the bidding space clears, the host can flip the bidding coin to offer the next card.")
            end
        end
        update(play)
    end
    Wait.frames(check, 6)
end

function Decks.start(play)
    play.auction = play.auction or {}
    busy, pending = play.auction.award ~= nil, false
    bays(play)
    if busy then awaitHand(play, play.auction.award) end
end

local function awardCard(play, owner, color)
    if busy or play.queue then return end
    local player = Player[owner]
    if not player or not player.getHandObjects or player.getHandCount() == 0 then
        return printToColor("Check the winner's hand zone before taking the card.", color)
    end
    local count, received = held(owner, play.bidder.lot)
    if received or count >= handLimit(play, owner) then
        return printToColor("The winner has no room for another treachery card.", color)
    end
    local slots = piles()
    local lot, waiting = slots.current, slots.waiting
    if slots.conflicts.current or slots.conflicts.waiting or slots.conflicts.treachery
        or not canDraw(lot) or lot.type ~= "Card" or lot.getGUID() ~= play.bidder.lot
        or lot.resting == false or lot.use_hands == false
        or (waiting and (not canDraw(waiting) or waiting.resting == false)) then
        return printToColor("Check the face-down treachery piles before taking the card.", color)
    end
    local award = {owner = owner, lot = lot.getGUID(), step = play.phaseStep,
        waiting = waiting and waiting.getGUID(), size = waiting and waiting.getQuantity()}
    moving()
    play.auction.award = award
    awaitHand(play, award)
    lot.deal(1, owner)
    update(play)
end

-- Preserve the order of the top N cards. TTS can cut only if both resulting stacks are decks.
local function open(play, draw, count)
    local quantity = math.max(1, draw.getQuantity())
    if quantity < count then printToAll("Only " .. quantity .. " treachery cards remain.") end
    moving(30)
    if count == 1 or quantity == 1 then
        offer(play, draw)
    else
        local function queue(deck)
            if not canDraw(deck) then return end
            deck.setRotation({0, 180, 180})
            deck.setPosition(position("waiting"))
            Wait.frames(function()
                local slots = piles()
                if not slots.conflicts.waiting and not slots.current and slots.waiting and not deck.isDestroyed()
                    and slots.waiting.getGUID() == deck.getGUID() then offer(play, deck) end
            end, 3)
        end
        if count >= quantity then
            queue(draw)
        elseif count == quantity - 1 then
            draw.takeObject({top = false, position = position("treachery"), rotation = {0, 180, 180}, smooth = false})
            queue(draw)
        else
            local split = draw.cut(count)
            Wait.frames(function()
                if not split or not canDraw(split[1]) or not canDraw(split[2]) then
                    printToAll("Check the two stacks before continuing the auction.")
                    return
                end
                split[1].setRotation({0, 180, 180})
                split[1].setPosition(position("treachery"))
                queue(split[2])
            end, 2)
        end
    end
end

local function deal(play, manual, count)
    if busy or play.queue or not bidding(play) then return end
    local round = math.floor((play.phaseStep or 0) / #play.phases)
    if not manual and play.auction.round == round then return end
    local slots = piles()
    if slots.conflicts.waiting or slots.conflicts.treachery or slots.conflicts.current then
        return printToAll("Stack each pile before dealing.")
    end
    if slots.current then return end
    if slots.waiting then
        if manual then
            if not canDraw(slots.waiting) then return printToAll("Set aside only face-down treachery cards.") end
            offer(play, slots.waiting)
        end
        return
    end
    count = count or update(play)
    if count == 0 then return end
    if not slots.treachery or not canDraw(slots.treachery) then
        printToAll("Place the treachery deck face down in its slot, then flip the bidding coin.")
        return
    end
    play.auction.round = round
    open(play, slots.treachery, count)
end

function Decks.dealing()
    return busy
end

function Decks.tryRotate(object, flip, oldFlip, play, color)
    if not coin or coin.isDestroyed() or object.getGUID() ~= coin.getGUID() then return true end
    if not Player[color] or not Player[color].host or busy or play.queue then return false end
    if flip ~= oldFlip and not bidding(play) then
        printToColor("Turn to set the count. Flip during Bidding to deal.", color)
        return false
    end
    return true
end

function Decks.phase(play)
    if not play.auction then return end
    local count = (update(play))
    if bidding(play) then deal(play, false, count) end
end

function Decks.handChange(zone, object, play)
    if not play.auction or play.auction.award or pending or not bidding(play) or not card(object) then return end
    if zone.type ~= "Hand" and zone.getGMNotes() ~= "dz:hand" then return end
    pending = true
    local function refresh()
        if busy then return Wait.frames(refresh, 4) end
        pending = false
        update(play)
    end
    Wait.frames(refresh, 3)
end

function Decks.number(object, color, number, play)
    if Bidder.owns(object) then
        update(play, "type", color, number)
        return true
    end
end

function Decks.rotate(object, flip, oldFlip, play, spin, oldSpin, color)
    if not coin or coin.isDestroyed() then return end
    if Bidder.owns(object) then
        if flip ~= oldFlip then
            local _, winner = update(play, "flip", color)
            if winner then awardCard(play, winner, color) end
        elseif spin and oldSpin and spin ~= oldSpin then
            update(play, "turn", color, (spin - oldSpin) % 360 > 180 and -1 or 1)
        end
    elseif (object.getGMNotes() or ""):match("^dz:faction:%d+$") then
        Wait.frames(function() update(play) end, flip == oldFlip and 1 or 22)
    elseif object.getGUID() == coin.getGUID() and Player[color] and Player[color].host then
        if flip ~= oldFlip then
            deal(play, true)
        elseif spin and oldSpin and spin ~= oldSpin then
            local active = (participants(play))
            local step = (spin - oldSpin) % 360 > 180 and -1 or 1
            local count = ((play.auction.count or active) + step) % (#available + 1)
            play.auction.count = count ~= active and count or nil
            update(play)
        end
        Wait.frames(function() coin.setRotationSmooth({0, 0, 0}, false, true) end, 16)
    end
end

function Decks.drop(object, play, color)
    if not play.auction then return end
    if Bidder.owns(object) then return update(play, "drop", color) end
    if coin and not coin.isDestroyed() and object.getGUID() == coin.getGUID() then
        coin.setPositionSmooth({-inside, 0.67, -row}, false, true)
        return
    end
    if not card(object) then return end
    if play.auction.award and object.getGUID() == play.auction.award.lot then return end
    local p = object.getPosition()
    local slot = wellAt(p)
    if slot then
        local w = wells[slot]
        object.setPosition({w.x, p.y, w.z})
        object.setRotation({0, 180, object.is_face_down and 180 or 0})
    end
    if not bidding(play) then return end
    if slot == "current" then
        Wait.frames(function()
            if bidding(play) then update(play) end
        end, 8)
    elseif object.getGUID() == play.auction.current then
        play.auction.current = nil
        Wait.frames(function()
            local slots = piles()
            if not bidding(play) or play.auction.award then return end
            if not slots.conflicts.waiting and not slots.current and not slot then offer(play, slots.waiting) end
            update(play)
        end, 10)
    end
end

return Decks
