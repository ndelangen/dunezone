-- Use the reserve tray's fixed origin. Its collider stays below the table
-- and only the action words accept clicks. No extra tokens to pick up.
local BidBoard = {}
local paper, gold, quiet = "#F4E9CE", "#F8C574", "#BEB4A1"
local actions, serial = {}, 0

local function label(value)
    return (tostring(value):gsub("[%[%]<>%z\1-\31\127]", ""):gsub("&", "&amp;"))
end

local function seconds(left)
    return tostring(math.ceil(left)) .. "s"
end

function BidBoard.time(anchor, left)
    if anchor and not anchor.isDestroyed() and anchor.UI.setValue and not anchor.UI.loading then
        anchor.UI.setValue("bidClock", seconds(left))
    end
end

function BidBoard.action(id, bid)
    local command = actions[id]
    if command and command.bid == bid and bid and command.turn == bid.turn
        and command.lot == bid.lot and command.amount == bid.amount then return command.action end
end

local function inOrder(play)
    local rows, names, rank = {}, {}, {}
    local ring = Storm.ring()
    for _, row in ipairs(play.tanks or {}) do
        rows[#rows+1], names[row.seat] = row, row.name
        rank[row.seat] = Storm.distance(row.seat, play.storm, play.count, ring)
    end
    table.sort(rows, function(a,b)
        if rank[a.seat] == rank[b.seat] then return a.seat < b.seat end
        return rank[a.seat] < rank[b.seat]
    end)
    return rows, names
end

function BidBoard.show(anchor, play, stations, busy)
    actions = {}
    if not anchor or anchor.isDestroyed() then return end
    if not stations or not play.tanks then return anchor.UI.setXml("") end
    local auction, bid = play.auction, play.bidder
    local rows, names = inOrder(play)
    local lot = bid and bid.lot and bid.lot == auction.current and bid
    local seen = {}
    for _, seat in ipairs(BidPeeks.names(play, auction.current)) do seen[seat] = true end
    local xml = {}
    local function strip(y, width, height, color)
        xml[#xml+1] = string.format('<Panel position="117 %d -106" width="%d" height="%d" color="%s" raycastTarget="false" />',
            -183-y, width, height, color)
    end
    local function text(x, y, width, size, color, value, align, action)
        local attr = 'raycastTarget="false"'
        if action == "clock" then
            attr = attr .. ' id="bidClock"'
        elseif action then
            serial = serial + 1
            local id = "bid" .. serial
            actions[id] = {action=action, bid=bid, turn=bid.turn, lot=bid.lot, amount=bid.amount}
            attr = 'id="' .. id .. '" raycastTarget="true" onClick="Global/bidChoice"'
        end
        xml[#xml+1] = string.format(
            '<Text position="%d %d -109" width="%d" height="42" fontSize="%d" fontStyle="Bold" alignment="%s" color="%s" %s>%s</Text>',
            117+x, -183-y, width, size, align or "MiddleCenter", color, attr, label(value))
    end
    local manual = auction.count == 0
    local title = manual and "Manual bidding" or auction.closed and auction.closed == play.phaseStep and "Bidding closed" or "Bidding"
    if lot and lot.opener then title = "Lot " .. (auction.number or 1) .. "  /  " .. names[lot.opener] .. " opens" end
    local spacing = math.min(47, math.floor(310 / math.max(1,#rows)))
    local bottom = 85 + #rows*spacing
    strip(math.floor((bottom+54)/2), 466, bottom+54, "#11141AF5")
    strip(0, 446, 2, "#94744D")
    text(-42, 28, 340, math.min(23, math.floor(615/#title)), gold, title, "MiddleLeft")
    if lot and lot.turn then
        text(173, 28, 86, auction.untimed and 18 or 25, paper, auction.untimed and "No timer" or seconds(bid.seconds), nil, "clock")
    end
    text(-121, 66, 182, 18, quiet, "Faction", "MiddleLeft")
    text(5, 66, 64, 18, quiet, "Hand")
    text(79, 66, 84, 18, quiet, "Peek")
    text(168, 66, 94, 18, quiet, "Bid", "MiddleRight")
    for i, row in ipairs(rows) do
        local key = tostring(row.seat)
        local station = stations[key]
        local active, high = lot and bid.turn == row.seat, lot and bid.high == row.seat
        local last = lot and bid.offers and bid.offers[key]
        local passed = lot and bid.passed and bid.passed[key]
        local status = station.full and "Full" or station.down and "Flipped" or passed and "Pass" or ""
        local amount = high and bid.amount or last
        if amount then status = tostring(amount) .. (status ~= "" and "  " .. status or "") end
        local y = 85 + math.floor((i-.5)*spacing)
        local ink = active and gold or (station.down or station.full) and quiet or paper
        local size = math.min(22, spacing-6)
        if active then strip(y, 446, spacing-2, "#453523") end
        text(-121, y, 182, math.min(size, math.floor(323/math.max(1,#row.name))), ink, row.name, "MiddleLeft")
        text(5, y, 64, size-1, ink, station.held .. "/" .. station.limit)
        if seen[row.seat] then text(79, y, 84, size-2, gold, "Seen") end
        local bidSize = math.min(high and size+3 or size-2, math.floor(177/math.max(1,#status)))
        text(164, y, 102, bidSize, high and gold or ink, status, "MiddleRight")
    end
    strip(bottom, 430, 1, "#826D50")
    local result = lot and lot.high and (names[lot.high] .. "   " .. lot.amount .. " spice") or "No bids"
    if manual then result = "Bid by hand"
    elseif auction.returning then result = "Returning cards"
    elseif lot and lot.unsold then result = "Put the card back"
    elseif not lot then result = auction.closed and auction.closed == play.phaseStep and "No sale" or "Waiting for a card"
    elseif not lot.opener then result = "No eligible bidders" end
    text(-103, bottom+27, 218, math.min(21, math.floor(384/#result)), paper, result, "MiddleLeft")
    if not busy and lot and lot.turn then
        -- TTS's object font drops the Unicode minus sign.
        if bid.start then text(36, bottom+27, 51, 24, gold, "-1", nil, "lower") end
        text(92, bottom+27, 52, 24, gold, "+1", nil, "raise")
        text(167, bottom+27, 95, 22, gold, bid.start and "Confirm" or "Pass", nil, "finish")
    elseif not busy and lot and lot.high then
        text(167, bottom+27, 95, 22, gold, "Take", nil, "finish")
    end
    anchor.UI.setXml(table.concat(xml))
end

return BidBoard
