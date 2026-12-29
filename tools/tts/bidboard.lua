local BidBoard = {}
local paper, gold = "#FFF3D5", "#FFD285"
local actions, serial = {}, 0
local face, current, catalogue

local function label(value)
    return (tostring(value):gsub("[%[%]<>%z\1-\31\127]", ""):gsub("&", "&amp;"))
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

local function openingSeats(play, bid, stations, waiting)
    if not bid.turn and not waiting then return end
    if bid.turn and not Bidder.canOpen(play, bid) then return end
    local rows, eligible, ids = {}, {}, {}
    for _, row in ipairs(BidCounts.inOrder(play)) do
        local station = stations[tostring(row.seat)]
        local taking = not bid.turn and bid.high == row.seat
        if station and not station.full and not station.down
            and not (taking and station.limit and station.held + 1 >= station.limit) then
            rows[#rows+1] = row
            eligible[row.seat] = station
            ids[#ids+1] = row.seat
        end
    end
    if #rows == 0 then return end
    local choice = play.auction.nextOpener
    local selected = bid.turn or (choice and eligible[choice.seat] and choice.seat)
        or Bidder.nextSeat(play, eligible, bid.opener)
    return rows, selected, table.concat(ids, ",")
end

local function crestRow(xml, rows, selected, faces, click, choosing)
    local columns = #rows > 8 and math.ceil(#rows/2) or #rows
    local step = math.min(#rows > 8 and 55 or 84, 500/columns)
    for i, row in ipairs(rows) do
        local line, col = math.floor((i-1)/columns), (i-1)%columns
        local count = math.min(columns, #rows-line*columns)
        local x = (col-(count-1)/2)*step
        local y = #rows > 8 and -52-line*step or -79
        local active, crest = choosing or row.seat == selected, faces[row.seat]
        local size = step * (choosing and .9 or active and 1 or .82)
        local hint = (label(row.name):gsub('"', "&quot;"))
        local action = choosing and {payee=row.seat} or row.seat
        local attr = string.format('position="%.2f %.2f -517" width="%.2f" height="%.2f" %s tooltip="%s%s" tooltipPosition="Above"',
            x, y, size, size, click(action), choosing and "Pay " or "Start bid at ", hint)
        if crest then
            xml[#xml+1] = string.format('<Image image="%s" %s color="%s"/>', crest, attr,
                active and "#FFFFFF" or "#C7B79E")
        else
            xml[#xml+1] = string.format('<Text %s fontSize="%d" color="%s">%s</Text>',
                attr, math.floor(size*.47), active and gold or paper, label(row.name:sub(1,2)))
        end
    end
end

function BidBoard.show(anchor, play, stations, busy, waiting)
    BidJournal.update(play, stations)
    local assets, faces, key = BidCounts.show(anchor, play, stations)
    local auction, bid = play.auction, play.bidder
    -- Taking a card briefly empties the current well. Keep the same face and
    -- its loaded crest images while the next card slides into place.
    if stations and busy and face and not face.isDestroyed() and not auction.returning then
        actions, current = {}, nil
        BidNeedle.time(nil)
        return
    end
    if not stations or not bid or not bid.lot or bid.lot ~= auction.current
        or not (bid.turn or bid.high) or auction.returning then return hide() end

    local left = bid.turn and not bid.paused and not auction.untimed and bid.seconds or nil
    busy = busy or bid.paused
    local nextFace = BidNeedle.show(play, bid, left)
    local receipt = auction.payment
    local settled = receipt and receipt.step == play.phaseStep and receipt.lot == bid.lot
    local payment = not settled and not bid.turn
    local choosing = payment and Bidder.choosing(bid)
    local winner = not bid.turn and stations[tostring(bid.high)]
    local bonus = winner and winner.held + 2 <= winner.limit and BidPowers.bonus(play, bid)
    local rows, selected, candidates
    if choosing then
        rows = {}
        for _, row in ipairs(BidCounts.inOrder(play)) do
            if row.seat ~= bid.high then rows[#rows+1] = row end
        end
    else
        rows, selected, candidates = openingSeats(play, bid, stations, waiting)
    end
    if face == nextFace and catalogue == key and current and current.bid == bid and current.turn == bid.turn
        and current.amount == bid.amount and current.lot == bid.lot and current.busy == busy
        and current.payment == payment and current.bonus == bonus and current.paused == bid.paused
        and current.choosing == choosing and current.selected == selected and current.candidates == candidates
        and current.untimed == auction.untimed and current.high == bid.high then return end
    if face ~= nextFace then catalogue = nil end
    face, actions = nextFace, {}
    current = {bid=bid, turn=bid.turn, lot=bid.lot, amount=bid.amount, high=bid.high,
        choosing=choosing, selected=selected, candidates=candidates,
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
    local function text(x, y, width, size, color, value, action, kind)
        local attr = click(action)
        if BidType.print(xml, x, y, width, size, color, value, kind or "action") then
            color = color .. "01"
        end
        xml[#xml+1] = string.format(
            '<Text position="%d %d -516" width="%d" height="%d" fontSize="%d" fontStyle="Bold" color="%s" %s>%s</Text>',
            x, y, width, math.max(40, size+12), size, color, attr, label(value))
    end

    local title = bid.turn and names[bid.turn] .. " to bid" or names[bid.high] .. " wins"
    local status = bid.turn and (bid.paused and "Paused" or auction.untimed and "No timer")
    local titleWidth = status and 342 or 464
    text(status and -55 or 0, 216, titleWidth, math.min(47,math.floor(titleWidth*1.72/#title)), gold, title, nil, "title")
    if status then text(185, 216, 112, 25, paper, status) end

    -- The long hand follows the turn. The centre keeps the leading faction's
    -- crest until someone outbids them, even if they turn their token over.
    local crest = faces[bid.high or bid.turn]
    if crest then
        local size = rows and 130 or 246
        xml[#xml+1] = string.format('<Image image="%s" position="%d %d -513" width="%d" height="%d" %s/>',
            crest, rows and -87 or -137, rows and 83 or 4, size, size, click(bid.turn and "raise"))
    end
    local amount = bid.high and tostring(bid.amount) or "Bid"
    local caption = bid.high and names[bid.high] or "Set amount"
    local x = crest and (rows and 90 or 133) or 0
    text(x, rows and 83 or 35, rows and 195 or 261, math.min(rows and 117 or 151,math.floor(402/#amount)),
        paper, amount, bid.turn and "amount", bid.high and "price" or "action")
    if rows then
        local prompt = choosing and "Pay spice to" or bid.turn and "Start bid at" or "Start bid at " .. names[selected]
        text(0, #rows > 8 and -2 or -10, 478, math.min(32, math.floor(810/#prompt)),
            gold, prompt, nil, (choosing or bid.turn) and "action" or "title")
        crestRow(xml, rows, selected, faces, click, choosing)
    else
        text(x, -88, 256, math.min(38,math.floor(449/#caption)), gold, caption, bid.turn and "amount", bid.high and "title" or "action")
    end
    if bid.turn then
        text(-177, -210, 105, 57, bid.start and gold or "#856E52", "-1", bid.start and "lower")
        text(-53, -210, 107, 57, gold, "+1", "raise")
        text(133, -210, 210, 49, paper, bid.start and "Confirm" or "Pass", "finish")
    elseif choosing then
        text(-110, -210, 170, 45, gold, "Back", {payee="back"})
        text(110, -210, 170, 45, paper, "Bank", {payee=0})
    elseif bonus and not busy then
        if payment then text(0, -184, 150, 32, gold, "Pay", "pay") end
        text(-132, -238, 110, 36, paper, "Take", "finish")
        text(56, -238, 235, 34, paper, "Take + bonus", "bonus")
    elseif payment and not busy then
        text(-110, -210, 170, 48, gold, "Pay", "pay")
        text(110, -210, 170, 48, paper, "Take", "finish")
    else
        text(0, -210, 270, 54, paper, busy and "Dealing" or "Take", "finish")
    end
    if catalogue ~= key then nextFace.UI.setXml(table.concat(xml), BidType.assets(assets))
    else nextFace.UI.setXml(table.concat(xml)) end
    catalogue = key
end

return BidBoard
