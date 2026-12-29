local BidModerator = {}
local serial = 0

-- Only a live, unpaid card can be corrected.
local function correcting(play, auction, bid)
    if auction.count == 0 or auction.prepared or not bid or not bid.lot
        or bid.lot ~= auction.current or bid.unsold or auction.award or auction.returning then return false end
    local payment = auction.payment
    return not (payment and payment.step == play.phaseStep and payment.lot == bid.lot)
end

local function panel(color, host, auction, bid, correct)
    local manual = auction.count == 0
    local controls = {}
    if correct then
        if bid.turn then
            controls[1] = {
                bid.paused and {"Resume bidding", "resume"} or {"Pause bidding", "pause"},
                {"Back one bidder", "back"},
                {bid.start and "Accept this bid" or "Skip bidder", "skip"}
            }
        end
        local row = {}
        if bid.opener then row[#row+1] = {"Restart this lot", "restart"} end
        if not bid.high then row[#row+1] = {"End bidding without a sale", "close"}
        elseif bid.turn then row[#row+1] = {"Confirm winner", "confirm"} end
        if #row > 0 then controls[#controls+1] = row end
    end

    local height = 296 + (#controls > 0 and 46 + #controls * 50 or 0)
    local top = height/2
    local id = "bidOptions_" .. color
    local xml = {string.format([[
<Panel id="%s" visibility="%s" rectAlignment="MiddleCenter" color="#0D0A0866"
    width="100%%" height="100%%" raycastTarget="true">
    <Panel width="572" height="%d" color="#B99157">
        <Panel width="568" height="%d" color="#211C18">
]], id, color, height, height-4)}
    local function text(x, y, width, size, value, ink, align)
        xml[#xml+1] = string.format([[
            <Text position="%d %d 0" width="%d" height="36" fontSize="%d" alignment="%s"
                color="%s" raycastTarget="false">%s</Text>
]], x, top-y, width, size, align or "MiddleCenter", ink or "#F6CF8D", value)
    end
    local function heading(y, value, size)
        for _, x in ipairs({-190, 190}) do
            xml[#xml+1] = string.format('<Panel position="%d %d 0" width="136" height="1" color="#9B7849"/>', x, top-y)
        end
        text(0, y, 236, size, value)
    end
    serial = serial + 1
    local actions = {}
    local function button(x, y, width, label, command, selected)
        local key = "bidOption" .. serial .. "_" .. command
        actions[key] = command
        local colors = selected and "#DCB475|#EAC88C|#C9A063|#DCB475" or "#49392C|#725434|#322720|#332923"
        xml[#xml+1] = string.format([[
            <Button id="%s" onClick="bidChoice" position="%d %d 0" width="%d" height="42"
                colors="%s" textColor="%s" fontSize="18">%s</Button>
]], key, x, top-y, width, colors, selected and "#211C18" or "#FFE9BE", label)
    end
    heading(36, "Bidding options", 26)
    text(-196, 94, 124, 19, "Bid timer", nil, "MiddleLeft")
    text(-196, 148, 124, 19, "Deal", nil, "MiddleLeft")
    if host then
        button(-30, 94, 184, "30 seconds", "timed", not auction.untimed)
        button(164, 94, 184, "Unlimited", "untimed", auction.untimed)
        button(-62, 148, 120, "Auto", "auto", not auction.count and not auction.fewer)
        button(67, 148, 120, "One fewer", "fewer", auction.fewer)
        button(196, 148, 120, "Manual", "manual", manual)
    else
        text(66, 94, 380, 19, auction.untimed and "Unlimited" or "30 seconds", "#FFF0D3")
        text(66, 148, 380, 19, manual and "Manual" or auction.fewer and "One fewer"
            or auction.count and tostring(auction.count) or "Auto", "#FFF0D3")
    end
    local hint = not host and "Only the host can change these settings."
        or manual and "Move cards and run the bidding by hand."
        or auction.count and "The dial is set to " .. auction.count .. (auction.count == 1 and " card." or " cards.")
        or auction.fewer and "Deal one fewer card than the number of eligible bidders."
        or "Deal one card per eligible bidder."
    text(0, 198, 528, 17, hint, "#D9C6AA")
    if #controls > 0 then heading(244, "Current lot", 21) end
    for i, row in ipairs(controls) do
        local pitch = 528/#row
        for j, action in ipairs(row) do
            button((j-(#row+1)/2)*pitch, 242+i*50, pitch-10, action[1], action[2])
        end
    end
    button(0, height-42, 154, "Close", "dismiss")
    xml[#xml+1] = "</Panel></Panel></Panel>"
    return {id=id, xml=table.concat(xml), actions=actions}
end

local function viewer(color)
    local player = Player[color]
    if player and player.host then return player.steam_id or true end
    return Seating.occupant(color)
end

function BidModerator.open(play, color)
    local owner = viewer(color)
    if not owner then return end
    local host = Player[color].host
    local auction, bid = play.auction, play.bidder
    local correct = host and correcting(play, auction, bid)
    local view = panel(color, host, auction, bid, correct)
    -- A timeout, payment or a hand change can advance the auction while
    -- someone is reading the panel. Discard its controls with the old lot.
    local step, lot, prepared = play.phaseStep, auction.current, auction.prepared
    local turn, amount, paused = bid and bid.turn, bid and bid.amount, bid and bid.paused
    local count, fewer, untimed = auction.count, auction.fewer, auction.untimed
    function view.valid(active)
        return active == play and not play.queue and play.phaseStep == step and play.auction == auction
            and auction.current == lot and auction.prepared == prepared and play.bidder == bid
            and auction.count == count and auction.fewer == fewer and auction.untimed == untimed
            and (not bid or bid.turn == turn and bid.amount == amount and bid.paused == paused)
            and viewer(color) == owner and Player[color].host == host
            and (not correct or correcting(play, auction, bid))
    end
    BidJournal.options(color, view)
end

return BidModerator
