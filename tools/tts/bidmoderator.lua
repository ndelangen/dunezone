-- The host can correct the current lot without leaving the automated auction.
-- Each callback belongs to one bid and price. An open menu must not carry a
-- correction into the next player's turn or a replacement lot.
local BidModerator = {}
local current

function BidModerator.menu(hammer, play, bid, busy, update)
    local auction = play.auction
    local ready = bid and bid.lot and not busy and not bid.unsold and not auction.award and not auction.returning
    local payment = auction.payment
    if not ready or (payment and payment.step == play.phaseStep and payment.lot == bid.lot) then
        current = nil
        hammer.clearContextMenu()
        return
    end
    if current and current.hammer == hammer and current.bid == bid and current.lot == bid.lot
        and current.turn == bid.turn and current.amount == bid.amount and current.paused == bid.paused then return end
    local step = play.phaseStep
    local ticket = {hammer=hammer, bid=bid, lot=bid.lot, turn=bid.turn, amount=bid.amount, paused=bid.paused}
    current = ticket
    hammer.clearContextMenu()
    local function option(title, command)
        hammer.addContextMenuItem(title, function(color)
            if not Player[color] or not Player[color].host then
                return printToColor("Only the host can correct the auction.", color)
            end
            if ticket ~= current or hammer.isDestroyed() or play.phaseStep ~= step
                or play.bidder ~= bid or auction.current ~= ticket.lot
                or bid.turn ~= ticket.turn or bid.amount ~= ticket.amount or play.queue then return end
            local card = getObjectFromGUID(ticket.lot)
            if not card or (card.held_by_color and card.held_by_color ~= "") then
                return printToColor("Return the card to its slot first.", color)
            end
            update(play, "moderate", color, command)
        end)
    end
    if bid.turn then
        if bid.paused then option("Resume bidding", "resume")
        else option("Pause bidding", "pause") end
        option("Back one bidder", "back")
        option(bid.start and "Accept this bid" or "Skip bidder", "skip")
        if bid.high then option("Confirm winner", "confirm") end
    end
    if bid.opener then option("Restart this lot", "restart") end
    if not bid.high then option("End bidding without a sale", "close") end
end

return BidModerator
