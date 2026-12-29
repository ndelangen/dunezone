local Bidder = {maximum = 999}
local x, z = -13.9, -13.9
local offsets = {coin = 0, turn = 1.31, high = -1.10, hint = -1.54}
local gold, mint = Pieces.tint("#F5C572"), Pieces.tint("#87DFD6")
local parts, armed, pointed, choosing
local paying = {}

local function findParts()
    parts = {}
    for _, piece in ipairs(getObjects()) do
        local key = (piece.getGMNotes() or ""):match("^dz:bidder:(.+)$")
        if offsets[key] then
            piece.interactable = key == "coin"
            -- Bring saved hammers and their captions outside the faction ring.
            if not piece.held_by_color or piece.held_by_color == "" then
                local d = offsets[key] / math.sqrt(2)
                piece.setPosition({x + d, key == "coin" and 0.67 or 0.54, z + d})
            end
            parts[key] = piece
        end
    end
end

local function part(key, color, size)
    if parts[key] and not parts[key].isDestroyed() then return parts[key] end
    local dial = key == "coin"
    local d = offsets[key] / math.sqrt(2)
    local piece = spawnObjectData({data = {
        Name = dial and "backgammon_piece_white" or "3DText", GMNotes = "dz:bidder:" .. key,
        Locked = not dial, DragSelectable = false, Snap = false, Grid = false, Hands = false,
        Sticky = false, Tooltip = dial, HideWhenFaceDown = false, ColorDiffuse = color,
        Text = size and {Text = "", colorstate = color, fontSize = size},
        Transform = {posX = x + d, posY = dial and 0.67 or 0.54, posZ = z + d,
            rotX = dial and 0 or 90, rotY = 45, rotZ = 0,
            scaleX = dial and 1.8 or 1, scaleY = dial and 1.18 or 1, scaleZ = dial and 1.8 or 1}
    }})
    piece.interactable = dial
    parts[key] = piece
    if dial then
        Wait.frames(function()
            if not piece.isDestroyed() then
                Pieces.relief(piece, "/vector/icon/hammer.svg", 1.13, 0.13, gold)
            end
        end, 2)
    end
    return piece
end

function Bidder.owns(object)
    return parts and parts.coin and not parts.coin.isDestroyed() and object.getGUID() == parts.coin.getGUID()
end

function Bidder.menu(play, bid, busy, update)
    if parts and parts.coin and not parts.coin.isDestroyed() then
        BidModerator.menu(parts.coin, play, bid, busy, update)
    end
end

local function open(lot, first)
    return {lot = lot, opener = first, turn = first, amount = 0, passed = {}, offers = {}, seconds = 30}
end

local function pointAt(station, raised)
    local crest = station and station.faction
    if pointed and pointed ~= crest and not pointed.isDestroyed() then pointed.highlightOff() end
    pointed = crest
    if crest then crest.highlightOn(raised and gold or mint) end
end

-- The dial previews the same storm order used when the card arrives.
-- Stations from the table have string keys, eligible subsets have numbers.
function Bidder.nextSeat(play, stations, after, backwards)
    local ring = Storm.ring()
    local function rank(seat)
        return Storm.distance(seat, play.storm, play.count, ring)
    end
    local function before(a, b)
        if backwards then a, b = b, a end
        if rank(a) == rank(b) then return a < b end
        return rank(a) < rank(b)
    end
    local first, following
    for key, station in pairs(stations) do
        if not station.down and not station.full then
            local seat = tonumber(key)
            if not first or before(seat, first) then first = seat end
            if after and before(after, seat) and (not following or before(seat, following)) then following = seat end
        end
    end
    return following or first
end

function Bidder.canOpen(play, bid)
    if not bid or not bid.turn or bid.turn ~= bid.opener or bid.paused or bid.high
        or bid.start or next(bid.passed or {}) or next(bid.offers or {}) then return false end
    -- A host correction can clear the last pass without erasing its history.
    local history = play.auction.history
    local attempt = history and history[#history]
    return not attempt or #attempt.events == 0
end

local function chooseOpener(play, bid, seat, eligible, color, host, won)
    local auction = play.auction
    if not eligible[seat] or not bid.lot or bid.lot ~= auction.current or bid.unsold
        or play.queue or auction.award or auction.flight or auction.returning then return end
    if not host and not won then
        printToColor(bid.turn and "Only the host can change the opening faction."
            or "Only the winner or host can choose who bids first on the next card.", color)
    elseif bid.high and not bid.turn then
        auction.nextOpener = {seat = seat, step = play.phaseStep, lot = bid.lot}
    elseif host and seat ~= bid.turn and Bidder.canOpen(play, bid) then
        bid.opener, bid.turn, bid.seconds = seat, seat, 30
    end
end

-- A pass lasts until someone raises. Flipping a crest never cancels a standing bid.
local function contested(bid, eligible)
    for seat in pairs(eligible) do
        if seat ~= bid.high and not bid.passed[tostring(seat)] then return true end
    end
    return false
end

-- A player who sat out can flip back in. Only a full table has no room
-- for the extra lots a host may have put up for auction.
local function allFull(stations)
    if not stations or not next(stations) then return false end
    for _, station in pairs(stations) do
        if not station.full then return false end
    end
    return true
end

local function advance(play, bid, eligible, action)
    local event
    if bid.start then
        bid.offers = bid.offers or {}
        bid.offers[tostring(bid.turn)] = bid.amount
        event = {kind = "bid", seat = bid.turn, amount = bid.amount}
    elseif action and bid.high ~= bid.turn then
        bid.passed[tostring(bid.turn)] = true
        event = {kind = action == "skip" and "skip" or "pass", seat = bid.turn}
    end
    if event and action == "timeout" then event.timeout = true end
    bid.start = nil
    local remaining = {}
    for seat, station in pairs(eligible) do
        if seat ~= bid.high and not bid.passed[tostring(seat)] then remaining[seat] = station end
    end
    bid.turn = Bidder.nextSeat(play, remaining, bid.turn)
    bid.seconds = 30
    return event
end

local function reconcile(play, bid, eligible)
    if not bid.turn then return end
    local solo = bid.start and bid.start.solo
    if not eligible[bid.turn] or (not solo and not contested(bid, eligible)) then
        return advance(play, bid, eligible)
    end
end

local function moderate(play, bid, eligible, command, color)
    if command == "restart" then
        local first = eligible[bid.opener] and bid.opener or Bidder.nextSeat(play, eligible, bid.opener)
        return open(bid.lot, first), nil, true
    end
    if command == "close" and not bid.high then
        bid.turn, bid.paused, bid.unsold = nil, nil, true
        return bid
    end
    if not bid.turn then return bid end
    local event
    if command == "pause" then bid.paused = true
    elseif command == "resume" then
        bid.paused = nil
        event = reconcile(play, bid, eligible)
    elseif command == "skip" then
        event = advance(play, bid, eligible, command)
    elseif command == "confirm" and bid.high then
        if bid.start then event = advance(play, bid, eligible) end
        bid.turn = nil
    elseif command == "back" then
        -- Restore a missed opportunity, never the high bidder or a full hand.
        local candidates = {}
        for seat, station in pairs(eligible) do
            if seat ~= bid.high and seat ~= bid.turn then candidates[seat] = station end
        end
        local seat = Bidder.nextSeat(play, candidates, bid.turn, true)
        if not seat then
            printToColor("No other bidder is available.", color)
        else
            if bid.start then event = advance(play, bid, eligible) end
            bid.passed[tostring(seat)] = nil
            bid.turn, bid.seconds = seat, 30
            event = event or {kind="back", seat=seat}
        end
    end
    return bid, event
end

local function change(bid, amount)
    if amount > Bidder.maximum then return end
    if amount > bid.amount then
        bid.start = bid.start or {amount = bid.amount, high = bid.high, passed = bid.passed}
        bid.passed, bid.amount, bid.high = {}, amount, bid.turn
    elseif bid.start then
        if amount > bid.start.amount then
            bid.amount = amount
        else
            bid.passed, bid.amount, bid.high = bid.start.passed, bid.start.amount, bid.start.high
            bid.start = nil
        end
    end
end

local function underCoin(eligible)
    local p = parts.coin.getPosition()
    for _, piece in ipairs(getObjects()) do
        local seat = tonumber((piece.getGMNotes() or ""):match("^dz:faction:(%d+)$"))
        if eligible[seat] then
            local here = piece.getPosition()
            if (here.x - p.x)^2 + (here.z - p.z)^2 < 1.25^2 then return seat end
        end
    end
end

-- Payment is optional. The hammer and dial share one receipt per sale.
local function receipt(play, lot)
    local payment = play.auction.payment
    if payment and payment.lot == lot and payment.step == play.phaseStep then return payment end
end

local function recordSale(play, bid)
    local payment = {lot = bid.lot, step = play.phaseStep, winner = bid.high, amount = bid.amount, opener = bid.opener}
    play.auction.payment = payment
    return payment
end

local function display(play, bid)
    local rows = {}
    for _, row in ipairs(play.tanks) do rows[row.seat] = row end
    local function name(seat)
        local label = rows[seat].name:gsub("[%[%]<>%c]", "")
        if #label > 16 then return label:sub(1, 15):gsub("[\194-\244][\128-\191]*$", "") .. "…" end
        return label
    end
    local title = bid.turn and name(bid.turn) .. " to bid" or bid.high and name(bid.high) .. " won" or "No sale"
    local high = bid.high and bid.amount .. " spice" or "No bids"
    local hint = bid.high and "Flip to take the card" or "Return the card"
    if play.auction.award then
        hint = "Dealing the card"
    elseif not bid.lot then
        if not bid.high then title, high = "Auction", "No card up for bid" end
        hint = "Place the next card"
    elseif not bid.high and receipt(play, bid.lot) then
        title, high, hint = "Check payment", "Winner unknown", "Verify the winner"
    elseif not bid.opener and not bid.unsold then
        title, hint = "No bidders", "Flip a crest to join"
    elseif bid.turn then
        if bid.high then high = bid.amount .. "   /   " .. name(bid.high) end
        hint = bid.paused and "Paused by host" or bid.start and "Flip to hand over" or "Turn to bid   /   Flip to pass"
    end
    if bid.lot and bid.high and not bid.turn and not play.auction.award then
        local paid = receipt(play, bid.lot)
        if paid then
            if paying[paid] then
                hint = "Moving spice"
            elseif paid.recipient then
                high = "Paid " .. bid.amount .. " to " .. paid.recipient
            else
                hint = "Check payment   /   Flip to take"
            end
        elseif armed == bid then
            title, high = "Pay " .. bid.amount .. " spice", "Drop on crest or bank"
            hint = "Turn again to cancel"
        else
            hint = "Flip to take   /   Turn to pay"
        end
    end
    local tint = Pieces.tint((rows[bid.turn or bid.high] or {}).color)
    tint.r, tint.g, tint.b = tint.r * 0.38, tint.g * 0.38, tint.b * 0.38
    local coin = part("coin", tint)
    coin.setColorTint(armed == bid and Pieces.tint("#16645C") or tint)
    coin.setName(title .. "   /   " .. high)
    coin.setDescription("Type your bid or turn to raise or lower it. Flip the hammer to pass or end your turn.\nFlip your crest down to sit out or up to rejoin. Your bid stands.\nAfter winning, turn and drop the hammer on a faction token or the bank to pay. Skip this if paying by hand. Flip to take the card.\nThe host can restart this card by dropping the hammer on a face-up faction token.")
    part("turn", mint, 26).TextTool.setValue(title)
    part("high", gold, 27).TextTool.setValue(high)
    part("hint", mint, 19).TextTool.setValue(hint)
end

function Bidder.cancel(play)
    local closePicker = choosing ~= nil
    if armed then
        armed = nil
        if play.bidder then display(play, play.bidder) end
    end
    choosing = nil
    return closePicker
end

function Bidder.manual(play, color)
    local bid = play.bidder
    if not bid or bid.turn or not bid.lot or not bid.high or seats[bid.high] ~= color or receipt(play, bid.lot) then return end
    armed, choosing = nil, nil
    recordSale(play, bid)
    display(play, bid)
end

local function pay(play, bid, point, payee)
    local payment = recordSale(play, bid)
    -- Only a live callback can confirm delivery. After a reload, keep
    -- the price visible and let the players check their cases.
    paying[payment] = true
    local function confirm(delivered, recipient)
        paying[payment] = nil
        if delivered == bid.amount then payment.recipient = recipient end
        if play.bidder and receipt(play, play.bidder.lot) == payment then display(play, play.bidder) end
    end
    if not Payments.auction(point, play, bid.high, bid.amount, confirm, payee) then
        play.auction.payment, paying[payment] = nil, nil
    end
end

-- A saved game restores the sale, never an unfinished payment gesture.
function Bidder.choosing(bid)
    return choosing and choosing.bid == bid and choosing.actor == Seating.occupant(seats[bid.high])
end

-- Only a settled price belongs to a lot. Never restore a pending drop.
function Bidder.sync(play, eligible, action, color, value, stations)
    if not parts then findParts() end
    if not eligible or not play.tanks then
        if play.auction then play.auction.nextOpener = nil end
        BidHistory.sync(play)
        pointAt(nil)
        for _, piece in pairs(parts) do if not piece.isDestroyed() then piece.destruct() end end
        parts, play.bidder, armed, choosing = {}, nil, nil, nil
        return
    end
    if play.auction.nextOpener and play.auction.nextOpener.step ~= play.phaseStep then
        play.auction.nextOpener = nil
    end
    local lot, bid = play.auction.current, play.bidder
    if not lot and not bid then return end
    local previous = bid and bid.turn
    local paid = receipt(play, lot)
    -- A flip that closes the bidding can never also take the card.
    local sold = lot and bid and bid.lot == lot and not bid.turn and bid.high and bid.amount > 0
    local claim = (action == "flip" or action == "finish") and sold
    if not sold or armed ~= bid or action == "reset" then armed = nil end
    if not sold or paid or action == "reset" then choosing = nil end
    local winner, event, opened
    if not lot then
        if bid.turn then bid.high, bid.amount = nil, 0 end
        bid.lot, bid.turn, bid.start = nil, nil, nil
    elseif paid then
        -- Restore the sale after Manual, even if the winner has since flipped their crest.
        if not paid.winner and sold then
            paid.winner, paid.amount, paid.opener = bid.high, bid.amount, bid.opener
        end
        if not sold or bid.high ~= paid.winner or bid.amount ~= paid.amount then
            bid = {lot = lot, high = paid.winner, amount = paid.amount, opener = paid.opener}
        end
    elseif not bid or bid.lot ~= lot or (not bid.opener and not bid.unsold and next(eligible)) then
        -- Taking the previous lot can fill the selected faction's last slot.
        local choice = play.auction.nextOpener
        local chosen = choice and choice.lot ~= lot and eligible[choice.seat] and choice.seat
        bid = open(lot, chosen or Bidder.nextSeat(play, eligible, bid and bid.opener))
        opened = true
    elseif not bid.paused and action ~= "moderate" then
        -- While paused, only an explicit host command can submit a draft.
        -- Resume considers the current hands and crests in a single pass.
        event = reconcile(play, bid, eligible)
    end
    -- A hand can fill on the same frame as a click or timeout. Never apply
    -- that action to the player who just inherited the turn.
    if action and action ~= "crest" and (previous == bid.turn or action == "reset" or action == "drop") then
        local coin = parts.coin
        local host = Player[color] and Player[color].host
        local won = sold and color == seats[bid.high] and Player[color] and Player[color].seated
        if action == "opener" then
            if not opened then chooseOpener(play, bid, value, eligible, color, host, won) end
        elseif action == "moderate" then
            if host and not paid and not bid.unsold then
                bid, event, opened = moderate(play, bid, eligible, value, color)
                armed, choosing = nil, nil
            end
        elseif action == "drop" or action == "reset" then
            if armed == bid and won then
                armed = nil
                if action == "drop" and not paid then
                    pay(play, bid, coin.getPosition())
                end
            elseif not armed and action == "drop" and host and not paid and not bid.paused then
                local seat = underCoin(eligible)
                if seat then bid, opened = open(lot, seat), true end
            end
            Motion.home(coin, {x, 0.67, z}, {0, 45, 0})
        elseif action == "pay" and not paid then
            if not won then
                printToColor("Only the winner can pay for this card.", color)
            elseif not value then
                armed = nil
                choosing = {bid=bid, actor=Seating.occupant(color)}
            elseif Bidder.choosing(bid) then
                choosing = nil
                if type(value) == "number" and (value == 0 or (value ~= bid.high and stations[tostring(value)])) then
                    pay(play, bid, nil, value)
                end
            end
        elseif action == "turn" and won and not paid then
            choosing = nil
            if armed == bid then armed = nil else armed = bid end
        elseif bid.paused then
            printToColor("Bidding is paused.", color)
        elseif bid.turn or claim then
            local owner = seats[bid.turn or bid.high]
            local holder = Player[owner]
            if color ~= owner and not (host and holder and not holder.seated) then
                printToColor(claim and "Only " .. owner .. " can take this card."
                    or "Wait for " .. owner .. " to finish bidding.", color)
            elseif claim then
                armed, choosing = nil, nil
                winner = owner
            elseif action == "flip" or action == "finish" or action == "timeout" then
                event = advance(play, bid, eligible, action)
            else
                change(bid, action == "type" and value or bid.amount + value)
            end
        end
        if action == "turn" or action == "flip" then
            Wait.frames(function()
                if not coin.isDestroyed() then Motion.home(coin, nil, {0, 45, 0}) end
            end, 16)
        end
    end
    play.bidder = bid
    if opened then play.auction.nextOpener = nil end
    if not bid.turn then bid.paused = nil end
    if bid.lot then bid.seconds = bid.seconds or 30 end
    -- Let a lone bidder edit their price. If a challenger joins and then
    -- leaves or fills their hand, the standing bid wins immediately.
    if bid.start and not bid.paused then bid.start.solo = not contested(bid, eligible) end
    if bid.lot and not bid.turn and not bid.high and not paid then
        if (previous and bid.opener) or (not bid.opener and allFull(stations)) then
            bid.unsold = true
        end
    end
    BidHistory.sync(play, bid, not opened and event, opened)
    pointAt(eligible[bid.turn], bid.start)
    display(play, bid)
    return winner
end

return Bidder
