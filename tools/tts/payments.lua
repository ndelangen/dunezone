local Payments = {}
-- The spice mesh has unit radius and height. Match the phase medallions.
local bankScale, bankHeight = 0.75, 0.102

local function sizeBank(data)
    data.Locked = true
    local t = data.Transform
    t.scaleX, t.scaleY, t.scaleZ = bankScale, bankHeight, bankScale
end

function Payments.bankData(front)
    local bank = Pieces.bag("Spice bank", {Pieces.spice(front)}, "#d59b40")
    bank.Name, bank.CustomMesh.TypeIndex, bank.Bag = "Custom_Model_Infinite_Bag", 7, nil
    bank.GMNotes = "dz:bank"
    sizeBank(bank)
    return bank
end

local function phase(play)
    if not play.phases or #play.phases == 0 then return end
    local step = play.phases[(play.phaseStep or 0) % #play.phases + 1]
    if not step.before then return step.id end
end

local dropHint = "Drop spice on another crest to leave a stack by their shield. Drop it on your own crest to put it away."
local orderHint = "Type an amount. Drop this crest on another crest or the bank to pay. Flip to cancel."

function Payments.place(place, seat, name, definition, spice, warn)
    local data = definition.data
    local contents = {}
    for i = 1, math.min(500, data.rules.spiceCount) do contents[i] = Pieces.spice(spice.front) end
    local purse = Pieces.personalCase("Spice", "dz:purse:" .. seat, "spice", .8, contents)
    place(purse, Tabletop.caseX, Tabletop.leaderRail)
    if not definition.token or not definition.tokenBack then
        warn("Missing faction token for " .. name)
        return
    end
    local token = Pieces.tile(name, definition.token, definition.tokenBack, 1.9, false, data.themeColor)
    token.CustomImage.CustomTile.Thickness = Ring.depth
    token.Hands, token.HideWhenFaceDown = false, false
    token.GMNotes = "dz:faction:" .. seat
    token.Description = dropHint .. "\nDrop your alliance stand here to offer an alliance.\n" .. orderHint .. "\n"
        .. "Drop on your shield to open or close your faction sheet.\n"
        .. "In battle, drop on your revealed wheel to pay its spice cost to the bank.\n"
        .. "Drop troops here to return them. Flip to sit out of bidding or rejoin. During movement or battle, flip when done.\n"
        .. "At CHOAM Charity, flip for one spice or type your claim.\n"
        .. "During collection, drop this crest on a spice pile to collect it.\n"
        .. (data.rules.startText or "")
    -- Ring.stage supplies the public socket once the seats are final.
    place(token, 0, 0)
    SpiceSpot.place(place, seat)
end

local orders, explained = {}, {}

-- Typed amounts expire on a seat change, phase change or reload.
function Payments.cancel()
    for _, order in pairs(orders) do
        if not order.token.isDestroyed() then order.token.UI.setXml("") end
    end
    orders = {}
end

local function mark(order)
    local back = order.token.is_face_down
    local labels = {}
    for color, amount in pairs(order.amounts) do
        labels[#labels+1] = string.format(
            '<Text position="0 62 %d" rotation="0 %d 180" visibility="%s" width="370" height="90" fontSize="66" scale="0.4 0.4 0.4" color="#FFEBB9" outline="#12232B" outlineSize="5 5" raycastTarget="false">Pay %d</Text>',
            back and 9 or -17, back and 180 or 0, color, amount)
    end
    order.token.UI.setXml(table.concat(labels))
end

-- Each player can prepare a different payment on the same crest.
local function setAmount(seat, token, color, amount)
    local order = orders[seat]
    if not order or order.token ~= token then
        if not amount then return end
        if order and not order.token.isDestroyed() then order.token.UI.setXml("") end
        order = {token=token, amounts={}}
        orders[seat] = order
    end
    order.amounts[color] = amount
    mark(order)
    if not next(order.amounts) then orders[seat] = nil end
end

local function typedAmount(seat, color, token)
    local order = orders[seat]
    if order and (not token or token == order.token) and not order.token.isDestroyed() then
        return order.amounts[color]
    end
end

local function reserve(object)
    local tag = object.getGMNotes() or ""
    if tag == "dz:bank" then return 0 end
    return tonumber(tag:match("^dz:purse:(%d+)$"))
end

function Payments.bind(object, play)
    local seat = reserve(object)
    if not seat then return end
    if seat == 0 then
        -- The first bank was beside the decks, then on the inner phase arc.
        local p, size, scale = object.getPosition(), object.getScale(), 18.5 / bankRadius
        local move = (p.x-bankX*scale)^2 + (p.z-bankZ*scale)^2 < 0.01^2
            or (p.x-19.92)^2 + (p.z-4.5)^2 < 0.01^2
        local resize = math.abs(size.x-bankScale) + math.abs(size.z-bankScale) + math.abs(size.y-bankHeight) > 0.001
        if resize then object.setScale({bankScale, bankHeight, bankScale}) end
        if move or resize then
            -- Keep the foot on the same surface, including on a relocated bank.
            object.setPosition({move and bankX or p.x, p.y + (bankHeight-size.y)/2, move and bankZ or p.z})
        end
    end
    local hint = seat == 0 and ("Type 1 to " .. spiceSpawnMax .. " to take a stack.")
        or "Type an amount to take a stack behind your shield."
    object.setDescription(hint .. " Type 0 for 10. Drag for one. Drop spice here to return it.")
    object.clearContextMenu()
    for _, amount in ipairs({1, 2, 5, 10}) do
        object.addContextMenuItem("Take " .. amount .. " spice", function(color)
            if not object.isDestroyed() then Payments.number(object, color, amount, play) end
        end)
    end
end

function Payments.start(play)
    play.payments = nil
    SpiceSpot.restore(play)
    for _, object in ipairs(getObjects()) do
        Payments.bind(object, play)
        SpiceDelivery.bind(object)
        if object.getGMNotes():match("^dz:faction:%d+$") then
            object.UI.setXml("")
            local text = object.getData().Description or ""
            local updated = (text:gsub("Turn to receive bribes or payments%.", dropHint)
                :gsub("During movement, flip when done%.", "During movement or battle, flip when done.")
                :gsub("Drop on another crest to offer an alliance%.", "Drop your alliance stand here to offer an alliance.")
                :gsub("Drop spice on another crest to pay or leave a bribe%.[^\n]*", dropHint)
                :gsub("Type an amount%. Drop this crest [^\n]*Turn for a bribe%. Flip to cancel%.", orderHint))
            if updated ~= text then object.setDescription(updated) end
        end
    end
end

local function find(tag, unique)
    local match
    for _, other in ipairs(getObjects()) do
        if other.getGMNotes() == tag then
            if not unique then return other end
            if match then return end
            match = other
        end
    end
    return match
end

function Payments.bankSpot(play, position)
    -- On a fresh table the phase track appears before the bank leaves the queue.
    for _, data in ipairs(play.queue or {}) do
        if data.GMNotes == "dz:bank" then
            sizeBank(data)
            local t = data.Transform
            t.posX, t.posY, t.posZ = position[1], position[2], position[3]
            return
        end
    end
    local bank = find("dz:bank")
    if not bank then return end
    bank.setLock(true)
    bank.setScale({bankScale, bankHeight, bankScale})
    bank.setPosition(position)
end

local function crestSeat(object)
    return tonumber((object.getGMNotes() or ""):match("^dz:faction:(%d+)$"))
end

-- Only the player who typed the amount sees the payment prompt.
-- Another player's flip leaves the pending payment alone.
function Payments.tryRotate(object, color, flip, oldFlip)
    local seat = crestSeat(object)
    if not seat then return true end
    if not Tabletop.participating(color) then return false end
    local order = orders[seat]
    if not order or order.token ~= object then return true end
    if not order.amounts[color] then
        if flip ~= oldFlip then
            -- Repaint the private amount on the face that lands.
            Wait.frames(function()
                if orders[seat] == order and not object.isDestroyed() then mark(order) end
            end, 16)
        end
        return true
    end
    if flip ~= oldFlip then
        setAmount(seat, object, color, nil)
        Tabletop.notify("Payment cancelled. Flip again to turn the token over.", color)
    end
    return false
end

local function spice(object)
    if object.type ~= "Stack" then return object.getGMNotes() == "dz:spice" end
    local coins = object.getObjects() or {}
    for _, coin in ipairs(coins) do
        if coin.gm_notes ~= "dz:spice" then return false end
    end
    return #coins > 0
end

Payments.isSpice = spice

-- An infinite bag consumes anything that lands in it.
local function canDeposit(object)
    return (object.type == "Tile" or object.type == "Custom_Tile" or object.type == "Stack") and spice(object)
end

function Payments.accept(bag, object)
    if not reserve(bag) then return true end
    if not canDeposit(object) then return false end
    SpiceDelivery.clear(object)
    return true
end

local function onBank(coin, bank, p)
    if coin.isDestroyed() or coin.getLock() or Motion.busy(coin)
        or (coin.held_by_color and coin.held_by_color ~= "") then return false end
    local q = bank.getPosition()
    return (p.x-q.x)^2 + (p.z-q.z)^2 <= bank.getScale().x^2 and canDeposit(coin)
end

-- Dropping directly into an Infinite bag skips onObjectDrop. TTS peels
-- off one coin, then leaves the rest of the stack on top of the bank.
local function clearBank(bank)
    if bank.isDestroyed() or (bank.held_by_color and bank.held_by_color ~= "") then return end
    for _, coin in ipairs(getObjects()) do
        if coin.getGMNotes() == "dz:spice" or coin.type == "Stack" then
            local p = coin.getPosition()
            if p.y >= .5 and p.y < 3 and onBank(coin, bank, p) then coin.destruct() end
        end
    end
end

-- A player can also drop a whole stack straight into a case or the bank.
function Payments.enter(bag, coins)
    if not reserve(bag) then return end
    if bag.type == "Infinite" then
        if bag.getGMNotes() == "dz:bank" and coins.getGMNotes() == "dz:spice" then
            Wait.frames(function() clearBank(bag) end, 2)
        end
        return
    end
    if coins.getGMNotes() ~= "dz:spice" or coins.getQuantity() < 2 then return end
    local id = coins.getGUID()
    Wait.frames(function()
        if bag.isDestroyed() then return end
        for _, piece in ipairs(bag.getObjects()) do
            if piece.guid == id then
                local q = bag.getPosition()
                bag.takeObject({
                    guid = id, position = {q.x, q.y + 1, q.z}, smooth = false,
                    callback_function = function(stack) Pieces.deposit(stack, bag, SpiceDelivery.clear) end
                })
                return
            end
        end
    end, 1)
end

-- The native infinite bag has no list of contents. Passing a nil index
-- draws one copy of its template. Older saves have a finite bank.
local function selectSpice(source, amount, color)
    if source.type == "Infinite" then
        if source.getGMNotes() == "dz:bank" then return {} end
        return
    end
    local selected = Pieces.looseTiles(source, "dz:spice")
    if #selected >= amount then return selected end
    Tabletop.notify("There isn't enough loose spice in that case.", color)
end

local function withdraw(source, amount, color, pos, destination, confirm)
    local selected = selectSpice(source, amount, color)
    if not selected then return false end
    local remaining, delivered = amount, 0
    local function finish(count)
        remaining = remaining - count
        if remaining > 0 then return end
        if confirm then
            confirm(delivered)
        elseif delivered ~= amount then
            Tabletop.notify("The case received " .. delivered .. " of " .. amount .. " spice.", color)
        end
    end
    local function receive(coin)
        if remaining <= 0 then return end
        if coin and not coin.isDestroyed() then
            if destination then SpiceDelivery.clear(coin) end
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
    local bank, purse = find("dz:bank"), find("dz:purse:" .. seat, true)
    if not bank or not purse then return Tabletop.notify("Check the spice bank and the faction's spice case.", color) end
    local p = purse.getPosition()
    withdraw(bank, amount, color, {x=p.x, y=p.y+0.75, z=p.z}, purse)
end

-- A player can move or resize a hidden zone. Check the entire stack
-- against its current bounds before taking anything out of the case.
local function covered(source, seat, spot, height)
    local zone = Tabletop.privateZone(source)
    if not zone then return false end
    local data = zone.getData()
    if data.Name ~= "FogOfWarTrigger" or data.FogColor ~= seats[seat] or data.FogReverseHiding then return false end
    local p, size, angle = zone.getPosition(), zone.getScale(), math.rad(zone.getRotation().y)
    local x, z = spot.x - p.x, spot.z - p.z
    return math.abs(x * math.cos(angle) - z * math.sin(angle)) + 0.4 <= size.x / 2
        and math.abs(x * math.sin(angle) + z * math.cos(angle)) + 0.4 <= size.z / 2
        and p.y - size.y / 2 <= 0.55 and p.y + size.y / 2 >= height
end

local function bankDrawSpot(source)
    local p = source.getPosition()
    local r = math.sqrt(p.x^2 + p.z^2)
    if r < Tabletop.ring.outer + 0.4 then return end
    -- Put the stack beside the bank, clear of the board crests below it.
    local step = 1.74 / r
    return {x=p.x - step*p.z, z=p.z + step*p.x}
end

local function takeStack(source, seat, color, amount, play)
    if play.queue or Motion.busy(source) or not Tabletop.participating(color) then return end
    -- A helper can draw behind a shield. Only its owner sees case feedback.
    if seat ~= 0 then
        color = seats[seat]
        if not color then return end
    end
    if source.held_by_color and source.held_by_color ~= "" then
        return Tabletop.notify("Put the spice case down first.", color)
    end
    if amount == 0 then amount = 10 end
    local limit = seat == 0 and spiceSpawnMax or 99
    if amount < 1 or amount > limit or amount % 1 ~= 0 then
        return Tabletop.notify("Type an amount from 1 to " .. limit .. ".", color)
    end
    -- Leave a little air between tiles. Even 99 fit below the top of
    -- the hidden zone when the spacing shrinks toward the tile thickness.
    local spacing = math.min(0.13, 10 / amount)
    local spot, yaw
    if seat == 0 then
        spot, yaw = bankDrawSpot(source), 180
        if not spot or Tabletop.privateZone(source) then
            return Tabletop.notify("Put the bank outside the board in the public area.", color)
        end
    else
        -- Draw to the outside of the purse, clear of the cards on the wheel.
        spot = Tabletop.station(play.count, seat, Tabletop.caseX + 1.4, Tabletop.leaderRail)
        yaw = (180 - (seat - 1) * 360 / play.count) % 360
        if not covered(source, seat, spot, 0.7 + amount * spacing) then
            return Tabletop.notify("Check that your hidden zone covers the case and the space beside it.", color)
        end
    end
    for _, piece in ipairs(getObjects()) do
        local p = piece.getPosition()
        if (p.x - spot.x)^2 + (p.z - spot.z)^2 < 0.95^2 then
            return Tabletop.notify("Clear the space beside the spice case first.", color)
        end
    end
    local indices = selectSpice(source, amount, color)
    if not indices then return end
    for i = 1, amount do
        local tile = source.takeObject({
            index = indices[amount + 1 - i], smooth = false, rotation = {0, yaw, 0},
            position = {spot.x, 0.65 + spacing * i, spot.z}
        })
        if not tile then return Tabletop.notify("Check the stack. The case changed during the draw.", color) end
        -- Earlier saves shrank the personal supply on crowded tables.
        if math.abs(tile.getScale().x - 0.4) > 0.001 then tile.setScale({0.4, 1, 0.4}) end
    end
end

function Payments.number(object, color, number, play)
    local case = reserve(object)
    if case then
        takeStack(object, case, color, number, play)
        return true
    end
    local seat = crestSeat(object)
    if not seat or not seats[seat] or not Tabletop.participating(color) then return false end
    if object.held_by_color and object.held_by_color ~= "" and object.held_by_color ~= color then return true end
    local valid = number >= 1 and number % 1 == 0
    if not valid or phase(play) == "choam-charity" then
        setAmount(seat, object, color, nil)
        if valid then charity(seat, number, color) end
        return true
    end
    setAmount(seat, object, color, number)
    if not explained[color] then
        Tabletop.notify("Drop this crest on another crest or the bank to pay. Flip to cancel.", color)
        explained[color] = true
    end
    return true
end

function Payments.rotate(object, flip, oldFlip, play, color)
    local seat = crestSeat(object)
    if not seat or not seats[seat] or not Tabletop.participating(color) then return end
    if flip ~= oldFlip then
        if phase(play) ~= "choam-charity" then return end
        charity(seat, 1, color)
    end
    Wait.frames(function()
        if object and not object.isDestroyed() then
            Motion.home(object, nil, {0, Ring.rotation(play, seat), oldFlip})
        end
    end, 16)
end

local function close(p, q, radius)
    return (p.x - q.x)^2 + (p.z - q.z)^2 <= radius^2
end

local home = Ring.home

-- A typed order takes precedence over a battle payment.
function Payments.battleSeat(token, color)
    local seat = crestSeat(token)
    if seat and seats[seat] and Tabletop.participating(color) and not typedAmount(seat, color, token) then return seat end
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

local faction = PaymentLabel.faction

local function receipt(play, sender, receiver, amount, confirm)
    local from, to = faction(play, sender), faction(play, receiver)
    local target = seats[receiver] or "the bank"
    return function(delivered, unsettled)
        if unsettled or delivered ~= amount then
            printToAll("Check the transfer from " .. from .. " to " .. to .. ". "
                .. delivered .. " of " .. amount .. " spice moved.")
        else
            printToAll(from .. " paid " .. to .. " " .. amount .. " spice.")
        end
        if confirm then confirm(delivered, not unsettled and target or nil) end
    end
end

local function resting(object)
    return object and not object.isDestroyed() and not Motion.busy(object)
        and (not object.held_by_color or object.held_by_color == "")
end

local function give(coins, crest, play, to, color, onPlate)
    if not seats[to] or not resting(coins) or coins.getLock() then return end
    if not onPlate and SpiceSpot.recipient(coins) == to then return SpiceDelivery.collect(coins, to, color) end
    local from
    for seat, owner in ipairs(seats) do if owner == color then from = seat break end end
    if not from or not Seating.occupant(color) then return end
    if from == to and not onPlate then return SpiceDelivery.collect(coins, to, color) end
    if not resting(crest) or Tabletop.privateZone(crest) then return end
    local plan = SpiceDelivery.plan(play, from, to, color, coins)
    if not plan then return end
    local amount = math.max(1, coins.getQuantity())
    if from == to then
        SpiceDelivery.move(coins, plan, function(delivered, unsettled)
            if unsettled or delivered ~= amount then Tabletop.notify("Check the spice by your shield.", color) end
        end)
    else
        SpiceDelivery.move(coins, plan, receipt(play, from, to, amount))
    end
end

-- Bid payments use the chosen recipient. A typed payment uses the drop position.
local function transfer(p, order, play, seat, color, confirm)
    local to, receiver
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes()
        local index = tonumber(tag:match("^dz:faction:(%d+)$"))
        local target = (index and index ~= seat) or tag == "dz:bank"
        if target and (order.payee == (index or 0) or p and close(p, piece.getPosition(), piece.getScale().x)) then
            if to or (piece.held_by_color and piece.held_by_color ~= "") then
                if order.payee then Tabletop.notify("Check the recipient's token. No spice moved.", color) end
                return
            end
            to, receiver = piece, index
        end
    end
    if not to then return Tabletop.notify("Cancelled. No spice moved.", color) end
    local source = find("dz:purse:" .. seat, true)
    if not resting(source) then return Tabletop.notify("Check the paying faction's spice case.", color) end
    local done = receipt(play, seat, receiver, order.amount, confirm)
    if receiver then
        if not resting(find("dz:purse:" .. receiver, true)) or Tabletop.privateZone(to) then
            return Tabletop.notify("Check the recipient's crest and spice case.", color)
        end
        local indices = selectSpice(source, order.amount, color)
        if not indices then return end
        local plan = SpiceDelivery.plan(play, seat, receiver, color)
        if not plan then return end
        SpiceDelivery.draw(source, indices, order.amount, plan, done)
    else
        local q = to.getPosition()
        if not withdraw(source, order.amount, color, {x=q.x, y=q.y+0.75, z=q.z}, to, done) then return end
    end
    -- A split payment replaces the wheel's offer for the full cost.
    return seats[seat]
end

function Payments.auction(play, seat, amount, payee, confirm, color)
    if typedAmount(seat, color) then
        return Tabletop.notify("Flip the crest to cancel your typed payment first.", color)
    end
    -- Details about the spice case stay with its owner.
    local owner = seats[seat]
    local started = transfer(nil, {amount=amount, payee=payee}, play, seat, owner, confirm)
    if not started and color ~= owner then Tabletop.notify("Payment failed. No spice moved.", color) end
    return started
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
    local purse = find("dz:purse:" .. seat, true)
    if purse then Pieces.deposit(pile, purse, SpiceDelivery.clear) else Tabletop.notify("Check the faction's spice case.", color) end
    return nil, true
end

function Payments.drop(object, play, color)
    local giver = crestSeat(object)
    if giver and (not seats[giver] or not Tabletop.participating(color)) then return end
    local amount = typedAmount(giver, color, object)
    if amount then
        setAmount(giver, object, color, nil)
        local p = object.getPosition()
        home(object, play, giver)
        return transfer(p, {amount=amount}, play, giver, color), true
    end
    if giver and Shield.read(play, giver, object, color) then
        home(object, play, giver)
        return nil, true
    end
    if giver and phase(play) == "spice-collection" then
        return collect(object, play, giver, color)
    end
    if not spice(object) then return end
    local p = object.getPosition()
    local other, plate, payee
    for _, token in ipairs(getObjects()) do
        local tag = token.getGMNotes()
        local seat = tonumber(tag:match("^dz:faction:(%d+)$"))
        if seat and close(p, token.getPosition(), token.getScale().x) then
            if seats[seat] == color then return give(object, token, play, seat, color) end
            other, payee = token, seat
        end
        local owner = tonumber(tag:match("^dz:bribes:(%d+)$") or tag:match("^dz:spicePlate:(%d+):"))
        if owner and close(p, token.getPosition(), token.getScale().x) then
            plate = {token, owner}
        end
    end
    -- A drop on the bank's flat face can miss the native bag trigger.
    -- Native putObject takes just one tile off a stack. The infinite
    -- bank needs no restocking, so retire the verified pile in place.
    local bank = find("dz:bank")
    if bank and onBank(object, bank, p) then
        if bank.held_by_color and bank.held_by_color ~= "" then return end
        if bank.type == "Infinite" then object.destruct() else Pieces.deposit(object, bank, SpiceDelivery.clear) end
        return
    end
    if other then return give(object, other, play, payee, color) end
    if plate and not SpiceSpot.recipient(object) then
        give(object, plate[1], play, plate[2], color, true)
    end
end

return Payments
