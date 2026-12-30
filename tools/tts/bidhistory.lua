local BidHistory = {}

local function interrupt(entry)
    if entry and not entry.winner and not entry.unsold then entry.interrupted = true end
end

-- Each attempt belongs to a public lot number. Never put card data or
-- object IDs in the history players read, even when the host restarts a lot.
function BidHistory.sync(play, bid, event, opened)
    local auction = play.auction
    if not auction then return end
    if auction.lotStep ~= play.phaseStep then
        auction.lotStep, auction.lotGuid, auction.number = play.phaseStep, nil, 0
        auction.history = nil
    end
    local history = auction.history or {}
    local entry = history[#history]
    if not bid or not bid.lot then return interrupt(entry) end
    local newLot = auction.lotGuid ~= bid.lot
    local restart = opened and entry and entry.opener
    if newLot then
        interrupt(entry)
        auction.lotGuid, auction.number = bid.lot, (auction.number or 0) + 1
    elseif restart then
        entry.restarted = true
    end
    if newLot or restart or not entry then
        entry = {number = auction.number, events = {}, peeks = {}, peekAfter = {}}
        history[#history + 1] = entry
        auction.history = history
    end
    entry.opener = bid.opener or entry.opener
    if event then entry.events[#entry.events + 1] = event end
    if bid.unsold then
        entry.unsold = true
    elseif not bid.turn and bid.high then
        entry.winner, entry.amount = bid.high, bid.amount
    end
    -- BidPeeks lists each seat once, in first-peek order. Keep the point in
    -- the bidding where each joined that list, even after a save and reload.
    if not entry.peekAfter then
        entry.peekAfter = {}
        for i in ipairs(entry.peeks) do entry.peekAfter[i] = 0 end
    end
    for i, seat in ipairs(BidPeeks.names(play, bid.lot)) do
        if not entry.peeks[i] then
            entry.peeks[i], entry.peekAfter[i] = seat, #entry.events
        end
    end
end

return BidHistory
