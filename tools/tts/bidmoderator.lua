local BidModerator = {}
local current = 0

-- Only a live, unpaid card can be corrected. The deal settings are also
-- available before the first bid and when the host runs the auction by hand.
local function correcting(play, auction, bid)
    if auction.count == 0 or (auction.prepared and auction.prepared == play.phaseStep) or not bid or not bid.lot
        or bid.lot ~= auction.current or bid.unsold or auction.award or auction.returning then return false end
    local payment = auction.payment
    return not (payment and payment.step == play.phaseStep and payment.lot == bid.lot)
end

function BidModerator.open(play, color, choice)
    local player = Player[color]
    if not player or not player.host then
        return printToColor("Only the host can change bidding options.", color)
    end
    local auction, bid = play.auction, play.bidder
    local labels, commands = {}, {}
    local function option(label, command, correction)
        labels[#labels+1] = label
        commands[label] = {command=command, correction=correction}
    end
    if correcting(play, auction, bid) then
        if bid.turn then
            if bid.paused then option("Resume bidding", "resume", true)
            else option("Pause bidding", "pause", true) end
            option("Back one bidder", "back", true)
            option(bid.start and "Accept this bid" or "Skip bidder", "skip", true)
            if bid.high then option("Confirm winner", "confirm", true) end
        end
        if bid.opener then option("Restart this lot", "restart", true) end
        if not bid.high then option("End bidding without a sale", "close", true) end
    end
    if auction.count ~= 0 then option("Bid by hand", "manual") end
    option("Use Auto bidding", "auto")
    option("Auto deal one fewer lot", "fewer")
    option(auction.untimed and "Use 30s bid timer" or "Turn off bid timer", "timer")

    -- A countdown or a hand change can advance the auction while the host
    -- reads the dialog. Never apply an old choice to another bidder or lot.
    current = current + 1
    local ticket = current
    local step, lot, prepared = play.phaseStep, auction.current, auction.prepared
    local turn, amount, paused = bid and bid.turn, bid and bid.amount, bid and bid.paused
    player.showOptionsDialog("Bidding options", labels, 1, function(label, _, sender)
        if current ~= ticket or sender ~= color or not Player[color] or not Player[color].host then return end
        current = current + 1
        local selected = commands[label]
        if not selected or play.queue or play.phaseStep ~= step or play.auction ~= auction
            or auction.current ~= lot or auction.prepared ~= prepared or play.bidder ~= bid
            or (bid and (bid.turn ~= turn or bid.amount ~= amount or bid.paused ~= paused)) then return end
        if selected.correction then
            if not correcting(play, auction, bid) then return end
            local card = getObjectFromGUID(lot)
            if not card or (card.held_by_color and card.held_by_color ~= "") then
                return printToColor("Return the card to its slot first.", color)
            end
        end
        choice(selected.command)
    end)
end

return BidModerator
