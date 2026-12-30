local BidBoard = {}
local paper, gold = "#FFF3D5", "#FFD285"
local actions, serial = {}, 0
local face, current, catalogue, picker

local function label(value)
    return (tostring(value):gsub("[%[%]<>%z\1-\31\127]", ""):gsub("&", "&amp;"))
end

function BidBoard.action(id, bid)
    local view = current
    if not view then return end
    if view.bid ~= bid then return end
    if view.setup then return actions[id] end
    if not bid or view.turn ~= bid.turn or view.high ~= bid.high
        or view.lot ~= bid.lot or view.amount ~= bid.amount then return end
    if picker and picker.choice == Bidder.choosing(bid) and picker.actions[id] then
        return picker.actions[id]
    end
    return actions[id]
end

local function hide()
    face, current, catalogue, actions = nil, nil, nil, {}
    BidNeedle.clear()
end

local function openingSeats(play, bid, stations, waiting, manual)
    if manual and bid.turn then return end
    if not manual and not bid.turn and not waiting then return end
    if bid.turn and not Bidder.canOpen(play, bid) then return end
    local rows, eligible, ids = {}, {}, {}
    for _, row in ipairs(BidCounts.inOrder(play)) do
        local station = stations[tostring(row.seat)]
        local taking = not manual and not bid.turn and bid.high == row.seat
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
    local step = choosing and math.min(110, 534/columns) or math.min(#rows > 8 and 55 or 84, 500/columns)
    for i, row in ipairs(rows) do
        local line, col = math.floor((i-1)/columns), (i-1)%columns
        local count = math.min(columns, #rows-line*columns)
        local x = (col-(count-1)/2)*step
        local y = choosing and (#rows > 8 and (.5-line)*step or 0) or (#rows > 8 and -52-line*step or -79)
        local active, crest = row.seat == selected, faces[row.seat]
        local size = step * (active and 1 or .82)
        local hint = (label(row.name):gsub('"', "&quot;"))
        local attr = string.format('position="%.2f %.2f -1017" width="%.2f" height="%.2f" %s tooltip="Start bid at %s" tooltipPosition="Above"',
            x, y, size, size, click(row.seat), hint)
        if crest then
            xml[#xml+1] = string.format('<Image image="%s" %s color="%s"/>', crest, attr,
                active and "#FFFFFF" or "#C7B79E")
        else
            xml[#xml+1] = string.format('<Text %s fontSize="%d" color="%s">%s</Text>',
                attr, math.floor(size*.47), active and gold or paper, label(row.name:sub(1,2)))
        end
    end
end

-- Receiving spice is independent of hand limits and whose crest is face up.
local function paymentPanel(play, choice, assets, faces, key)
    local rows, targets = {}, {}
    local title = string.format("Pay %d spice", choice.price)
    for _, row in ipairs(BidCounts.inOrder(play)) do
        if row.seat ~= choice.seat then
            rows[#rows+1] = row
        elseif choice.color ~= seats[choice.seat] then
            title = string.format("%s pays %d spice", label(row.name), choice.price)
        end
    end
    local columns = #rows > 8 and 3 or math.min(2, math.max(1, #rows))
    local pitch = columns == 1 and 288 or columns == 2 and 226 or 204
    local width, height = columns*pitch+48, math.ceil(#rows/columns)*62+156
    local function target(payee)
        serial = serial + 1
        local id = "bidPay" .. serial
        targets[id] = {payee=payee}
        return id
    end
    local xml = BidPanel.frame("bidPayment", choice.color, width, height)
    BidPanel.heading(xml, width, height/2-42, title, 25)
    for i, row in ipairs(rows) do
        local line = math.floor((i-1)/columns)
        local cells = math.min(columns, #rows-line*columns)
        local x = ((i-1)%columns-(cells-1)/2)*pitch
        local y = height/2-102-line*62
        local crest = faces[row.seat]
        local icon = crest and string.format(
            '<Image image="%s" position="%d 0 0" width="42" height="42" raycastTarget="false"/>',
            crest, 34-pitch/2) or ""
        local name = label(row.name)
        xml[#xml+1] = string.format([[
            <Panel position="%d %d 0" width="%d" height="54">
                <Button id="%s" onClick="bidChoice" width="%d" height="54" tooltip="Pay %s" colors="#382D24|#725434|#49392C|#332923"/>
                %s
                <Text position="%d 0 0" width="%d" height="42" alignment="%s" color="#FFF0D3"
                    fontSize="18" resizeTextForBestFit="true" resizeTextMinSize="10" resizeTextMaxSize="18"
                    raycastTarget="false">%s</Text>
            </Panel>
]], x, y, pitch-8, target(row.seat), pitch-8, name:gsub('"', "&quot;"), icon,
            crest and 24 or 0, pitch-76, crest and "MiddleLeft" or "MiddleCenter", name)
    end
    xml[#xml+1] = string.format([[
            <Panel position="0 %d 0" width="%d" height="1" color="#9B7849"/>
            <Button id="%s" onClick="bidChoice" position="-72 %d 0" width="132" height="40"
                colors="#49392C|#725434|#322720|#332923" textColor="#FFE1A8" fontSize="18">Cancel</Button>
            <Button id="%s" onClick="bidChoice" position="72 %d 0" width="132" height="40"
                colors="#49392C|#725434|#322720|#332923" textColor="#FFE1A8" fontSize="18">Bank</Button>
]], 77-height/2, width-56, target("cancel"), 44-height/2, target(0), 44-height/2)
    return {choice=choice, actions=targets, xml=BidPanel.finish(xml), assets=assets, key=key}
end

function BidBoard.show(anchor, play, stations, busy, waiting, count)
    local auction, bid = play.auction, play.bidder
    local assets, faces, key = BidCounts.show(anchor, play, stations, auction.standalone)
    local choice = stations and not busy and bid and Bidder.choosing(bid)
    if not choice then picker = nil
    elseif not picker or picker.choice ~= choice or picker.key ~= key then
        picker = paymentPanel(play, choice, assets, faces, key)
    end
    BidJournal.update(play, stations, picker)
    -- Taking a card briefly empties the current well. Keep the same face and
    -- its loaded crest images while the next card slides into place.
    if stations and busy and face and not face.isDestroyed() and not auction.returning then
        actions, current = {}, nil
        BidNeedle.time(nil)
        return
    end
    if not stations or not play.tanks or auction.returning then return hide() end

    local setup = not bid or not bid.lot or bid.lot ~= auction.current or not (bid.turn or bid.high)
    local prepared = auction.prepared and auction.prepared == play.phaseStep
    local active = not setup and bid or {}
    local left = not prepared and active.turn and not active.paused and not auction.untimed and active.seconds or nil
    busy = busy or active.paused
    local nextFace = BidNeedle.show(play, active, left)
    local payment = active.high and not active.turn and Bidder.paymentStatus(play, bid)
    local winner = active.high and not active.turn and stations[tostring(active.high)]
    local manual = auction.standalone ~= nil or auction.count == 0
    local bonus = not manual and winner and winner.held + 2 <= winner.limit and BidPowers.bonus(play, bid)
    local rows, selected, candidates
    if manual or not setup then rows, selected, candidates = openingSeats(play, active, stations, waiting, manual) end
    local finished = auction.closed ~= nil and auction.closed == play.phaseStep
    if face == nextFace and catalogue == key and current and current.bid == bid and current.turn == active.turn
        and current.amount == active.amount and current.lot == active.lot and current.busy == busy
        and current.payment == payment and current.bonus == bonus and current.paused == active.paused
        and current.selected == selected and current.candidates == candidates and current.setup == setup
        and current.prepared == prepared and current.finished == finished and current.extra == auction.standalone
        and current.count == count and current.override == auction.count and current.fewer == auction.fewer
        and current.untimed == auction.untimed and current.high == active.high then return end
    if face ~= nextFace then catalogue = nil end
    face, actions = nextFace, {}
    current = {bid=bid, turn=active.turn, lot=active.lot, amount=active.amount, high=active.high,
        selected=selected, candidates=candidates, setup=setup, prepared=prepared, finished=finished, extra=auction.standalone,
        count=count, override=auction.count, fewer=auction.fewer,
        busy=busy, paused=active.paused, untimed=auction.untimed, payment=payment, bonus=bonus}

    local names, xml = {}, {}
    for _, row in ipairs(play.tanks) do names[row.seat] = row.name end
    local function click(action)
        if not action or busy and action ~= "options" and action ~= "dismiss" and action ~= "history" then return 'raycastTarget="false"' end
        serial = serial + 1
        local id = "bid" .. serial
        actions[id] = action
        return 'id="' .. id .. '" raycastTarget="true" onClick="Global/bidChoice"'
    end
    local function text(x, y, width, size, color, value, action, kind)
        local attr = click(action)
        if BidType.print(xml, x, y, width, size, color, value, kind or "action") then
            color = color .. "00"
        end
        xml[#xml+1] = string.format(
            '<Text position="%d %d -1016" width="%d" height="%d" fontSize="%d" fontStyle="Bold" color="%s" %s>%s</Text>',
            x, y, width, math.max(40, size+12), size, color, attr, label(value))
    end

    local function draw()
        if auction.standalone then
            text(-123, -254, 108, 27, gold, "History", "history")
            text(0, -254, 108, 27, gold, "Options", "options")
            text(123, -254, 108, 27, gold, "Close", "dismiss")
        else
            text(0, -282, 192, 32, gold, "Options", "options")
        end
        if catalogue ~= key then nextFace.UI.setXml(table.concat(xml), BidType.assets(assets))
        else nextFace.UI.setXml(table.concat(xml)) end
        catalogue = key
    end
    if setup then
        if manual and rows then
            text(0, 216, 458, 52, gold, "Start bid at")
            crestRow(xml, rows, selected, faces, click, true)
            return draw()
        elseif manual or prepared and bid and bid.lot and not bid.turn then
            text(0, 216, 460, 46, gold, manual and "Start bid at" or "Cards ready", nil, "title")
            text(0, 30, 488, 40, paper, "Waiting for players", nil, "title")
            if not manual then text(0, -65, 466, 30, gold, "Flip a crest to join", nil, "title") end
            return draw()
        end
        text(0, 216, 458, 46, gold, finished and "Bidding over" or "Treachery", nil, "title")
        local adjust = count > 1
        text(-167, 38, 110, 64, adjust and gold or "#856E52", "-", adjust and {count=count-1})
        text(0, 38, 200, 154, paper, tostring(count), nil, "price")
        text(167, 38, 110, 64, count < #available and gold or "#856E52", "+",
            count < #available and {count=count+1})
        local mode = auction.count and "Cards" or auction.fewer and "Auto -1" or "Auto"
        text(0, -86, 260, 37, gold, mode)
        if auction.count or auction.fewer then text(157, -86, 112, 28, paper, "Auto", "auto") end
        text(0, -210, 390, 46, count > 0 and paper or "#856E52", "Lay out cards", count > 0 and "layout")
        return draw()
    end
    local title = prepared and names[bid.turn] .. " opens"
        or bid.turn and names[bid.turn] .. " to bid" or names[bid.high] .. " wins"
    local status = bid.turn and bid.paused and "Paused"
    local titleWidth = status and 342 or 464
    text(status and -55 or 0, 216, titleWidth, math.min(47,math.floor(titleWidth*1.72/#title)), gold, title, nil, "title")
    if status then text(185, 216, 112, 25, paper, status) end

    -- The long hand follows the turn. The centre keeps the leading faction's
    -- crest until someone outbids them, even if they turn their token over.
    local crest = faces[bid.high or bid.turn]
    if prepared then
        text(0, 83, 446, 42, paper, "Cards ready")
    elseif crest then
        local size = rows and 130 or 246
        xml[#xml+1] = string.format('<Image image="%s" position="%d %d -1013" width="%d" height="%d" %s/>',
            crest, rows and -87 or -137, rows and 83 or 4, size, size, click(bid.turn and "raise"))
    end
    local amount = bid.high and tostring(bid.amount) or "Bid"
    local caption = bid.high and names[bid.high] or "Set amount"
    local x = crest and (rows and 90 or 133) or 0
    if not prepared then
        text(x, rows and 83 or 35, rows and 195 or 261, math.min(rows and 117 or 151,math.floor(402/#amount)),
            paper, amount, bid.turn and "amount", bid.high and "price" or "action")
    end
    if rows then
        local prompt = (manual or bid.turn) and "Start bid at" or "Start bid at " .. names[selected]
        text(0, #rows > 8 and -2 or -10, 478, math.min(32, math.floor(810/#prompt)),
            gold, prompt, nil, (manual or bid.turn) and "action" or "title")
        crestRow(xml, rows, selected, faces, click)
    else
        text(x, -88, 256, math.min(38,math.floor(449/#caption)), gold, caption, bid.turn and "amount", bid.high and "title" or "action")
    end
    local actionY = auction.standalone and -196 or -210
    if prepared then
        text(0, -210, 388, 47, paper, "Start bidding", "start")
    elseif bid.turn then
        text(-165, actionY, 110, 57, bid.start and gold or "#856E52", "-", bid.start and "lower")
        text(-55, actionY, 110, 57, gold, "+", "raise")
        text(133, actionY, 210, 49, paper, bid.start and "Confirm" or "Pass", "finish")
    elseif manual then
        text(0, actionY, 260, 42, gold, payment or "Pay", not payment and "pay")
    elseif bonus and not busy then
        text(0, -184, 238, 32, gold, payment or "Pay", not payment and "pay")
        text(-132, -234, 110, 36, paper, "Take", "finish")
        text(56, -234, 235, 34, paper, "Take + bonus", "bonus")
    elseif not busy then
        text(-110, -210, payment and 202 or 170, payment and 31 or 48, gold, payment or "Pay", not payment and "pay")
        text(110, -210, 170, 48, paper, "Take", "finish")
    else
        text(0, -210, 270, 54, paper, "Dealing", "finish")
    end
    draw()
end

return BidBoard
