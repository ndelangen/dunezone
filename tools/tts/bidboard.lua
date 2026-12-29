local BidBoard = {}
local paper, gold = "#FFF3D5", "#FFD285"
local actions, serial = {}, 0
local face, current, catalogue

local function label(value)
    return (tostring(value):gsub("[%[%]<>%z\1-\31\127]", ""):gsub("&", "&amp;"))
end

local function seconds(left)
    return tostring(math.ceil(left)) .. "s"
end

function BidBoard.time(left)
    BidNeedle.time(left)
    if not face or face.isDestroyed() or face.UI.loading then return end
    if face.UI.setValue then face.UI.setValue("bidClock", seconds(left)) end
    if left <= 5 and face.UI.setAttribute then
        face.UI.setAttribute("bidClock", "color", math.ceil(left*2)%2 == 0 and "#FF7456" or paper)
    end
end

function BidBoard.action(id, bid)
    local command = actions[id]
    if command and bid and current and current.bid == bid and current.turn == bid.turn
        and current.lot == bid.lot and current.amount == bid.amount then return command end
end

local function hide()
    face, current, catalogue, actions = nil, nil, nil, {}
    BidNeedle.clear()
end

function BidBoard.show(anchor, play, stations, busy)
    BidJournal.update(play, stations)
    local assets, faces, key = BidCounts.show(anchor, play, stations)
    local auction, bid = play.auction, play.bidder
    if not stations or not bid or not bid.lot or bid.lot ~= auction.current
        or not (bid.turn or bid.high) or auction.returning then return hide() end

    local left = bid.turn and not bid.paused and not auction.untimed and bid.seconds or nil
    busy = busy or bid.paused
    local nextFace = BidNeedle.point(play, bid.turn or bid.high, left)
    local receipt = auction.payment
    local settled = receipt and receipt.step == play.phaseStep and receipt.lot == bid.lot
    local payment = not settled and not bid.turn and BidPowers.payment(play, bid)
    local winner = not bid.turn and stations[tostring(bid.high)]
    local bonus = winner and winner.held + 2 <= winner.limit and BidPowers.bonus(play, bid)
    if face == nextFace and catalogue == key and current and current.bid == bid and current.turn == bid.turn
        and current.amount == bid.amount and current.lot == bid.lot and current.busy == busy
        and current.payment == payment and current.bonus == bonus and current.paused == bid.paused
        and current.untimed == auction.untimed and current.high == bid.high then return end
    if face ~= nextFace then catalogue = nil end
    face, actions = nextFace, {}
    current = {bid=bid, turn=bid.turn, lot=bid.lot, amount=bid.amount, high=bid.high,
        busy=busy, paused=bid.paused, untimed=auction.untimed, payment=payment, bonus=bonus}

    local names, xml = {}, {}
    for _, row in ipairs(play.tanks) do names[row.seat] = row.name end
    local function click(action)
        if busy or not action then return 'raycastTarget="false"' end
        serial = serial + 1
        local id = "bid" .. serial
        actions[id] = action
        return 'id="' .. id .. '" raycastTarget="true" onClick="Global/bidChoice"'
    end
    local function text(x, y, width, size, color, value, action)
        local attr = action == "clock" and 'id="bidClock" raycastTarget="false"' or click(action)
        xml[#xml+1] = string.format(
            '<Text position="%d %d -516" width="%d" height="%d" fontSize="%d" fontStyle="Bold" color="%s" %s>%s</Text>',
            x, y, width, math.max(90, size+40), size, color, attr, label(value))
    end

    local title = bid.turn and names[bid.turn] .. " to bid" or names[bid.high] .. " wins"
    local titleWidth = bid.turn and 346 or 470
    text(bid.turn and -55 or 0, 216, titleWidth, math.min(47,math.floor(titleWidth*1.72/#title)), gold, title)
    if bid.turn then
        text(185, 216, 112, left and 49 or 25, left and left <= 5 and "#FF7456" or paper,
            bid.paused and "Paused" or left and seconds(left) or "No timer", "clock")
    end

    -- The pointer follows the turn. The centre keeps the leading faction's
    -- crest until someone outbids them, even if they turn their token over.
    local crest = faces[bid.high or bid.turn]
    if crest then
        xml[#xml+1] = string.format('<Image image="%s" position="-137 4 -513" width="246" height="246" %s/>',
            crest, click(bid.turn and "raise"))
    end
    local amount = bid.high and tostring(bid.amount) or "Bid"
    local caption = bid.high and names[bid.high] or "Set amount"
    local x = crest and 133 or 0
    text(x, 35, 261, math.min(151,math.floor(402/#amount)), paper, amount, bid.turn and "amount")
    text(x, -88, 256, math.min(38,math.floor(449/#caption)), gold, caption, bid.turn and "amount")
    if bid.turn then
        text(-177, -210, 105, 57, bid.start and gold or "#856E52", "-1", bid.start and "lower")
        text(-53, -210, 107, 57, gold, "+1", "raise")
        text(133, -210, 210, 49, paper, bid.start and "Confirm" or "Pass", "finish")
    elseif bonus and not busy then
        if payment then text(0, -184, 320, 32, gold, payment, "pay") end
        text(-132, -238, 110, 36, paper, "Take", "finish")
        text(56, -238, 235, 34, paper, "Take + bonus", "bonus")
    elseif payment and not busy then
        text(-85, -210, 264, 38, gold, payment, "pay")
        text(145, -210, 154, 48, paper, "Take", "finish")
    else
        text(0, -210, 270, 54, paper, busy and "Dealing" or "Take", "finish")
    end
    if catalogue ~= key then face.UI.setXml(table.concat(xml), assets)
    else face.UI.setXml(table.concat(xml)) end
    catalogue = key
end

return BidBoard
