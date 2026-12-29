local Bidder = {maximum = 999}
local gold, mint = Pieces.tint("#F5C572"), Pieces.tint("#87DFD6")
local pointed, choosing
local paying = {}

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
    if play.auction.prepared then return true end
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

-- Both manual and automatic payments count towards the same sale.
local function receipt(play, lot)
    local payment = play.bidder and play.bidder.payment or play.auction.payment
    if payment and payment.lot == lot and payment.step == play.phaseStep then return payment end
end

local function recordSale(play, bid)
    local payment = {lot = bid.lot, step = play.phaseStep, winner = bid.high, amount = bid.amount, opener = bid.opener}
    -- A manual auction must not overwrite the receipt for a physical card.
    if bid.manualStep then bid.payment = payment else play.auction.payment = payment end
    return payment
end

function Bidder.paymentStatus(play, bid)
    local payment = receipt(play, bid.lot)
    if not payment then return end
    if paying[payment] then return "Paying" end
    return payment.recipient and "Paid" or "Check payment"
end

function Bidder.cancel()
    local closePicker = choosing ~= nil
    choosing = nil
    return closePicker
end

function Bidder.manual(play, color)
    local bid = play.bidder
    if not bid or bid.turn or not bid.lot or not bid.high or seats[bid.high] ~= color or receipt(play, bid.lot) then return end
    choosing = nil
    recordSale(play, bid)
    return true
end

local function pay(play, bid, payee, update)
    local payment = recordSale(play, bid)
    -- Only a live callback can confirm delivery. After a reload, keep
    -- the price visible and let the players check their cases.
    paying[payment] = true
    local function confirm(delivered, recipient)
        paying[payment] = nil
        if delivered == bid.amount then payment.recipient = recipient end
        if play.bidder == bid and receipt(play, bid.lot) == payment then update(play) end
    end
    if not Payments.auction(play, bid.high, bid.amount, payee, confirm) then
        if bid.manualStep then bid.payment = nil else play.auction.payment = nil end
        paying[payment] = nil
    end
end

-- A saved game restores the sale, never an unfinished payment gesture.
function Bidder.choosing(bid)
    if choosing and choosing.bid == bid and choosing.lot == bid.lot and choosing.price == bid.amount
        and not bid.turn and choosing.seat == bid.high and choosing.actor == Seating.occupant(seats[bid.high]) then
        return choosing
    end
end

function Bidder.settling(play)
    local bid = play.bidder
    return bid and (Bidder.choosing(bid) or paying[receipt(play, bid.lot)])
end

local function seatedHost()
    -- In hotseat several seats can belong to the host. Keep the current one.
    local current = Turns.turn_color
    if current and Player[current] and Player[current].seated and Player[current].host then return current end
    for _, color in ipairs(seats) do
        if Player[color] and Player[color].seated and Player[color].host then return color end
    end
end

function Bidder.pickerTurn(play)
    if not Turns or not Turns.enable then return end
    local extra = play.auction.standalone
    local color = extra and extra.owner
    if not color or not Player[color] or not Player[color].seated then color = seatedHost() end
    if color and color ~= Turns.turn_color then pcall(function() Turns.turn_color = color end) end
end

-- Hotseat sends clicks and flips as the native TTS turn color. Always
-- resolve a retry against the live lot so a late callback can't steal a turn.
local retry = 0
function Bidder.handoff(play, busy, elapsed)
    if elapsed then
        if retry <= 0 then return end
        retry = retry - elapsed
        if retry > 0 then return end
    end
    retry = 0
    local auction, bid = play.auction, play.bidder
    local seat = bid and (bid.turn or bid.high)
    if not seat or not bid.lot or not auction or bid.lot ~= auction.current or busy or bid.paused
        or auction.prepared or play.queue or not Turns or not Turns.enable then return end
    local color, native = seats[seat], Turns.turn_color
    if not Player[color] or not Player[color].seated then
        -- The host can act for an empty seat until its owner joins.
        retry = .5
        color = seatedHost()
    end
    if not color or color == native then return end
    pcall(function() Turns.turn_color = color end)
    if Turns.turn_color ~= color then retry = .5 end
end

-- Manual lots have a public sequence number but no physical card identity.
-- Selecting the opener starts the round, including after a win or no sale.
function Bidder.startManual(play, eligible, seat, color)
    local auction, previous = play.auction, play.bidder
    if not eligible[seat] or (previous and previous.turn) then return false end
    local caller = Player[color]
    if not caller or not (caller.host or (auction.standalone and auction.standalone.owner == color)
        or (previous and seats[previous.high] == color and caller.seated)) then
        printToColor("Only the host, auctioneer or last winner can start the next bid.", color)
        return false
    end
    if Bidder.settling(play) then
        printToColor("Finish the payment first.", color)
        return false
    end
    auction.serial = (auction.serial or 0) + 1
    auction.current = "manual:" .. auction.serial
    play.bidder = open(auction.current, seat)
    play.bidder.manualStep = play.phaseStep
    return true
end

function Bidder.sync(play, eligible, action, color, value, stations, update)
    if not eligible or not play.tanks then
        if play.auction then play.auction.nextOpener = nil end
        BidHistory.sync(play)
        pointAt(nil)
        play.bidder, choosing = nil, nil
        return
    end
    if play.auction.nextOpener and play.auction.nextOpener.step ~= play.phaseStep then
        play.auction.nextOpener = nil
    end
    local lot, bid = play.auction.current, play.bidder
    if not lot and not bid then return end
    -- Until the host starts the clock the pointer is only a preview. Losing
    -- the last eligible seat must not count as a pass or return these cards.
    if lot and play.auction.prepared then
        if not bid or bid.lot ~= lot then
            bid = open(lot, Bidder.nextSeat(play, eligible, bid and bid.opener))
            play.bidder, play.auction.nextOpener = bid, nil
        elseif not eligible[bid.turn] then
            bid.turn = Bidder.nextSeat(play, eligible, bid.turn)
        end
        bid.opener = bid.turn
        if action == "opener" then
            chooseOpener(play, bid, value, eligible, color, Player[color] and Player[color].host)
        end
        pointAt(eligible[bid.turn])
        return
    end
    local previous = bid and bid.turn
    local paid = receipt(play, lot)
    local sold = lot and bid and bid.lot == lot and not bid.turn and bid.high and bid.amount > 0
    local claim = action == "finish" and sold
    if not sold or paid or action == "reset" then choosing = nil end
    local winner, event, opened
    if action == "start" then action, opened = nil, true end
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
    if action and action ~= "crest" and action ~= "reset" and previous == bid.turn then
        local host = Player[color] and Player[color].host
        local won = sold and color == seats[bid.high] and Player[color] and Player[color].seated
        if action == "opener" then
            if not opened then chooseOpener(play, bid, value, eligible, color, host, won) end
        elseif action == "moderate" then
            if host and not paid and not bid.unsold then
                local step = bid.manualStep
                bid, event, opened = moderate(play, bid, eligible, value, color)
                bid.manualStep = step
                choosing = nil
            end
        elseif action == "pay" and not paid then
            if not won then
                printToColor("Only the winner can pay for this card.", color)
            elseif not value and not Bidder.choosing(bid) then
                choosing = {bid=bid, actor=Seating.occupant(color), seat=bid.high, lot=bid.lot, price=bid.amount}
            elseif value and Bidder.choosing(bid) then
                choosing = nil
                if type(value) == "number" and (value == 0 or (value ~= bid.high and stations[tostring(value)])) then
                    pay(play, bid, value, update)
                end
            end
        elseif bid.paused then
            printToColor("Bidding is paused.", color)
        elseif bid.turn or claim then
            local owner = seats[bid.turn or bid.high]
            local holder = Player[owner]
            if color ~= owner and not (host and holder and not holder.seated) then
                printToColor(claim and "Only " .. owner .. " can take this card."
                    or "Wait for " .. owner .. " to finish bidding.", color)
            elseif claim then
                choosing = nil
                winner = owner
            elseif action == "finish" or action == "timeout" then
                event = advance(play, bid, eligible, action)
            else
                change(bid, action == "type" and value or bid.amount + value)
            end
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
    return winner
end

return Bidder
