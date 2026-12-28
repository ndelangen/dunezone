local Bidder = {}
local x, z = -13, -13.16
local gold, mint = Pieces.tint("#F5C572"), Pieces.tint("#87DFD6")
local parts

local function findParts()
    parts = {}
    for _, piece in ipairs(getObjects()) do
        local key = (piece.getGMNotes() or ""):match("^dz:bidder:(.+)$")
        if key then
            piece.interactable = key == "coin"
            parts[key] = piece
        end
    end
end

local function part(key, offset, color, size)
    if parts[key] and not parts[key].isDestroyed() then return parts[key] end
    local dial = key == "coin"
    local d = offset / math.sqrt(2)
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

local function open(lot, first)
    return {lot = lot, opener = first, turn = first, amount = 0, passed = {}}
end

local function nextSeat(play, eligible, after)
    local ring = Storm.ring()
    local function rank(seat)
        return Storm.distance(seat, play.storm, play.count, ring)
    end
    local function before(a, b)
        if rank(a) == rank(b) then return a < b end
        return rank(a) < rank(b)
    end
    local first, following
    for seat in pairs(eligible) do
        if not first or before(seat, first) then first = seat end
        if after and before(after, seat) and (not following or before(seat, following)) then following = seat end
    end
    return following or first
end

-- A pass lasts until someone raises. Flipping a crest never cancels a standing bid.
local function contested(bid, eligible)
    for seat in pairs(eligible) do
        if seat ~= bid.high and not bid.passed[tostring(seat)] then return true end
    end
    return false
end

local function advance(play, bid, eligible)
    bid.start = nil
    bid.turn = contested(bid, eligible) and nextSeat(play, eligible, bid.turn) or nil
end

local function change(bid, amount)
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
    elseif not bid.opener then
        title, hint = "No bidders", "Flip a crest to join"
    elseif bid.turn then
        if bid.high then high = bid.amount .. "   /   " .. name(bid.high) end
        hint = bid.start and "Flip to hand over" or "Turn to bid   /   Flip to pass"
    end
    local tint = Pieces.tint((rows[bid.turn or bid.high] or {}).color)
    tint.r, tint.g, tint.b = tint.r * 0.38, tint.g * 0.38, tint.b * 0.38
    local coin = part("coin", 0, tint)
    coin.setColorTint(tint)
    coin.setName(title .. "   /   " .. high)
    coin.setDescription("Type your bid or turn to raise or lower it. Flip to pass or end your turn.\nThe winner can flip to take the card or move it by hand. Pay separately.\nThe host can restart this card by dropping the hammer on a face-up faction token.")
    part("turn", 1.86, mint, 26).TextTool.setValue(title)
    part("high", -1.19, gold, 27).TextTool.setValue(high)
    part("hint", -1.66, mint, 19).TextTool.setValue(hint)
end

-- Only the public bid and the offered card's GUID survive a save.
function Bidder.sync(play, eligible, action, color, value)
    if not parts then findParts() end
    if not eligible or not play.tanks then
        for _, piece in pairs(parts) do if not piece.isDestroyed() then piece.destruct() end end
        parts, play.bidder = {}, nil
        return
    end
    local lot, bid = play.auction.current, play.bidder
    if not lot and not bid then return end
    -- A flip that closes the bidding can never also take the card.
    local claim = action == "flip" and lot and bid and bid.lot == lot and not bid.turn
        and bid.high and bid.amount > 0
    local winner
    if not lot then
        if bid.turn then bid.high, bid.amount = nil, 0 end
        bid.lot, bid.turn, bid.start = nil, nil, nil
    elseif not bid or bid.lot ~= lot or not bid.opener then
        bid = open(lot, nextSeat(play, eligible, bid and bid.opener))
    elseif bid.turn and not eligible[bid.turn] then
        advance(play, bid, eligible)
    elseif bid.turn and not bid.start and not contested(bid, eligible) then
        bid.turn = nil
    end
    if action then
        local coin = parts.coin
        local host = Player[color] and Player[color].host
        if action == "drop" or action == "reset" then
            local seat = action == "drop" and host and underCoin(eligible)
            if seat then bid = open(lot, seat) end
            coin.setPositionSmooth({x, 0.67, z}, false, true)
        elseif bid.turn or claim then
            local owner = seats[bid.turn or bid.high]
            local holder = Player[owner]
            if color ~= owner and not (host and holder and not holder.seated) then
                printToColor(claim and "Only " .. owner .. " can take this card."
                    or "Wait for " .. owner .. " to finish bidding.", color)
            elseif claim then
                winner = owner
            elseif action == "flip" then
                if bid.high ~= bid.turn then bid.passed[tostring(bid.turn)] = true end
                advance(play, bid, eligible)
            else
                change(bid, action == "type" and value or bid.amount + value)
            end
        end
        Wait.frames(function()
            if not coin.isDestroyed() then coin.setRotationSmooth({0, 45, 0}, false, true) end
        end, 16)
    end
    play.bidder = bid
    display(play, bid)
    return winner
end

return Bidder
