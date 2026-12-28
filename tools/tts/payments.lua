local Payments = {}
local row, crest, target, labelDepth = 7.6, 4.67, 2.28, 9.27
local brass = Pieces.tint("#EABA71")
local aqua = Pieces.tint("#88DDD2")

-- A dark emblem disappears on the felt. Lighten just the inlay, leaving
-- faction colours on the token faces, edges and cases untouched.
local function inlay(hex)
    local ink, accent = Pieces.tint(hex), Pieces.tint(gameColors.pieceAccent)
    local brightness = ink.r * 0.21 + ink.g * 0.72 + ink.b * 0.07
    local mix = math.max(0, 0.5 - brightness)
    for _, key in ipairs({"r", "g", "b"}) do
        ink[key] = ink[key] + mix * (accent[key] - ink[key])
    end
    return ink
end

local function phase(play)
    if not play.phases or #play.phases == 0 then return end
    local step = play.phases[(play.phaseStep or 0) % #play.phases + 1]
    if not step.before then return step.id end
end

-- The native text origin is above the first line. Centre longer phase
-- instructions between the emblem and crest, clear of the alliance card.
function Payments.caption(label, play, seat, hand)
    local paid = play.payments and play.payments["dz:faction:" .. seat]
    local mode = paid and "Payments" or "Bribes"
    local id = phase(play)
    local extended = id == "bidding" or id == "choam-charity" or id == "spice-collection"
    local q = Tabletop.station(play.count, tonumber(seat), extended and 3.7 or crest, labelDepth)
    local p = label.getPosition()
    if math.abs(p.x-q.x) + math.abs(p.z-q.z) > 0.01 then label.setPosition({q.x, 0.54, q.z}) end
    if id == "bidding" and hand then mode = mode .. "   " .. hand
    elseif id == "choam-charity" then mode = "Flip for 1 / " .. mode
    elseif id == "spice-collection" then mode = "Collect / " .. mode end
    label.TextTool.setValue(mode)
end

function Payments.place(place, seat, name, definition, spice, warn)
    local data = definition.data
    local contents = {}
    for i = 1, math.min(500, data.rules.spiceCount) do contents[i] = Pieces.spice(spice.front) end
    local purse = Pieces.bag("Spice", contents, gameColors.spiceStack, spice.front, true)
    purse.GMNotes = "dz:purse:" .. seat
    place(purse, 6.15, 2.6)
    if not definition.token or not definition.tokenBack then
        warn("Missing faction token for " .. name)
        return
    end
    local token = Pieces.tile(name, definition.token, definition.tokenBack, 1.9, false, data.themeColor)
    token.Hands, token.HideWhenFaceDown = false, false
    token.GMNotes = "dz:faction:" .. seat
    token.Description = "Type an amount. Drop this crest on another crest or the bank to pay. Turn for a bribe. Flip to cancel.\n"
        .. "Drop on your shield to open or close your faction sheet.\n"
        .. "In battle, drop on your revealed wheel to pay its spice cost to the bank.\n"
        .. "Drop troops here to return them. Turn to receive bribes or payments. Flip to sit out of bidding.\n"
        .. "At CHOAM Charity, flip for one spice or type your claim.\n"
        .. "During collection, drop this crest on a spice pile to collect it.\n"
        .. (data.rules.startText or "")
    place(token, crest, row)
    place({
        Name = "3DText", GMNotes = "dz:receive:" .. seat, Locked = true, Tooltip = false, DragSelectable = false,
        Text = {Text = "Bribes", fontSize = 25, colorstate = brass},
        Transform = {rotX = 90, rotY = 0, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
    }, crest, labelDepth)
    if definition.emblemObj then
        -- The OBJ starts at the corner of its 100-unit square. Sink it flush with the felt.
        place({
            Name = "Custom_Model", GMNotes = "dz:bribes:" .. seat, Nickname = name .. " bribes",
            ColorDiffuse = inlay(data.themeColor), Locked = true, DragSelectable = false,
            CustomMesh = {
                MeshURL = Pieces.model(definition.emblemObj), Convex = false, MaterialIndex = 3,
                TypeIndex = 4, CastShadows = false
            },
            Transform = {rotX = 0, rotY = 180, rotZ = 0, scaleX = 0.015, scaleY = 0.002, scaleZ = 0.015}
        }, target - 0.75, row - 0.75)
    end
end

local orders, explained = {}, {}

-- A number on a crest is an instruction for its next drop, never an IOU
-- that survives a change of seat, a phase change or a saved game.
function Payments.cancel(seat)
    if not seat then
        for i in pairs(orders) do Payments.cancel(i) end
        return
    end
    local order = orders[seat]
    orders[seat] = nil
    if order and not order.token.isDestroyed() then order.token.UI.setXml("") end
end

local function mark(order)
    local back = order.token.is_face_down
    local verb = order.bribe and "Bribe" or "Pay"
    order.token.UI.setXml(string.format(
        '<Text position="0 62 %d" rotation="0 %d 180" visibility="%s" width="370" height="90" fontSize="66" scale="0.4 0.4 0.4" color="#FFEBB9" outline="#12232B" outlineSize="5 5" raycastTarget="false">%s %d</Text>',
        back and 9 or -17, back and 180 or 0, order.color, verb, order.amount))
end

local function display(label, play, seat)
    if phase(play) ~= "bidding" then Payments.caption(label, play, seat) end
    label.setColorTint(play.payments["dz:faction:" .. seat] and aqua or brass)
end

function Payments.start(play)
    play.payments = play.payments or {}
    for _, object in ipairs(getObjects()) do
        local seat = object.getGMNotes():match("^dz:receive:(%d+)$")
        if seat then display(object, play, seat) end
        local station = tonumber(object.getGMNotes():match("^dz:bribes:(%d+)$"))
        if station and play.order then
            for _, row in ipairs(play.order) do
                if station == row.seat then object.setColorTint(inlay(row.color)) end
            end
        end
        if object.getGMNotes():match("^dz:faction:%d+$") then object.UI.setXml("") end
    end
end

local function find(tag)
    for _, other in ipairs(getObjects()) do
        if other.getGMNotes() == tag then return other end
    end
end

local function owner(object, color)
    local seat = tonumber((object.getGMNotes() or ""):match("^dz:faction:(%d+)$"))
    if seat and Tabletop.canAct(seat, color) then return seat end
end

-- A face-down crest also opts the seat out of the auction. Guard the physical
-- rotation itself, before another handler can read the changed face.
function Payments.tryRotate(object, color, flip, oldFlip)
    if not (object.getGMNotes() or ""):match("^dz:faction:%d+$") then return true end
    local seat = owner(object, color)
    if not seat then return false end
    local order = orders[seat]
    if not order then return true end
    if flip ~= oldFlip then
        Payments.cancel(seat)
    else
        order.bribe = not order.bribe
        mark(order)
    end
    return false
end

-- A player can also drop a whole stack straight into a case or the bank.
function Payments.enter(bag, coins)
    local tag = bag.getGMNotes()
    if tag ~= "dz:bank" and not tag:match("^dz:purse:") then return end
    if coins.getGMNotes() ~= "dz:spice" or coins.getQuantity() < 2 then return end
    local id = coins.getGUID()
    Wait.frames(function()
        if bag.isDestroyed() then return end
        for _, piece in ipairs(bag.getObjects()) do
            if piece.guid == id then
                local q = bag.getPosition()
                bag.takeObject({
                    guid = id, position = {q.x, q.y + 1, q.z}, smooth = false,
                    callback_function = function(stack) Pieces.deposit(stack, bag) end
                })
                return
            end
        end
    end, 1)
end

local function withdraw(source, amount, color, pos, destination, confirm)
    local selected = Pieces.looseTiles(source, "dz:spice")
    if #selected < amount then
        Tabletop.notify("There isn't enough loose spice in that case.", color)
        return false
    end
    local remaining, delivered = amount, 0
    local function finish(count)
        remaining = remaining - count
        if remaining > 0 then return end
        if confirm then
            confirm(delivered)
        elseif delivered ~= amount then
            Tabletop.notify("Your case received " .. delivered .. " of " .. amount .. " spice.", color)
        end
    end
    local function receive(coin)
        if remaining <= 0 then return end
        if coin and not coin.isDestroyed() then
            if coin.getQuantity() <= 1 and (not destination or
                (not destination.isDestroyed() and destination.putObject(coin))) then
                delivered = delivered + 1
            elseif not source.isDestroyed() then
                source.putObject(coin)
            end
        end
        finish(1)
    end
    for i = amount, 1, -1 do
        local coin = source.takeObject({
            index = selected[i], smooth = false, callback_function = receive,
            position = {pos.x, pos.y + 0.13 * i, pos.z}
        })
        if not coin then finish(i) break end
    end
    -- If TTS loses a callback, report the partial transfer and leave any
    -- loose coins alone. Late callbacks must not resume a manual settlement.
    if remaining > 0 then
        Wait.time(function()
            if remaining > 0 then finish(remaining) end
        end, 10)
    end
    return true
end

local function charity(seat, amount, color)
    local bank, purse = find("dz:bank"), find("dz:purse:" .. seat)
    if not bank or not purse then return Tabletop.notify("Check the spice bank and your spice case.", color) end
    local p = purse.getPosition()
    withdraw(bank, amount, color, {x=p.x, y=p.y+0.75, z=p.z}, purse)
end

function Payments.number(object, color, number, play)
    local seat = owner(object, color)
    if not seat then return false end
    Payments.cancel(seat)
    if object.held_by_color and object.held_by_color ~= "" and object.held_by_color ~= color then return true end
    if number < 1 or number % 1 ~= 0 then return true end
    if phase(play) == "choam-charity" then
        charity(seat, number, color)
        return true
    end
    local order = {token=object, color=color, amount=number}
    orders[seat] = order
    mark(order)
    if not explained[color] then
        Tabletop.notify("Drop your crest on another crest or the bank to pay. Turn to switch to a bribe. Flip to cancel.", color)
        explained[color] = true
    end
    return true
end

function Payments.rotate(object, flip, oldFlip, play, color)
    local seat = owner(object, color)
    if not seat then return end
    if flip ~= oldFlip then
        if phase(play) ~= "choam-charity" then return end
        charity(seat, 1, color)
    else
        local tag = object.getGMNotes()
        play.payments = play.payments or {}
        play.payments[tag] = not play.payments[tag]
        local label = find("dz:receive:" .. seat)
        if label then display(label, play, seat) end
    end
    Wait.frames(function()
        if object and not object.isDestroyed() then
            Motion.home(object, nil, {0, 180 - (seat - 1) * 360 / play.count, oldFlip})
        end
    end, 16)
end

local function spice(object)
    if object.type ~= "Stack" then return object.getGMNotes() == "dz:spice" end
    local coins = object.getObjects()
    for _, coin in ipairs(coins) do
        if coin.gm_notes ~= "dz:spice" then return false end
    end
    return #coins > 0
end

Payments.isSpice = spice

local function close(p, q, radius)
    return (p.x - q.x)^2 + (p.z - q.z)^2 <= radius^2
end

local function station(play, seat, offset)
    return Tabletop.station(play.count, seat, offset, row)
end

local function home(token, play, seat)
    local p = station(play, seat, crest)
    Motion.home(token, {p.x, 0.74, p.z})
end

-- A battle payment uses the owner's own crest. Never spend for an empty
-- seat or intercept a typed order, even when it misses its intended target.
function Payments.battleSeat(token, color)
    local seat = owner(token, color)
    if seat and seats[seat] == color and not orders[seat] then return seat end
end

function Payments.inBattle(play)
    return phase(play) == "battle"
end

function Payments.bank(seat, amount, confirm)
    local bank, purse = find("dz:bank"), find("dz:purse:" .. seat)
    if not bank or not purse or (bank.held_by_color and bank.held_by_color ~= "")
        or (purse.held_by_color and purse.held_by_color ~= "") then
        Tabletop.notify("Put the bank and your spice case on the table first.", seats[seat])
        return false
    end
    local p = bank.getPosition()
    return withdraw(purse, amount, seats[seat], {x=p.x,y=p.y+0.75,z=p.z}, bank, confirm)
end

Payments.home = home

local function bribe(object, play, seat)
    local p = station(play, seat, target)
    for _, other in ipairs(getObjects()) do
        if other ~= object and close(p, other.getPosition(), 0.46) and spice(other) then
            other.putObject(object)
            return
        end
    end
    Motion.home(object, {p.x, 0.8, p.z})
end

-- Both a typed payment and the auction hammer point to a physical recipient.
local function transfer(p, order, play, seat, color, confirm)
    local to, receiver
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes()
        local index = tonumber(tag:match("^dz:faction:(%d+)$"))
        if ((index and index ~= seat) or (tag == "dz:bank" and not order.bribe))
            and close(p, piece.getPosition(), piece.getScale().x) then
            if to or (piece.held_by_color and piece.held_by_color ~= "") then return end
            to, receiver = piece, index
        end
    end
    if not to then return Tabletop.notify("Cancelled. No spice moved.", color) end
    local source = find("dz:purse:" .. seat)
    if not source then return Tabletop.notify("Check your spice case.", color) end
    local destination, pos
    if order.bribe then
        pos = station(play, receiver, target)
        pos.y = 0.68
        for _, piece in ipairs(getObjects()) do
            if close(pos, piece.getPosition(), 0.46) and spice(piece) then
                pos.y = pos.y + math.max(1, piece.getQuantity()) * 0.1
            end
        end
    else
        destination = to
        if receiver then destination = find("dz:purse:" .. receiver) end
        if not destination then return Tabletop.notify("Check the recipient's spice case.", color) end
        if confirm and ((source.held_by_color and source.held_by_color ~= "")
            or (destination.held_by_color and destination.held_by_color ~= "")) then
            return Tabletop.notify("Put both spice cases down first.", color)
        end
        local q = destination.getPosition()
        pos = {x=q.x, y=q.y+0.75, z=q.z}
    end
    local started = withdraw(source, order.amount, color, pos, destination, function(delivered)
        local verb = order.bribe and " bribed " or " paid "
        local targetName = seats[receiver] or "the bank"
        if delivered ~= order.amount then
            printToAll("Check the transfer from " .. seats[seat] .. " to " .. targetName .. ". "
                .. delivered .. " of " .. order.amount .. " spice moved.")
        else
            printToAll(seats[seat] .. verb .. targetName .. " " .. delivered .. " spice.")
        end
        if confirm then confirm(delivered, targetName) end
    end)
    -- A split payment replaces the wheel's offer for the full cost. A missed
    -- drop or an unfunded order leaves the original choice open.
    if started and not order.bribe then return seats[seat] end
end

local function send(token, order, play, seat, color)
    Payments.cancel(seat)
    local p = token.getPosition()
    home(token, play, seat)
    if order.token ~= token or order.color ~= color or not owner(token, color) then return end
    return transfer(p, order, play, seat, color)
end

function Payments.auction(point, play, seat, amount, confirm)
    if orders[seat] then
        return Tabletop.notify("Cancel the payment on your crest first.", seats[seat])
    end
    return transfer(point, {amount=amount}, play, seat, seats[seat], confirm)
end

-- Dropping a crest on the board collects only the nearest unheld spice pile under it.
local function collect(token, play, seat, color)
    local p = token.getPosition()
    if p.x^2 + p.z^2 > 15^2 then return end
    local pile, best = nil, token.getScale().x^2
    for _, other in ipairs(getObjects()) do
        if (not other.held_by_color or other.held_by_color == "") and spice(other) and not Motion.busy(other) then
            local q = other.getPosition()
            local d = (p.x - q.x)^2 + (p.z - q.z)^2
            if d <= best and q.x^2 + q.z^2 <= 15^2 then pile, best = other, d end
        end
    end
    if not pile then return end
    home(token, play, seat)
    local purse = find("dz:purse:" .. seat)
    if purse then Pieces.deposit(pile, purse) else Tabletop.notify("Your spice case is missing.", color) end
end

function Payments.drop(object, play, color)
    local giver = tonumber((object.getGMNotes() or ""):match("^dz:faction:(%d+)$"))
    if orders[giver] then return send(object, orders[giver], play, giver, color) end
    if giver and owner(object, color) and Shield.read(play, giver, object, color) then
        home(object, play, giver)
        return
    end
    local collecting = phase(play) == "spice-collection"
    if collecting then
        local seat = owner(object, color)
        if seat then return collect(object, play, seat, color) end
    end
    if not spice(object) then return end
    local p = object.getPosition()
    for _, token in ipairs(getObjects()) do
        local tag = token.getGMNotes()
        local seat = tag:match("^dz:faction:(%d+)$")
        if seat and close(p, token.getPosition(), token.getScale().x) then
            if (collecting and color == seats[tonumber(seat)]) or (play.payments and play.payments[tag]) then
                local purse = find("dz:purse:" .. seat)
                if purse then Pieces.deposit(object, purse) else printToAll("The spice case is missing.") end
            else
                bribe(object, play, tonumber(seat))
            end
            return
        end
    end
end

return Payments
