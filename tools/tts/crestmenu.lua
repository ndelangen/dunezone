local CrestMenu = {}
local active, rows, whispers = nil, {}, {}

local function seatOf(color)
    if not Player[color] or not Player[color].seated then return end
    for seat, owner in ipairs(seats) do
        if color == owner then return seat end
    end
end

local function title(seat)
    local row = rows[seat]
    if not row then return seats[seat] end
    local name = row.name:gsub("[%[%]<>%c]", "")
    return name .. " (" .. seats[seat] .. ")"
end

local function identity(player)
    local id = player and player.steam_id
    if id and id ~= "" and id ~= 0 and id ~= "0" then return id end
end

local function present(color, id)
    return id and Player[color] and Player[color].seated and identity(Player[color]) == id
end

-- Clear the selection even when the same player returns to their seat.
function CrestMenu.changed(color)
    for from, request in pairs(whispers) do
        if color == from or color == request.to or not present(from, request.sender)
            or not present(request.to, request.recipient) then whispers[from] = nil end
    end
end

local function whisper(from, to)
    local color, target = seats[from], seats[to]
    local id, other = identity(Player[color]), identity(Player[target])
    whispers[color] = nil
    if not id or from == to or not present(target, other) then
        return Tabletop.notify("Whisper unavailable. Choose another seated player's crest. Ordinary chat is public.", color)
    end
    whispers[color] = {sender=id, to=target, recipient=other, started=Time and Time.time}
    Tabletop.notify("To message " .. title(to) .. ", type !whisper followed by your message within two minutes. " ..
        "Type !cancel to clear the recipient. Ordinary chat is public.", color)
end

local function deliver(text, sender, cancel)
    local color = sender.color
    local request = whispers[color]
    if cancel then
        whispers[color] = nil
        return Tabletop.notify("Whisper cancelled.", color)
    end
    local from, to = seatOf(color), request and seatOf(request.to)
    if not from or not to or request.sender ~= identity(sender) or not present(color, request.sender)
        or not present(request.to, request.recipient) or (request.started and Time.time - request.started >= 120) then
        whispers[color] = nil
        return Tabletop.notify("Whisper not sent. Right-click a player's crest and choose Whisper again.", color)
    end
    local body = text:match("^%s+(%S.*)$")
    if not body then return Tabletop.notify("Type !whisper followed by your message, or !cancel.", color) end
    whispers[color] = nil
    local message = body:gsub("%c", " "):gsub("%[", "［"):gsub("%]", "］"):gsub("<", "‹"):gsub(">", "›")
    printToColor("Whisper from " .. title(from) .. "   /   " .. message, request.to)
    Tabletop.notify("Whisper to " .. title(to) .. "   /   " .. message, color)
end

function CrestMenu.chat(text, sender)
    -- Reserve the prefix even before a save finishes loading. A missing
    -- recipient or a TTS error must never send a whisper to public chat.
    local lower = text:lower()
    local start = lower:match("^%s*!whisper()")
    local cancel = lower:match("^%s*!cancel%s*$")
    if not start and not cancel then return false end
    if not pcall(deliver, start and text:sub(start), sender, cancel) then
        pcall(function()
            whispers[sender.color] = nil
            Tabletop.notify("Whisper delivery unconfirmed. Check the seats.", sender.color)
        end)
    end
    return true
end

local function ping(from, to)
    local color, target = seats[from], seats[to]
    if from == to then return Tabletop.notify("Choose another player's crest to ping them.", color) end
    if not Player[target] or not Player[target].seated then return Tabletop.notify("Nobody is sitting at " .. title(to) .. ".", color) end
    local message = title(from) .. " pinged your crest."
    if broadcastToColor then broadcastToColor(message, target)
    else Tabletop.notify(message, target) end
    Tabletop.notify("Pinged " .. title(to) .. ".", color)
end

local function stormOrder(play, color)
    local ring, order = Storm.ring(), {}
    if not play.storm then return Tabletop.notify("The storm has no starting sector yet.", color) end
    for i in ipairs(seats) do
        order[i] = {seat=i, distance=Storm.distance(i, play.storm, play.count, ring)}
    end
    table.sort(order, function(a, b)
        if a.distance == b.distance then return a.seat < b.seat end
        return a.distance < b.distance
    end)
    local names = {}
    for i, item in ipairs(order) do names[i] = i .. ". " .. title(item.seat) end
    Tabletop.notify("Storm order from sector " .. (play.storm + 1) .. "\n" .. table.concat(names, "   "), color)
end

local function read(play, from, to)
    local row, color = rows[to], seats[from]
    if not row or not row.id then return Tabletop.notify("This save has no faction sheet for " .. title(to) .. ".", color) end
    Sheets.show("shield:" .. from, row, color, Shield.sheetPose(play, from))
end

local function payment(play, token, color)
    local face = token.getRotation().z
    if Payments.tryRotate(token, color, face, face) then
        Tabletop.notify("Type an amount on your crest first. Turn it to switch between payment and bribe. Flip to cancel.", color)
    end
end

local function eachCrest(play, apply)
    for _, token in ipairs(getObjects()) do
        local seat = tonumber((token.getGMNotes() or ""):match("^dz:faction:(%d+)$"))
        if seat and seats[seat] then apply(play, token, seat) end
    end
end

local function bind(play, token, to)
    local tag = token.getGMNotes()
    token.clearContextMenu()
    local function action(label, run)
        token.addContextMenuItem(label, function(color)
            if active ~= play or play.queue or token.isDestroyed() or token.getGMNotes() ~= tag then return end
            local from = seatOf(color)
            if from then run(from, color) end
        end)
    end
    action("Read faction sheet", function(from) read(play, from, to) end)
    action("Whisper", function(from) whisper(from, to) end)
    action("Ping player", function(from) ping(from, to) end)
    action("Offer alliance", function(from, color)
        if Tabletop.privateZone(token) or (token.held_by_color and token.held_by_color ~= "") then
            return Tabletop.notify("Set the crest on the public table first.", color)
        end
        Alliance.offer(play, from, to, color)
    end)
    action("Storm order", function(_, color) stormOrder(play, color) end)
    if play.tanks and #play.tanks > 0 then
        action(play.manualTanks and "Sort the tanks by faction" or "Arrange the tanks by hand", function()
            Tanks.toggleSort(play)
            eachCrest(play, bind)
        end)
    end
    action("Switch payment or bribe", function(from, color)
        if from ~= to then return Tabletop.notify("Use your own crest to pay.", color) end
        if not Motion.busy(token) then payment(play, token, color) end
    end)
    action("Bidding and movement", function(_, color)
        Tabletop.notify("Before bidding, flip your crest face down to sit out. During Shipment and Movement, flip your crest on the turn track when you finish. Flip again to undo.", color)
    end)
end

function CrestMenu.start(play)
    active, rows, whispers = play, {}, {}
    for _, row in ipairs(play.order or {}) do rows[row.seat] = row end
    eachCrest(play, bind)
end

return CrestMenu
