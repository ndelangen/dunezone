local Decks = {}
local inside, outside, row = 19.03, 21.36, 3.34
local busy, pending, centering, reserve
local flips = {}
local move = 0
local treachery = "dz:supply:treachery"

-- Each eye sits directly above the spice pile it forecasts. Leave the second
-- treachery stack available for a faction effect, even during automatic deals.
local wells = {
    treachery = {x = -inside, z = row, icon = "projectile"},
    spent = {x = -outside, z = row, icon = "flip"},
    waiting = {x = -outside, z = 0, icon = "bidding_standalone"},
    reserve = {x = -outside, z = -row, icon = "hand-receiving"},
    current = {x = -inside, z = 0, icon = "hammer", tint = "#E8BA72"},
    spice = {x = inside, z = 2 * row, icon = "spice-blow_standalone"},
    peekA = {x = inside, z = row, icon = "eye", tint = "#759DA4"},
    peekB = {x = outside, z = row, icon = "eye", tint = "#759DA4"},
    first = {x = inside, z = 0, icon = "spice"},
    second = {x = outside, z = 0, icon = "spice"},
    storm = {x = inside, z = -row, icon = "storrm_standalone"},
    used = {x = outside, z = -row, icon = "storrm_standalone"}
}

function Decks.plan(plan, shared, spice, place)
    local taken, extras = {}, {}
    for _, piece in ipairs(shared) do
        -- A single spice expansion card already carries the main deck's weather tag.
        local slot = piece.supplySlot or (piece.GMNotes or ""):match("^dz:supply:([^|]+)")
        piece.supplySlot = nil
        if slot == "treachery" or slot == "fate" then
            for _, card in ipairs(piece.ContainedObjects or {piece}) do card.GMNotes = piece.GMNotes end
        end
        local well = wells[slot]
        if well and not taken[slot] then
            place(plan, piece, well.x, well.z)
            taken[slot] = true
        else
            extras[#extras + 1] = piece
        end
    end
    if #extras > 0 or shared.draws then
        local case = SharedCase.case(extras)
        place(plan, case, 0, SharedCase.center)
    end
    -- Phase.start moves the bank onto the arc when the table has a phase track.
    place(plan, Payments.bankData(spice.front), bankX, bankZ)
end

function Decks.prepare(kits)
    local limits = {}
    for _, kit in ipairs(kits) do
        local color = seats[kit.seat]
        limits[color] = kit.definition.data.rules.handLimit or 4
    end
    return BidPowers.prepare(kits, {limits = limits})
end

-- Saves from before the setup reorder may place troops before dealing treachery.
-- Reaching troop placement always reveals both sides, even without a starting deal.
local shown
function Decks.stage(play)
    local s = play.opening
    if not s or not s.steps or not s.steps[s.index or 1] then return "all" end
    local result = "none"
    for i = 1, s.index or 1 do
        local step = s.steps[i]
        if not step.before then
            if step.kind == "forces" or step.kind == "storm" then return "all" end
            if step.kind == "treachery" then
                -- A faction can insert a prediction between the deal and placement.
                if i < s.index then return "all" end
                result = "treachery"
            end
        end
    end
    return result
end

function Decks.placed()
    return shown == "all"
end

-- Reuse the same centre line for both opening deals. Eight crests fit
-- across one row. A second row needs an extra card width of clear space.
function Decks.dealSpot(s, x)
    return {x, 1.15, #(s.players or {}) > 8 and 5.25 or 4}
end

local function visible(well)
    return shown == "all" or (shown == "treachery" and well == wells.treachery)
end

local function bidding(play)
    if shown ~= "all" or not play.phases or #play.phases == 0 then return false end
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
        if shown == "all" and math.abs(p.x - w.x) <= 1 and math.abs(p.z - w.z) <= 1.44 then return key end
    end
end

-- TTS gives merged decks and the last card of a deck new identities. Read the actual piles each time.
local function piles(except)
    local result = {conflicts = {}}
    for _, o in ipairs(getObjects()) do
        if card(o) and (not except or o.getGUID() ~= except) then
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
local function canDraw(pile, discard)
    if not pile or pile.isDestroyed() or (discard ~= true and not pile.is_face_down) or pile.getLock() then return false end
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

local function closed(play)
    return play.auction.closed ~= nil and play.auction.closed == play.phaseStep
end

local function inspected(lot)
    return lot and lot.held_by_color and lot.held_by_color ~= ""
end

local function current(play, color, action)
    if busy then return false end
    if closed(play) then play.auction.current = nil return false end
    local auction = play.auction
    -- Removing the first card before Start is an inspection, never a sale.
    -- Older saves can recover its identity from the recorded deal.
    local manual = auction.count == 0
    if auction.prepared and not manual then
        local order = auction.order
        local original = order and order.step == play.phaseStep and order.current
        auction.preparedLot = auction.preparedLot or (original and original.guid) or auction.current
        auction.current = auction.preparedLot
    end
    local previous = play.auction.current and getObjectFromGUID(play.auction.current)
    if inspected(previous) then
        -- The active player and clock can still bid during inspection.
        -- Host overrides and settlement require a card back in its well.
        local bid = play.bidder
        return action ~= "opener" and bid and bid.turn and color == seats[bid.turn] and bid.lot == play.auction.current
    end
    local slots = piles()
    local lot = slots.current
    local guid = not slots.conflicts.current and lot and lot.type == "Card"
        and canDraw(lot) and lot.getGUID() or nil
    if manual then
        -- A hand-placed card is a preview until the host starts it. Keep
        -- live bids and paid sales intact on a mode change or reload.
        if guid and Tabletop.inHandOrHidden(lot) then guid = nil end
        local paid = auction.payment and auction.payment.step == play.phaseStep and auction.payment.lot == guid
        local live = play.bidder and play.bidder.lot == guid and not auction.prepared
        if guid and not live and not paid then
            auction.prepared, auction.preparedLot = play.phaseStep, guid
        elseif guid then
            auction.prepared, auction.preparedLot = nil, nil
        end
        auction.current = guid
    elseif not auction.prepared then auction.current = guid end
    local ready = guid and guid == auction.current and lot.resting ~= false and play.bidder and play.bidder.lot == guid
    local waiting = slots.waiting and not slots.conflicts.waiting and canDraw(slots.waiting)
    if ready and action == "opener" and not play.bidder.turn and not waiting then return false end
    local source
    if manual and not guid then
        if lot and lot.type == "Deck" and canDraw(lot) and not slots.conflicts.current then
            if not slots.waiting then source = "stack"
            elseif waiting and slots.waiting.type == "Card" then source = "loose" end
        elseif not lot and waiting then source = "waiting" end
    end
    return ready, waiting, source
end

-- The public count includes private battle cards until reveal. Only a
-- native hand can confirm delivery of an auction win.
local carried = {}
local function held(color, wanted, play)
    local player = Player[color]
    local n, found = 0, false
    if not player or not player.getHandObjects then return n end
    local seen = {}
    local function count(guid)
        if guid and guid ~= "" then
            if seen[guid] then return end
            seen[guid] = true
        end
        n = n + 1
    end
    for zone = 1, player.getHandCount() do
        for _, object in ipairs(player.getHandObjects(zone)) do
            if object.type == "Card" and counts(object.getGMNotes()) then
                count(object.getGUID())
                if wanted and object.getGUID() == wanted then found = true end
            elseif object.type == "Deck" then
                for _, entry in ipairs(object.getObjects()) do
                    if counts(entry.gm_notes) then
                        count(entry.guid)
                        if wanted and entry.guid == wanted then found = true end
                    end
                end
            end
        end
    end
    if play then
        local function privateCard(guid)
            if seen[guid] then return end
            local piece = Motion.find(guid)
            if piece and piece.type == "Card" and counts(piece.getGMNotes()) then count(guid) end
        end
        for _, item in ipairs(PlanPieces.list(play, color)) do
            if item.kind == "card" then privateCard(item.guid) end
        end
        for guid, owner in pairs(carried) do
            if owner == color then
                if inspected(getObjectFromGUID(guid)) or (play.handDrops and play.handDrops[guid] == owner) then
                    privateCard(guid)
                else
                    carried[guid] = nil
                end
            end
        end
    end
    return n, found
end

-- A drop can arrive before TTS has updated getZones(). Check where the card
-- landed as well as native hand membership. Two overlapping privacy zones
-- cannot name a recipient unambiguously.
local function handDropOwner(piece)
    local p, owner = piece.getPosition()
    for _, zone in ipairs(getObjects()) do
        if Tabletop.isHandOrHidden(zone) then
            local center, size = zone.getPosition(), zone.getScale()
            if math.abs(p.y - center.y) <= size.y/2 and Plan.covers(zone, p, 0) then
                local data = zone.getData()
                if owner or zone.getGMNotes() ~= "dz:private" or data.Name ~= "FogOfWarTrigger"
                    or data.FogReverseHiding or not data.FogColor then return end
                owner = data.FogColor
            end
        end
    end
    return owner
end

local handTransit = "dz:hand-drop"
local refreshHands

-- A native deal can finish after a reload. Resume watching the original
-- card, without issuing another deal or showing its face during the flight.
local function watchHandDrop(play, guid, owner, piece)
    local active = true
    local function finish()
        if not active or not play.handDrops or play.handDrops[guid] ~= owner then return end
        active = false
        play.handDrops[guid] = nil
        if not next(play.handDrops) then play.handDrops = nil end
        if carried[guid] == owner then
            carried[guid] = nil
            refreshHands(play)
        end
        if piece and not piece.isDestroyed() then piece.attachInvisibleHider(handTransit, false) end
    end
    if not piece then finish() return end
    Tabletop.shieldPiece(piece, handTransit, owner)
    local function check(frames)
        if not active or not play.handDrops or play.handDrops[guid] ~= owner then return end
        if piece.isDestroyed() then return finish() end
        for _, zone in ipairs(piece.getZones()) do
            if (zone.type == "Hand" or zone.type == "HandTrigger") and zone.getData().FogColor == owner then
                Tabletop.handPrivacy(zone, piece, true)
                return finish()
            end
        end
        local picked = piece.held_by_color and piece.held_by_color ~= ""
        if picked or (frames >= 120 and not (piece.isSmoothMoving and piece.isSmoothMoving())) then
            -- A stopped or interrupted native deal can leave a card on the
            -- public table. Conceal its face before removing the flight hider.
            if not piece.is_face_down and handDropOwner(piece) ~= owner then
                piece.setRotation({0, piece.getRotation().y, 180})
            end
            return finish()
        end
        Wait.frames(function() check(frames + 4) end, 4)
    end
    Wait.frames(function() check(4) end, 4)
    return finish
end

local function sendToHand(piece, play, owner, hand)
    local guid = piece.getGUID()
    -- A plan return stays in the count while it moves. An unrelated
    -- incoming card only consumes a slot once the hand accepts it.
    if hand and bidding(play) then carried[guid] = owner end
    play.handDrops = play.handDrops or {}
    play.handDrops[guid] = owner
    local finish = watchHandDrop(play, guid, owner, piece)
    if hand then
        -- Native deal can drive a card through the knobs before it reaches
        -- the hand. Move it while its plan collider is still a trigger.
        local p = hand.position
        piece.setRotation({0, (hand.rotation.y + 180) % 360, 0})
        piece.setPosition({p.x, p.y, p.z})
        PlanPieces.pick(play, piece, owner)
        return true
    end
    if piece.deal(1, owner) == false then finish() return false end
    return true
end

function Decks.handDrop(piece, play, color)
    if piece.isDestroyed() or piece.type ~= "Card" or not counts(piece.getGMNotes()) or not color then return false end
    local guid = piece.getGUID()
    if play.handDrops and play.handDrops[guid] then return true end
    if play.queue or not guid or guid == "" or piece.getLock() or piece.interactable == false
        or piece.spawning or piece.use_hands == false
        or (piece.held_by_color and piece.held_by_color ~= "") or not Seating.occupant(color)
        or PlanPieces.owner(play, piece) or (play.auction and play.auction.award and play.auction.award.lot == guid)
        then return false end
    local owner = handDropOwner(piece)
    if not owner then return false end
    local actor, recipient = false, false
    for _, seat in ipairs(seats) do
        if seat == color then actor = true end
        if seat == owner then recipient = true end
        local _, alreadyInHand = held(seat, guid)
        if alreadyInHand then return false end
    end
    local hand = Player[owner]
    if not actor or not recipient or not hand or not hand.getHandCount or hand.getHandCount() == 0 then return false end
    for _, zone in ipairs(piece.getZones()) do
        if zone.type == "Hand" or zone.type == "HandTrigger" then return false end
    end
    if not sendToHand(piece, play, owner) then return false end
    -- Moving the current lot by hand also needs to advance the auction.
    if play.auction and play.auction.current == guid then Decks.drop(piece, play, color) end
    return true
end

local function handLimit(play, color)
    return (play.auction.limits or {})[color] or 4
end

local moving, update, deal
local waitingCrests = {}

-- Only turn back crests that the auction flipped. A player may already
-- have opted out when their last hand slot filled.
local function sittingOut(play, seat, crest, full)
    if not crest then return false end
    local auction, id = play.auction, crest.getGUID()
    local automatic = auction.fullCrests and auction.fullCrests[seat] == id
    local down = flips[id] and flips[id].down
    if down == nil then down = crest.is_face_down end
    if not automatic and (down or not full) then return down end
    if automatic and down and full then return true end
    if crest.held_by_color and crest.held_by_color ~= "" then return full == true end
    if Motion.busy(crest) then
        -- A hand can change again before the previous flip or ring move lands.
        if not waitingCrests[id] then
            waitingCrests[id] = true
            local function retry()
                if not crest.isDestroyed() and Motion.busy(crest) then return Wait.frames(retry, 3) end
                waitingCrests[id] = nil
                if not crest.isDestroyed() then update(play) end
            end
            Wait.frames(retry, 3)
        end
        return full == true
    end
    auction.fullCrests = auction.fullCrests or {}
    auction.fullCrests[seat] = full and id or nil
    if not next(auction.fullCrests) then auction.fullCrests = nil end
    local sector = play.ring and play.ring[tonumber(seat)]
    local position = sector and Ring.snap(sector)
    if position and full then position[2] = position[2] + Ring.depth end
    local change = {down=full == true}
    flips[id] = change
    Motion.home(crest, position, {0, Ring.rotation(play, tonumber(seat)), full and 180 or 0}, function()
        if flips[id] == change then flips[id] = nil end
    end)
    return change.down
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
        if show then
            local color = seats[tonumber(seat)]
            station.held, station.limit = held(color, nil, play), handLimit(play, color)
            station.full = station.held >= station.limit
        end
        station.down = sittingOut(play, seat, station.faction, station.full)
        if not station.down and not station.full then
            active = active + 1
            bidders[tonumber(seat)] = station
        end
        if station.receive then Payments.caption(station.receive, play, seat) end
    end
    return found and active or #play.roster, bidders, stations
end

-- A freshly built deck has empty member GUIDs. CardID survives the first
-- draw. Once TTS assigns a GUID, it distinguishes copies of the same card.
local function faceAt(data, index)
    local card = data.ContainedObjects and data.ContainedObjects[index]
    return card and card.CardID or data.DeckIDs and data.DeckIDs[index]
end

local function cardsIn(pile)
    if not pile then return {} end
    local data = pile.getData()
    if pile.type == "Card" then return {{guid=pile.getGUID(), id=data.CardID}} end
    local result = {}
    for i, member in ipairs(pile.getObjects()) do
        local index = member.index and member.index+1 or i
        result[index] = {guid=member.guid, id=faceAt(data, index)}
    end
    return result
end

local function inOrder(pile, order, first, last)
    local cards = cardsIn(pile)
    first, last = first or 1, last or #order
    if #cards ~= last - first + 1 then return false end
    for i, actual in ipairs(cards) do
        local expected = order[first+i-1]
        if expected.guid and expected.guid ~= "" then
            if actual.guid ~= expected.guid then return false end
        elseif not expected.id or actual.id ~= expected.id then return false end
    end
    return true
end

local function recordPile(piece)
    if piece then return {guid=piece.getGUID(), cards=cardsIn(piece)} end
end

local function lotOrder(play, lot, waiting, draw)
    return {step=play.phaseStep, current=recordPile(lot),
        waiting=recordPile(waiting), treachery=recordPile(draw)}
end

local function matches(piece, record)
    if not record then return not piece end
    return canDraw(piece) and piece.getGUID() == record.guid and not Tabletop.inHandOrHidden(piece)
        and inOrder(piece, record.cards)
end

local function checkPiles(order, slots, except)
    for _, key in ipairs({"current", "waiting", "treachery"}) do
        if slots.conflicts[key] then return false end
        if key == except then
            if slots[key] then return false end
        elseif not matches(slots[key], order[key]) then return false end
    end
    return true
end

-- Stack the queue first, then the unsold lot. Hovering above the draw
-- puts a card on top, even when both source and destination are singletons.
local function returnUnsold(play)
    local auction, bid = play.auction, play.bidder
    if busy or not bid or not bid.unsold or not bid.lot then return end
    if inspected(getObjectFromGUID(bid.lot)) then return end
    local order = auction.order
    local function stop(message)
        busy, auction.returning, bid.unsold = false, nil, nil
        printToAll(message or "Check the treachery piles. Return the waiting cards to the deck, then put the unsold card on top.")
    end
    if not order or order.step ~= play.phaseStep or bid.lot ~= order.current.guid then return stop() end
    moving()
    local token = move
    -- Destruction cancels Motion.arc without running its arrival callback.
    Wait.frames(function()
        if token == move and auction.returning then stop() end
    end, 240)
    local function advance()
        local key = order.waiting and "waiting" or "current"
        local source = order[key]
        local target = wells.treachery
        local expected = {}
        for _, card in ipairs(source.cards) do expected[#expected+1] = card end
        for _, card in ipairs(order.treachery and order.treachery.cards or {}) do expected[#expected+1] = card end
        local checks = 0
        local function confirm()
            if token ~= move or not auction.returning then return end
            local slots = piles()
            local draw = slots.treachery
            -- TTS can report the consumed object alongside the merged
            -- deck for several frames. Wait without repeating putObject.
            if slots.conflicts.treachery or not draw or draw.spawning then
                checks = checks + 1
                if checks < 12 then return Wait.frames(confirm, 3) end
                return stop()
            end
            if slots[key] or not canDraw(draw) or not inOrder(draw, expected) then return stop() end
            order[key], order.treachery, auction.returning = nil, recordPile(draw), nil
            if key == "waiting" then return advance() end
            auction.current, auction.order, bid.lot, bid.unsold = nil, nil, nil, nil
            auction.closed, busy = play.phaseStep, false
            update(play)
        end
        local function stack()
            if token ~= move or not auction.returning then return end
            local piece = Motion.find(source.guid)
            local slots = piles(source.guid)
            if not matches(piece, source) then return stop() end
            if not checkPiles(order, slots, key) or order.step ~= play.phaseStep or play.bidder ~= bid then
                -- Someone changed the destination while this pile was in
                -- flight. Keep it clear of the replacement deck.
                local function holdClear()
                    piece.setLock(true)
                    piece.interactable = true
                    Motion.arc(piece, {-(inside+outside)/2, 4.5, row/2}, 0, 0.3, 0.3, function()
                        stop("Both treachery slots filled. Unlock the floating cards and return them by hand.")
                    end)
                end
                if slots[key] then return holdClear() end
                local well = wells[key]
                return Motion.arc(piece, {well.x, 0.96, well.z}, 0, 0.38, 0.84, function()
                    if piles(source.guid)[key] then return holdClear() end
                    stop()
                end)
            end
            local draw = slots.treachery
            if draw then
                -- A deck can receive a loose card at either end.
                local merged
                if draw.type == "Card" and piece.type == "Deck" then merged = piece.putObject(draw)
                else merged = draw.putObject(piece) end
                if not merged then return stop() end
            end
            Wait.frames(confirm, 3)
        end
        if auction.returning then
            -- Motion.restore lands a saved flight. A completed merge can
            -- also be saved before the new deck is visible by GUID.
            local piece = Motion.find(source.guid)
            if piece and wellAt(piece.getPosition()) == "treachery" and matches(piece, source) then return stack() end
            return confirm()
        end
        local slots = piles()
        if not checkPiles(order, slots) then return stop() end
        local piece, draw = slots[key], slots.treachery
        local y = draw and draw.getPosition().y + draw.getBoundsNormalized().size.y/2
            + piece.getBoundsNormalized().size.y/2 + 0.35 or 0.96
        auction.returning = key
        Motion.arc(piece, {target.x, y, target.z}, 0, 0.38, 0.84, stack)
    end
    advance()
end

update = function(play, action, color, value)
    local active, bidders, stations = participants(play)
    local auction = play.auction
    local show = bidding(play)
    if not show or auction.prepared ~= play.phaseStep then auction.prepared, auction.preparedLot = nil, nil end
    -- Hotkeys and containers can take a card without an onObjectDrop event.
    local ready, waiting, source
    if show then
        ready, waiting, source = current(play, color, action)
        if not ready and action ~= "crest" then action = action and "reset" end
    end
    local winner = Bidder.sync(play, show and bidders or nil, action, color, value, stations, update)
    Bidder.handoff(play, busy)
    if show then returnUnsold(play) end
    if show and not auction.prepared then BidPowers.hint(play, play.bidder) end
    local n = auction.count or math.max(0, active - (auction.fewer and 1 or 0))
    BidBoard.show(reserve, play, show and stations, busy, waiting, n, source)
    return n, winner
end

-- No scheduled closures survive a turn change. The countdown belongs to the
-- current bidder, pauses during physical transfers and persists across saves.
function Decks.tick(play, delta)
    if delta then Bidder.handoff(play, busy, delta) end
    local bid = play.bidder
    if not bid or not bid.turn or bid.paused or not bid.lot or not bid.seconds or not delta
        or busy or play.queue or not play.auction or play.auction.untimed
        or play.auction.prepared or play.auction.current ~= bid.lot or not bidding(play) then return end
    local lot = getObjectFromGUID(bid.lot)
    if not lot or (lot.resting == false and not inspected(lot)) then return end
    bid.seconds = bid.seconds - delta
    if bid.seconds <= 0.00001 then
        bid.seconds = 30
        update(play, "timeout", seats[bid.turn])
    else
        BidNeedle.time(bid.seconds)
    end
end

function Decks.observe(play, object, color, action)
    if bidding(play) and BidPeeks.observe(play, color, action, {object}, piles()) then
        update(play)
    end
end

-- Both meshes use the tiny collider below the felt. A card covers the
-- symbol completely and slides between slots without catching on the lip.
local function tray(well, current)
    local function layer(path, scale, height, image)
        local span = image and 0 or scale * 50
        return {
            Name = "Custom_Model", Locked = true, Tooltip = false, DragSelectable = false,
            Hands = false, Sticky = false, Grid = false, Snap = false,
            ColorDiffuse = not image and Pieces.tint(well.tint or wellTints.ink) or nil,
            CustomMesh = {
                MeshURL = Pieces.model(path), DiffuseURL = image,
                ColliderURL = Pieces.model("/obj/copperplate/collider.obj"),
                Convex = false, MaterialIndex = 3, TypeIndex = 4, CastShadows = false,
                CustomShader = {SpecularIntensity = 0, SpecularSharpness = 2, FresnelStrength = 0},
            },
            Transform = {posX = -span, posY = height, posZ = -span,
                rotX = 0, rotY = image and 0 or 180, rotZ = 0, scaleX = scale,
                scaleY = image and scale or 0.006, scaleZ = scale}
        }
    end
    local texture = "https://dune.zone/obj/wells/" .. (current and "lot" or "tray") .. ".png" .. mediaVersion
    return {
        Name = "BlockSquare", Locked = true, Tooltip = false, DragSelectable = false,
        Transform = {posX = well.x, posY = -0.5, posZ = well.z, rotX = 0, rotY = 0, rotZ = 0,
            scaleX = 1, scaleY = 1, scaleZ = 1},
        ChildObjects = {
            layer("/obj/wells/tray.obj", 0.01, 1, texture),
            layer("/obj/icon/" .. well.icon .. ".obj", 0.011, 0.96)
        }
    }
end

-- Both the original 3DText labels and the later lettered trays had
-- their origin 1.95 inches below the centre of the pile.
local oldWells = {
    treachery = {-17.52, 4.5}, spent = {-19.92, 4.5},
    current = {-17.52, 0}, waiting = {-19.92, 0},
    spice = {17.52, 4.5}, first = {17.52, 0}, second = {17.52, -4.5},
    storm = {19.92, 0}, used = {19.92, -4.5}
}

local function near(p, x, z)
    return p.x and p.z and (p.x - x)^2 + (p.z - z)^2 < 0.08^2
end

local function supply(tag)
    local key = (tag or ""):match("^dz:supply:([^|]+)")
    if key == "treachery" or key == "spice" or key == "storm" then return wells[key] end
end

function Decks.defer(play, data)
    local well = play.opening and supply(data.GMNotes)
    local t = data.Transform
    return well and not visible(well) and near({x=t.posX, z=t.posZ}, well.x, well.z)
end

local function publicDraw(piece)
    return canDraw(piece) and not Tabletop.inHandOrHidden(piece)
end

-- Only the pile that left the deal station gets a shuffle. Motion.restore
-- finishes interrupted flights before Decks.start reads the saved GUID.
local function landed(s)
    local id = s.shuffleOnArrival
    if not id then return end
    s.shuffleOnArrival = nil
    local deck, w = Motion.find(id), wells.treachery
    if publicDraw(deck) and deck.type == "Deck" and near(deck.getPosition(), w.x, w.z) then
        deck.shuffle()
    end
end

local function returnDraw(s, piece)
    if not publicDraw(piece) or piles().treachery then return end
    local w = wells.treachery
    local height = 0.52 + piece.getBoundsNormalized().size.y / 2
    piece.setRotation({0, 180, 180})
    s.shuffleOnArrival = piece.getGUID()
    -- Land with the other decks, before the last tray finishes sliding in.
    Motion.arc(piece, {w.x, height, w.z}, 0.06, 0.76, 1.8, function() landed(s) end)
end

-- A fresh pile descends onto the deal spot. A public pile from a legacy
-- save stays visible as it slides over from the draw slot.
local function centerDraw(object, spot)
    local w, hidden = wells.treachery, Motion.stowed(object)
    local function moveDraw()
        if not near(object.getPosition(), w.x, w.z) or not publicDraw(object) then return end
        centering = object
        if hidden then object.setPosition({spot[1], spot[2] + 0.95, spot[3]}) end
        Motion.home(object, spot, {0,180,180})
    end
    if hidden then Motion.unstow(object, true, moveDraw) else moveDraw() end
end

-- Let the slots slide out before either deck appears over the felt.
-- A save made during this delay still has the stowed deck and its height.
local function lowerDeck(object)
    local p = object.getPosition()
    object.setPosition({p.x, p.y + 0.95, p.z})
    Motion.arc(object, p, 0, 0.54, 0)
end

-- Spawn hidden supplies below the felt. A saved game may already have the
-- same shuffled decks on the table, so keep their identities and order.
local function supplies(play, animate)
    local s, draw, ambiguous = play.opening
    for _, data in ipairs(play.queue or {}) do
        if shown == "treachery" and data.GMNotes == treachery then
            local spot = Decks.dealSpot(play.opening, play.opening.fate and -1.38 or 0)
            data.Transform.posX, data.Transform.posZ = spot[1], spot[3]
        elseif Decks.defer(play, data) and data.Transform.posY >= 0 then
            data.Transform.posY = data.Transform.posY - 5
        end
    end
    for _, object in ipairs(getObjects()) do
        local well = supply(object.getGMNotes())
        if well and (not object.held_by_color or object.held_by_color == "") then
            local p = object.getPosition()
            if not visible(well) then
                if near(p, well.x, well.z) then Motion.stow(object) end
            elseif well == wells.treachery and s then
                -- Only move the draw pile between its two stations. Never
                -- gather hands, discards or cards set aside for a faction.
                local spot = Decks.dealSpot(s, s.fate and -1.38 or 0)
                if shown == "treachery" then
                    centerDraw(object, spot)
                else
                    Motion.unstow(object, true)
                    if s.centerDeal and near(p, spot[1], spot[3]) and not object.getLock() then
                        if draw then ambiguous = true end
                        draw = object
                    end
                end
            elseif animate and Time and Time.time and Motion.stowed(object) then
                Wait.time(function()
                    if not object.isDestroyed() then Motion.unstow(object, true, lowerDeck) end
                end, 0.30)
            else
                Motion.unstow(object, true)
            end
        end
    end
    if draw and not ambiguous then returnDraw(s, draw) end
    if s then s.centerDeal = shown == "treachery" or nil end
end

local function relocate(old, queue)
    -- A save during setup can contain a mix of queued, landing and settled decks.
    for _, piece in ipairs(queue or {}) do
        local tag, t = piece.GMNotes or "", piece.Transform
        local slot = tag:match("^dz:supply:([^|]+)")
        local from, p = old[slot], t and {x = t.posX, z = t.posZ}
        if p and from and near(p, from[1], from[2]) then
            t.posX, t.posZ = wells[slot].x, wells[slot].z
        elseif p and tag == "dz:case" and near(p, -19.92, -4.5) then
            t.posX, t.posZ = -inside, 2 * row
        end
    end
    for _, object in ipairs(getObjects()) do
        if not object.held_by_color or object.held_by_color == "" then
            local tag = object.getGMNotes()
            if queue and (card(object) or tag == "dz:case") then Motion.resumeSpawn(object) end
            local p = object.getPosition()
            if card(object) then
                for key, from in pairs(old) do
                    if near(p, from[1], from[2]) then
                        object.setPosition({wells[key].x, p.y, wells[key].z})
                        break
                    end
                end
            elseif tag == "dz:case" and near(p, -19.92, -4.5) then
                object.setPosition({-inside, p.y, 2 * row})
            end
        end
    end
end

-- Keep the slots outside the play area until their first use. A separate
-- tag keeps them out of deck and snap-point searches while they load.
local standby = "dz:preload:bay:"

local function placeBay(bay)
    local piece = bay.piece
    piece.setPosition(bay.target)
    piece.setInvisibleTo({})
    piece.setLock(true)
    piece.interactable = false
    piece.memo = ""
end

local function bays(play, animate, done)
    local existing, old, arriving = {}, {}, {}
    for _, object in ipairs(getObjects()) do
        local tag = object.getGMNotes() or ""
        local key = tag:match("^dz:bay:(.+)$") or tag:match("^" .. standby .. "(.+)$")
        local slot = key and (key:match("^tray:(.+)$") or key)
        local from = oldWells[slot]
        if from and near(object.getPosition(), from[1], from[2] - 1.95) then
            old[slot] = from
            object.destruct()
        elseif key == "count" or key == "auction" or tag:match("^dz:bidder:") then
            -- Saved tables may still have the two hammer controls and captions.
            object.destruct()
        elseif key == "lines" or wells[key] then
            object.destruct()
        elseif key then existing[key] = object end
    end
    if next(old) then relocate(old, play.queue) end
    local function part(key, data)
        local object, t = existing[key], data.Transform
        local bay = {key=key, target={t.posX, t.posY, t.posZ}}
        local covered = shown ~= "all"
        if not object then
            data.GMNotes = "dz:bay:" .. key
            data.DragSelectable, data.Snap, data.Grid, data.Sticky, data.Hands = false, false, false, false, false
            if covered or animate then
                data.GMNotes, data.Locked = standby .. key, true
                t.posX, t.posY, t.posZ = table.unpack(Motion.below)
            end
            object = spawnObjectData({data = data})
        end
        bay.piece = object
        if covered then
            object.setGMNotes(standby .. key)
            object.setLock(true)
            object.interactable = false
            Tabletop.onlyFor(object)
            object.setPosition(Motion.below)
            return
        end
        if object.getGMNotes() == standby .. key or object.memo == "dz:placing" then
            -- The well defines the final pose even if a save interrupted
            -- the slide before the piece was assigned a GUID.
            object.setGMNotes("dz:bay:" .. key)
            if animate then
                object.memo = "dz:placing"
                object.setLock(true)
                object.interactable = false
                Tabletop.onlyFor(object)
                -- Inner slots lead each row, keeping the colliders below the felt.
                local x, _, z = table.unpack(bay.target)
                bay.delay = (2 - z/row)*0.07 + (math.abs(x) == outside and 0.09 or 0)
                bay.dx = x > 0 and -0.65 or 0.65
                bay.dy = key:match("^tray:") and -0.055 or 0
                arriving[#arriving+1] = bay
            else
                placeBay(bay)
            end
        else
            object.interactable = false
        end
        return object
    end
    for key, w in pairs(wells) do
        local anchor = part("tray:" .. key, tray(w, key == "current"))
        if key == "reserve" then reserve = anchor end
    end
    Motion.reveal(arriving, 0.56, function()
        for _, bay in ipairs(arriving) do
            if not bay.piece.isDestroyed() then placeBay(bay) end
        end
        done()
    end, function()
        supplies(play, animate)
        if shown == "all" then Wait.frames(function() update(play) end, 2)
        else Bidder.sync(play) end
    end)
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

moving = function(frames)
    move = move + 1
    busy = true
    if not frames then return end
    local id = move
    Wait.frames(function() if id == move then busy = false end end, frames)
end

local function automated(play)
    return play.auction.count ~= 0 and bidding(play)
end

local function setCount(play, color, count, fewer)
    if not Player[color] or not Player[color].host then return end
    if busy or play.queue then return printToColor("Wait for the cards to land.", color) end
    -- Invalidate pending drops in both directions. A manual removal
    -- must not advance the queue if Auto is selected a frame later.
    if (count == 0) ~= (play.auction.count == 0) then move = move + 1 end
    play.auction.count, play.auction.fewer = count, fewer
    update(play)
end

local function checkAuction()
    busy = false
    printToAll("Check the face-down treachery piles before continuing the auction.")
end

local function offer(play, pile)
    if not bidding(play) or closed(play) or not canDraw(pile) then return end
    local auction, slots = play.auction, piles()
    local previous = auction.order
    if slots.current or slots.conflicts.waiting or slots.conflicts.treachery
        or Tabletop.inHandOrHidden(pile) then return checkAuction() end
    if previous and previous.step == play.phaseStep and not checkPiles(previous, slots, "current") then
        return checkAuction()
    end
    local source, cards = wellAt(pile.getPosition()), cardsIn(pile)
    if source ~= "waiting" and source ~= "treachery" then return checkAuction() end
    local draw = source == "waiting" and recordPile(slots.treachery) or nil
    moving(240)
    local token, elapsed, landed = move
    -- Keep the phase control blocked through the deal and its settling
    -- interval, even if a nearby card finishes moving in a few frames.
    local function ready()
        if token ~= move or not elapsed or not landed then return end
        busy = false
        update(play)
    end
    Wait.frames(function() elapsed = true ready() end, 24)
    local function deliver(piece)
        if token ~= move then return end
        -- In the takeObject callback TTS hasn't updated is_face_down yet.
        -- Move the extracted card away from its deck before gravity restacks it.
        if not bidding(play) or piece.isDestroyed() or piece.getLock() or not card(piece)
            or not counts(piece.getGMNotes()) then return checkAuction() end
        piece.setRotation({0, 180, 180})
        -- Motion.restore lands this card without running the callback.
        -- The other card in a two-card pile may just have gained a GUID.
        local function orderAt(now)
            if now.conflicts.waiting or now.conflicts.treachery or not inOrder(piece, cards, 1, 1)
                or not inOrder(now[source], cards, 2) then return end
            if source == "waiting" and not matches(now.treachery, draw) then return end
            if source == "treachery" and now.waiting then return end
            return lotOrder(play, piece, now.waiting, now.treachery)
        end
        auction.order, auction.flight = nil, orderAt(piles(piece.getGUID()))
        Motion.arc(piece, position("current"), 0, 0.32, 0.55, function()
            local now = piles()
            auction.flight = nil
            if not canDraw(piece) or now.conflicts.current or not now.current or now.current.getGUID() ~= piece.getGUID()
                or now.conflicts.waiting or now.conflicts.treachery then return checkAuction() end
            auction.order = orderAt(now)
            landed, auction.current = true, piece.getGUID()
            ready()
        end)
    end
    if pile.type == "Card" then return deliver(pile) end
    local p = pile.getPosition()
    pile.takeObject({index=0, position={p.x, p.y + pile.getBoundsNormalized().size.y/2 + 0.14, p.z},
        rotation={0,180,180}, smooth=false, callback_function=deliver})
end

-- Some newly built decks assign a GUID only after extraction. In that case
-- distinguish the new card from copies of its face already in the hand.
local function bonusCopies(owner, top)
    local player, matching = Player[owner], {}
    local function consider(guid, id)
        if not guid or guid == "" then return end
        if top.guid and top.guid ~= "" then
            if guid == top.guid then matching[guid] = true end
        elseif top.id and top.id == id then matching[guid] = true end
    end
    for zone = 1, player.getHandCount() do
        for _, piece in ipairs(player.getHandObjects(zone)) do
            if piece.type == "Card" and counts(piece.getGMNotes()) then
                consider(piece.getGUID(), piece.getData().CardID)
            elseif piece.type == "Deck" then
                local data = piece.getData()
                for i, member in ipairs(piece.getObjects()) do
                    if counts(member.gm_notes or member.GMNotes) then
                        consider(member.guid, faceAt(data, member.index and member.index+1 or i))
                    end
                end
            end
        end
    end
    return matching
end

local function receivedBonus(award, top)
    for guid in pairs(bonusCopies(award.owner, top)) do
        if not award.before[guid] then return true end
    end
    return false
end

local function canBonus(play, owner, slots, count, needed)
    local draw, order = slots.treachery, play.auction.order
    -- A native deck reports use_hands=false even when its cards can be dealt.
    if not draw or draw.resting == false or (draw.type == "Card" and draw.use_hands == false) then return false end
    return BidPowers.bonus(play, play.bidder) and seats[play.bidder.high] == owner
        and count + needed <= handLimit(play, owner) and checkPiles(order, slots, needed == 1 and "current" or nil)
end

-- A saved transfer can finish but must never deal twice. Wait for this exact
-- card in the winner's hand before touching the pile that was set aside.
local function awaitHand(play, award)
    local tries = 0
    local function check()
        if play.auction.award ~= award then return end
        local count, received = held(award.owner, award.lot, play)
        local slots = received and piles()
        local pile = slots and slots.waiting
        -- Native hand membership can change before the card finishes moving.
        local departing = slots and slots.current and slots.current.getGUID() == award.lot
        local settling = pile and pile.getGUID() == award.waiting and pile.resting == false
        tries = tries + 1
        if tries < 20 and (not received or departing or settling) then return Wait.frames(check, 6) end
        local payment = play.auction.payment
        if received and not departing and payment and payment.step == award.step and payment.lot == award.lot then
            play.auction.payment = nil
        end
        if received and award.bonus and play.phaseStep == award.step and bidding(play) then
            local order, draw = play.auction.order, slots.treachery
            local cards = order and order.treachery and order.treachery.cards
            if award.bonus == "requested" then
                -- Recheck after the auction card arrives. The player can fill
                -- their last slot or another player can move the draw pile.
                if not departing and not settling and canBonus(play, award.owner, slots, count, 1) then
                    award.before = bonusCopies(award.owner, cards[1])
                    award.bonus = "sent"
                    tries = 0
                    draw.deal(1, award.owner)
                    return Wait.frames(check, 6)
                end
                Tabletop.notify("Check your hand and the draw pile. No bonus card was dealt.", award.owner)
            elseif cards and not slots.conflicts.treachery and (not draw or publicDraw(draw) and draw.resting ~= false)
                and inOrder(draw, cards, 2) and award.before and receivedBonus(award, cards[1]) then
                order.treachery = recordPile(draw)
            elseif tries < 20 then
                return Wait.frames(check, 6)
            else
                busy, play.auction.award, play.auction.current = false, nil, nil
                printToAll("Check the bonus card and draw pile. The host can switch to Manual in Options.")
                return update(play)
            end
        end
        busy, play.auction.award = false, nil
        if not received then
            printToAll("Check the winner's hand before offering the next card.")
        elseif play.phaseStep == award.step and bidding(play) then
            play.auction.current = nil
            if not automated(play) then return update(play) end
            if not slots.current and not slots.conflicts.waiting and pile and not settling
                and pile.getGUID() == award.waiting and pile.getQuantity() == award.size and canDraw(pile) then
                offer(play, pile)
            elseif award.waiting then
                printToAll("Check the set-aside cards. Once the bidding space clears, the host can offer the next card from the centre dial.")
            end
        end
        update(play)
    end
    Wait.frames(check, 6)
end

function Decks.setup(play, initial, done)
    local nextStage = Decks.stage(play)
    if not initial and shown == nextStage then
        if done then done() end
        return
    end
    shown = nextStage
    if initial and play.opening then landed(play.opening) end
    bays(play, not initial and shown == "all", function()
        if done then done() end
    end)
end

local resumeSplit, resumeRefill

function Decks.start(play)
    carried = {}
    for guid, owner in pairs(play.handDrops or {}) do
        watchHandDrop(play, guid, owner, Motion.find(guid))
    end
    play.auction = play.auction or {}
    busy, pending = play.auction.award ~= nil, false
    Decks.setup(play, true)
    if busy then awaitHand(play, play.auction.award)
    elseif play.auction.returning then returnUnsold(play)
    elseif play.auction.refill then resumeRefill(play)
    elseif play.auction.split then resumeSplit(play)
    elseif play.auction.flight then
        local flight, slots = play.auction.flight, piles()
        play.auction.flight = nil
        if play.queue or not bidding(play) or closed(play) or flight.step ~= play.phaseStep
            or not checkPiles(flight, slots) then return checkAuction() end
        if flight.current then
            play.auction.order, play.auction.current = flight, flight.current.guid
        else
            offer(play, slots.waiting)
        end
    end
end

local function awardCard(play, owner, color, bonus)
    if busy or play.queue or not bidding(play) then return end
    local player = Player[owner]
    if not player or not player.getHandObjects or player.getHandCount() == 0 then
        return printToColor("Check the winner's hand zone before taking the card.", color)
    end
    local count, received = held(owner, play.bidder.lot, play)
    if received or count >= handLimit(play, owner) then
        return printToColor("Check the winning hand before taking the card.", color)
    end
    local slots = piles()
    local lot, waiting = slots.current, automated(play) and slots.waiting or nil
    if slots.conflicts.current or (automated(play) and (slots.conflicts.waiting or slots.conflicts.treachery))
        or not canDraw(lot) or lot.type ~= "Card" or lot.getGUID() ~= play.bidder.lot
        or lot.resting == false or lot.use_hands == false
        or (waiting and (not canDraw(waiting) or waiting.resting == false)) then
        return printToColor("Check the face-down treachery piles before taking the card.", color)
    end
    if bonus and not canBonus(play, owner, slots, count, 2) then
        return printToColor("Check the draw pile and your hand limit, or use Take without the bonus.", color)
    end
    local award = {owner = owner, lot = lot.getGUID(), step = play.phaseStep, bonus = bonus and "requested" or nil,
        waiting = waiting and waiting.getGUID(), size = waiting and waiting.getQuantity()}
    moving()
    play.auction.award = award
    awaitHand(play, award)
    lot.deal(1, owner)
    update(play)
end

local function option(play, color, id)
    local command = BidJournal.takeOption(play, color, id)
    if not command or command == "dismiss" or not Player[color].host then return end
    local auction = play.auction
    if command == "manual" then return setCount(play, color, 0) end
    if command == "auto" or command == "fewer" then
        return setCount(play, color, nil, command == "fewer" or nil)
    end
    if command == "timed" or command == "untimed" then
        local untimed = command == "untimed"
        if untimed == (auction.untimed == true) then return end
        auction.untimed = untimed
        if play.bidder then play.bidder.seconds = 30 end
        return update(play)
    end
    if auction.prepared then return end
    local card = getObjectFromGUID(auction.current)
    if not card or (card.held_by_color and card.held_by_color ~= "") then
        return printToColor("Return the card to its slot first.", color)
    end
    update(play, "moderate", color, command)
end

function Decks.choose(play, color, id)
    if busy or play.queue or not play.auction or not bidding(play) then return end
    if id and id:match("^bidOption") then return option(play, color, id) end
    local action = BidBoard.action(id, play.bidder)
    if not action then return end
    if action == "options" then return BidModerator.open(play, color) end
    if action == "layout" or action == "start" or action == "auto" or type(action) == "table" and action.count then
        if not Player[color] or not Player[color].host then
            return printToColor("Only the host can set up bidding.", color)
        end
        if action == "auto" then return setCount(play, color, nil) end
        if action == "layout" then return deal(play) end
        if action == "start" then
            local bid, slots, auction = play.bidder, piles(), play.auction
            if auction.prepared ~= play.phaseStep or not bid or not bid.turn then return end
            if slots.conflicts.current or not publicDraw(slots.current) or slots.current.resting == false
                or slots.current.getGUID() ~= auction.preparedLot or bid.lot ~= auction.preparedLot then
                return printToColor("Return the first card to its slot before starting.", color)
            end
            local opener = bid.turn
            update(play)
            if bid ~= play.bidder or bid.turn ~= opener then return end
            -- Bind a hand-placed lot to the piles the host approved. Never
            -- replace an existing deal record with a rearranged queue.
            local order = auction.order
            if auction.count == 0 and (not order or order.step ~= play.phaseStep or not order.current
                or order.current.guid ~= bid.lot) then
                auction.order = nil
                if not slots.conflicts.waiting and not slots.conflicts.treachery
                    and (not slots.waiting or publicDraw(slots.waiting))
                    and (not slots.treachery or publicDraw(slots.treachery)) then
                    auction.order = lotOrder(play, slots.current, slots.waiting, slots.treachery)
                end
            end
            auction.prepared, auction.preparedLot = nil, nil
            return update(play, "start", color)
        end
        return setCount(play, color, math.max(1, math.min(#available, action.count)))
    end
    if play.auction.prepared and type(action) ~= "number" then return end
    if type(action) == "number" then
        update(play, "opener", color, action)
    elseif action == "amount" then
        local bid, actor = play.bidder, Player[color]
        local owner = seats[bid.turn]
        if not actor or not bid.turn or color ~= owner and not (actor.host and Player[owner] and not Player[owner].seated) then
            return printToColor("Wait for your turn to bid.", color)
        end
        local minimum = (bid.start or bid).amount + 1
        if minimum > Bidder.maximum then return printToColor("The bid has reached the limit.", color) end
        actor.showInputDialog("Bid at least " .. minimum .. " spice", tostring(math.min(bid.amount + 1, Bidder.maximum)), function(value, sender)
            if sender ~= color or busy or play.queue or not bidding(play)
                or BidBoard.action(id, play.bidder) ~= "amount" then return end
            local amount = tonumber(value)
            if not amount or amount < minimum or amount % 1 ~= 0 or amount > Bidder.maximum then
                return printToColor("Choose a whole number from " .. minimum .. " to " .. Bidder.maximum .. ".", color)
            end
            update(play, "type", color, amount)
        end)
    elseif action == "pay" then
        update(play, "pay", color)
    elseif type(action) == "table" and action.payee then
        update(play, "pay", color, action.payee)
    elseif action == "raise" or action == "lower" then
        update(play, "adjust", color, action == "raise" and 1 or -1)
    else
        local _, winner = update(play, "finish", color)
        if winner then awardCard(play, winner, color, action == "bonus") end
    end
end

local function queueAuction(play, split, deck, rest)
    play.auction.split = nil
    if not publicDraw(deck) or (split and not publicDraw(rest)) then return checkAuction() end
    if rest then
        -- Equal halves can arrive in either order. The original top cards
        -- belong in the waiting slot, including on a resumed deal.
        local cards, count = split.cards, split.count
        if not inOrder(deck, cards, 1, count) then deck, rest = rest, deck end
        if not inOrder(deck, cards, 1, count) or not inOrder(rest, cards, count+1) then return checkAuction() end
        if rest.type == "Card" and deck.getGUID() ~= split.guid then return checkAuction() end
    end
    play.auction.flight = {step=play.phaseStep, waiting=recordPile(deck), treachery=recordPile(rest)}
    if rest then
        rest.setRotation({0,180,180})
        Motion.arc(rest, position("treachery"), 0, 0.24, 0.08)
    end
    deck.setRotation({0,180,180})
    Motion.arc(deck, position("waiting"), 0, 0.44, 0.88, function()
        local flight = play.auction.flight
        play.auction.flight = nil
        if not checkPiles(flight, piles()) then return checkAuction() end
        offer(play, deck)
    end)
end

-- TTS can cut only if both resulting stacks are decks.
local function open(play, draw, count)
    local quantity = math.max(1, draw.getQuantity())
    if quantity < count then printToAll("Only " .. quantity .. " treachery cards remain.") end
    play.auction.order, play.auction.flight = nil, nil
    if Tabletop.inHandOrHidden(draw) then return checkAuction() end
    if count == 1 or quantity == 1 then return offer(play, draw) end
    count = math.min(count, quantity)
    moving(240)
    if count == quantity then return queueAuction(play, nil, draw) end
    local split = recordPile(draw)
    split.step, split.count = play.phaseStep, count
    play.auction.split = split
    if count == quantity - 1 then
        -- Leave the bottom card in the draw slot while its deck lifts away.
        local p = draw.getPosition()
        draw.takeObject({index=quantity-1, position={p.x, p.y + 0.55, p.z},
            rotation={0,180,180}, smooth=false, callback_function=function(last)
                Wait.frames(function() queueAuction(play, split, draw, last) end, 2)
            end})
        return
    end
    -- On a face-down deck TTS counts the cards left below the cut.
    -- Its takeObject indices, in contrast, start at the top.
    local halves = draw.cut(quantity - count)
    Wait.frames(function()
        queueAuction(play, split, halves and halves[2], halves and halves[1])
    end, 2)
end

-- A save can catch a native cut before either Lua callback runs. Let the
-- old deck disappear before deciding whether the cut still needs to run.
resumeSplit = function(play)
    local split, frames = play.auction.split, 0
    moving(240)
    local function reconcile()
        if play.auction.split ~= split then return end
        frames = frames + 2
        local slots = piles()
        local draw = slots.treachery
        if not play.queue and automated(play) and not closed(play) and split.step == play.phaseStep
            and not slots.waiting and not slots.current then
            if slots.conflicts.treachery then
                local other = piles(draw.getGUID())
                if not other.conflicts.treachery and other.treachery and not draw.spawning
                    and not other.treachery.spawning then
                    return queueAuction(play, split, draw, other.treachery)
                end
            elseif frames >= 8 and draw and not draw.spawning and matches(draw, split) then
                return open(play, draw, split.count)
            end
            if frames < 30 then return Wait.frames(reconcile, 2) end
        end
        play.auction.split = nil
        checkAuction()
    end
    Wait.frames(reconcile, 2)
end

-- The discards can change order when TTS turns them over and shuffles.
-- Count duplicate faces separately, including cards without assigned GUIDs.
local function sameCards(pile, record)
    if not publicDraw(pile) or pile.getGUID() ~= record.guid then return false end
    local cards = cardsIn(pile)
    if #cards ~= #record.cards then return false end
    local seen = {}
    for _, card in ipairs(record.cards) do
        local id = card.guid and card.guid ~= "" and card.guid or card.id
        if not id then return false end
        seen[id] = (seen[id] or 0) + 1
    end
    for _, card in ipairs(cards) do
        -- TTS can assign a missing member GUID during the shuffle. Only a
        -- card that started without one can be matched by printed face.
        local id = seen[card.guid] and card.guid or card.id
        if not seen[id] or seen[id] == 0 then return false end
        seen[id] = seen[id] - 1
    end
    return true
end

-- Save the shuffle separately from the merge. Reloading must never shuffle a
-- second time or put the same cards under a replacement draw pile.
resumeRefill = function(play)
    local auction, refill = play.auction, play.auction.refill
    moving()
    local pending = 0
    local function stop()
        auction.refill = nil
        checkAuction()
    end
    local function retry(check)
        pending = pending + 1
        if pending < 20 then return Wait.frames(check, 3) end
        return stop()
    end
    local function unsettled(piece)
        return piece and (piece.spawning or piece.resting == false)
    end
    local function check()
        if auction.refill ~= refill then return end
        local slots = piles()
        if play.queue or not automated(play) or closed(play) or refill.step ~= play.phaseStep
            or slots.current or slots.waiting then return stop() end
        local draw, spent = slots.treachery, slots.spent
        -- A reload can restore a pile's GUID and contents before physics
        -- finishes moving it. Wait before either merging or drawing.
        if unsettled(draw) or unsettled(spent) then return retry(check) end
        if refill.order then
            -- A merged deck can share the draw slot with a consumed piece
            -- for a few frames. Only verify the order, never repeat the merge.
            if not spent and not slots.conflicts.treachery and draw
                and publicDraw(draw) and inOrder(draw, refill.order) then
                auction.refill, busy = nil, false
                return open(play, draw, refill.count)
            end
            return retry(check)
        end
        if slots.conflicts.spent or slots.conflicts.treachery or not matches(draw, refill.draw)
            or not sameCards(spent, refill.spent) then return stop() end
        refill.order = cardsIn(draw)
        for _, card in ipairs(cardsIn(spent)) do refill.order[#refill.order+1] = card end
        -- Native putObject uses relative height to choose top or bottom.
        -- Keep the old draw higher, even when either pile is a single card.
        if draw then
            local p = position("treachery")
            p[2] = p[2] + (draw.getBoundsNormalized().size.y + spent.getBoundsNormalized().size.y)/2 + 0.3
            draw.setPosition(p)
        end
        spent.setPosition(position("treachery"))
        if draw then
            local merged
            if spent.type == "Card" and draw.type == "Deck" then merged = draw.putObject(spent)
            else merged = spent.putObject(draw) end
            if not merged then return stop() end
        end
        Wait.frames(check, 4)
    end
    Wait.frames(check, 6)
end

-- Accept a stack on the hammer, with an optional loose card beside it.
-- Cross at different heights and save the destinations before either moves.
local function stageStack(play, slots)
    local auction, stack, loose = play.auction, slots.current, slots.waiting
    if not publicDraw(stack) or stack.resting == false or stack.spawning
        or (loose and (loose.type ~= "Card" or not publicDraw(loose) or loose.resting == false or loose.spawning))
        or (slots.treachery and not publicDraw(slots.treachery)) then
        return printToAll("Place a single face-down treachery card beside the stack or leave that space clear.")
    end
    auction.closed, auction.prepared, auction.preparedLot, auction.order = nil, play.phaseStep, nil, nil
    moving(240)
    local flight = lotOrder(play, loose, stack, slots.treachery)
    auction.flight = flight
    if loose then Motion.arc(loose, position("current"), 0, 0.38, 1.6) end
    Motion.arc(stack, position("waiting"), 0, 0.44, 0.2, function()
        if auction.flight ~= flight then return end
        auction.flight = nil
        if not checkPiles(flight, piles()) then return checkAuction() end
        if not loose then return offer(play, stack) end
        auction.order, busy = flight, false
        update(play)
    end)
end

-- Only a deliberate host click may move the draw pile. Loading a save or
-- revisiting Bidding restores the same lot without cutting the deck again.
deal = function(play)
    if busy or play.queue or not bidding(play) or (automated(play) and play.auction.preparedLot) then return end
    local slots = piles()
    if slots.conflicts.waiting or slots.conflicts.treachery or slots.conflicts.current then
        return printToAll("Stack each pile before dealing.")
    end
    local auction = play.auction
    if slots.current then
        if auction.count == 0 and slots.current.type == "Deck" then return stageStack(play, slots) end
        if slots.current.type ~= "Card" or not publicDraw(slots.current) then
            return printToAll("Place one face-down treachery card on the hammer.")
        end
        if closed(play) or auction.count == 0 then
            auction.closed, auction.prepared = nil, play.phaseStep
            auction.preparedLot = slots.current.getGUID()
        end
        return update(play)
    end
    if auction.count == 0 then
        -- Only this explicit host click draws a card in Manual. Never
        -- split a pile, reshuffle discards or advance after a sale.
        local source = slots.waiting or slots.treachery
        if not publicDraw(source) or source.resting == false or source.spawning then
            return printToAll("Place one face-down treachery card on the hammer.")
        end
        auction.closed, auction.prepared, auction.preparedLot, auction.order = nil, play.phaseStep, nil, nil
        return offer(play, source)
    end
    if slots.waiting then
        if not publicDraw(slots.waiting) then return printToAll("Set aside only face-down treachery cards.") end
        auction.closed, auction.prepared = nil, play.phaseStep
        return offer(play, slots.waiting)
    end
    local count = (update(play))
    if count == 0 then return end
    local draw, spent = slots.treachery, slots.spent
    if (draw and not publicDraw(draw)) or (not draw and not spent) then
        printToAll("Place the treachery deck face down in its slot, then click Lay out cards.")
        return
    end
    local refill = spent and (not draw or math.max(1, draw.getQuantity()) < count)
    if refill and (slots.conflicts.spent or not canDraw(spent, true) or Tabletop.inHandOrHidden(spent)
        or spent.resting == false or spent.spawning or draw and (draw.resting == false or draw.spawning)) then
        return printToAll("Check the treachery discards, then click Lay out cards.")
    end
    auction.closed, auction.prepared = nil, play.phaseStep
    if refill then
        play.auction.refill = {draw=recordPile(draw), spent=recordPile(spent), step=play.phaseStep, count=count}
        spent.setRotation({0, 180, 180})
        if spent.type == "Deck" then spent.shuffle() end
        return resumeRefill(play)
    end
    open(play, draw, count)
end

function Decks.dealing()
    return busy or (shown == "treachery" and centering and not centering.isDestroyed() and Motion.busy(centering))
end

function Decks.tryRotate(object, flip, oldFlip, play, color)
    local auto = play.auction and play.auction.fullCrests
    local seat = flip ~= oldFlip and auto and (object.getGMNotes() or ""):match("^dz:faction:(%d+)$")
    if seat and auto[seat] == object.getGUID() then
        printToColor("This crest turns back when the faction has room for a card.", color)
        return false
    end
    return true
end

function Decks.phase(play)
    if not bidding(play) then carried = {} end
    if not play.auction then return end
    update(play)
end

refreshHands = function(play)
    if not play.auction or play.auction.award or pending or not bidding(play) then return end
    pending = true
    local function refresh()
        if busy then return Wait.frames(refresh, 4) end
        pending = false
        if bidding(play) then update(play) end
    end
    Wait.frames(refresh, 3)
end

function Decks.manualPayment(play, payer)
    if Bidder.manual(play, payer) then refreshHands(play) end
end

function Decks.cancelPayment(play)
    if Bidder.cancel(play) then refreshHands(play) end
end

-- Dragging between the hand and wheel must neither expose a draft nor
-- give a full faction a temporary turn. The drop chooses the destination.
function Decks.liftCard(play, object, owner)
    if not bidding(play) or object.type ~= "Card" or not counts(object.getGMNotes()) then return end
    local guid = object.getGUID()
    if guid and guid ~= "" then carried[guid] = owner end
end

function Decks.releaseCard(play, object, planChanged)
    if object.type == "Card" and (planChanged or carried[object.getGUID()]) then refreshHands(play) end
end

function Decks.handChange(zone, object, play, leaving)
    if not bidding(play) or not card(object) then return end
    if zone.type ~= "Hand" and zone.type ~= "HandTrigger" and zone.getGMNotes() ~= "dz:hand" then return end
    if leaving and inspected(object) then
        Decks.liftCard(play, object, zone.getData().FogColor)
    elseif object.getGUID() then
        carried[object.getGUID()] = nil
    end
    refreshHands(play)
end

function Decks.number(object, color, number, play)
    if object.type == "Card" then
        if play.handDrops and play.handDrops[object.getGUID()] then return true end
        local owner = (PlanPieces.owner(play, object))
        if owner then
            if number == 1 and PlanPieces.canPick(play, owner, color) and not object.getLock()
                and object.interactable ~= false then
                local hand = object.use_hands ~= false and Player[owner].getHandCount() > 0
                    and Player[owner].getHandTransform(1)
                if hand then sendToHand(object, play, owner, hand)
                else Tabletop.notify("This card can't go into your hand. Pick it up to remove it.", owner) end
            end
            return true
        end
    end
end

function Decks.rotate(object, flip, oldFlip, play)
    if (object.getGMNotes() or ""):match("^dz:faction:%d+$") then
        if flip ~= oldFlip and bidding(play) then
            -- TTS reports the requested face before the crest finishes turning.
            local id, change = object.getGUID(), {down = flip % 360 == 180}
            flips[id] = change
            update(play, "crest")
            Wait.frames(function()
                if flips[id] ~= change then return end
                flips[id] = nil
                update(play)
            end, 22)
        else
            Wait.frames(function() update(play) end, flip == oldFlip and 1 or 22)
        end
    end
end

function Decks.drop(object, play, color)
    if not play.auction then return end
    if (play.auction.fullCrests or bidding(play)) and (object.getGMNotes() or ""):match("^dz:faction:%d+$") then
        Wait.frames(function() update(play) end, 1)
        return
    end
    if not card(object) then return end
    if play.auction.award and object.getGUID() == play.auction.award.lot then return end
    local p = object.getPosition()
    local slot = wellAt(p)
    if bidding(play) and play.bidder and play.bidder.unsold and play.bidder.lot == object.getGUID() then
        -- The last pass may have happened while someone held this card.
        -- A release away from its well isn't a purchase of the next lot.
        if piles(object.getGUID()).current then return update(play) end
        slot = "current"
    end
    if slot then
        local w = wells[slot]
        object.setPosition({w.x, p.y, w.z})
        object.setRotation({0, 180, object.is_face_down and 180 or 0})
    end
    if not bidding(play) then return end
    if slot == "current" or play.auction.prepared or (not automated(play) and slot == "waiting") then
        Wait.frames(function()
            if bidding(play) then update(play) end
        end, 8)
    elseif object.getGUID() == play.auction.current then
        local id = move
        play.auction.current = nil
        Wait.frames(function()
            if id ~= move or not bidding(play) or play.auction.award then return end
            local slots = piles()
            if automated(play) and not slots.conflicts.waiting and not slots.current and not slot then offer(play, slots.waiting) end
            update(play)
        end, 10)
    end
end

return Decks
