local Payments = {}
-- The public bribe spot sits to the left when facing the shield.
local row, target, labelDepth = 7.6, 5.4, 8.67
local brass = Pieces.tint("#EABA71")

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

local function centered(play, seat)
    local roster = play.tanks and play.tanks[tonumber(seat)]
    return roster and roster.centered
end

function Payments.caption(label, play, seat)
    local mode = "Bribes"
    local id = phase(play)
    local extended = id == "bidding" or id == "choam-charity" or id == "spice-collection"
    local current = centered(play, seat)
    local x = current and target or (extended and 3.7 or 4.67)
    local q = Tabletop.station(play.count, tonumber(seat), x, current and labelDepth or 9.27)
    local p = label.getPosition()
    if math.abs(p.x-q.x) + math.abs(p.z-q.z) > 0.01 then
        label.setPosition({q.x, Motion.stowed(label) and p.y or 0.54, q.z})
    end
    if id == "choam-charity" then mode = "Flip for 1 / " .. mode
    elseif id == "spice-collection" then mode = "Collect / " .. mode end
    label.TextTool.setValue(mode)
end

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
    token.Description = "Drop spice on another crest to pay or leave a bribe. Drop it on your own crest to put it away.\n"
        .. "Drop on another crest to offer an alliance.\n"
        .. "Type an amount. Drop this crest on another crest or the bank to pay. Turn for a bribe. Flip to cancel.\n"
        .. "Drop on your shield to open or close your faction sheet.\n"
        .. "In battle, drop on your revealed wheel to pay its spice cost to the bank.\n"
        .. "Drop troops here to return them. Flip to sit out of bidding or rejoin. During movement, flip when done.\n"
        .. "At CHOAM Charity, flip for one spice or type your claim.\n"
        .. "During collection, drop this crest on a spice pile to collect it.\n"
        .. (data.rules.startText or "")
    -- Ring.stage supplies the public socket once the seats are final.
    place(token, 0, 0)
    place({
        Name = "3DText", GMNotes = "dz:receive:" .. seat, Locked = true, Tooltip = false, DragSelectable = false,
        Text = {Text = "Bribes", fontSize = 25, colorstate = brass},
        Transform = {rotX = 90, rotY = 180, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
    }, target, labelDepth)
    -- At yaw zero the OBJ extends toward negative X and Z from its corner.
    place({
        Name = "Custom_Model", GMNotes = "dz:bribes:" .. seat, Nickname = name .. " bribes",
        ColorDiffuse = inlay(data.themeColor), Locked = true, DragSelectable = false,
        CustomMesh = {
            MeshURL = Pieces.model(definition.emblemObj or "/obj/icon/hand-receiving.obj"), Convex = false, MaterialIndex = 3,
            TypeIndex = 4, CastShadows = false
        },
        Transform = {rotX = 0, rotY = 0, rotZ = 0, scaleX = 0.015, scaleY = 0.002, scaleZ = 0.015}
    }, target + 0.75, row + 0.75)
end

local orders, explained, offers = {}, {}, {}

-- A number on a crest is an instruction for its next drop, never an IOU
-- that survives a change of seat, a phase change or a saved game.
function Payments.cancel(seat)
    if not seat then
        offers = {}
        for i in pairs(orders) do Payments.cancel(i) end
        return
    end
    offers[seat] = nil
    local order = orders[seat]
    orders[seat] = nil
    if order and not order.token.isDestroyed() then order.token.UI.setXml("") end
end

function Payments.pick(object)
    for seat, offer in pairs(offers) do
        if object == offer.coins or object == offer.crest then offers[seat] = nil end
    end
end

local function mark(order)
    local back = order.token.is_face_down
    local verb = order.bribe and "Bribe" or "Pay"
    order.token.UI.setXml(string.format(
        '<Text position="0 62 %d" rotation="0 %d 180" visibility="%s" width="370" height="90" fontSize="66" scale="0.4 0.4 0.4" color="#FFEBB9" outline="#12232B" outlineSize="5 5" raycastTarget="false">%s %d</Text>',
        back and 9 or -17, back and 180 or 0, order.color, verb, order.amount))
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
    -- Older saves stored the recipient's choice. Only the sender chooses now.
    play.payments, offers = nil, {}
    for _, object in ipairs(getObjects()) do
        Payments.bind(object, play)
        local seat = tonumber(object.getGMNotes():match("^dz:receive:(%d+)$"))
        if seat then
            if centered(play, seat) then
                object.setRotation({90, 180 - (seat - 1) * 360 / play.count, 0})
            end
            Payments.caption(object, play, seat)
            object.setColorTint(brass)
        end
        local station = tonumber(object.getGMNotes():match("^dz:bribes:(%d+)$"))
        if station and play.order then
            if centered(play, station) then
                local p = Tabletop.station(play.count, station, target + 0.75, row + 0.75)
                object.setPosition({p.x, Motion.stowed(object) and object.getPosition().y or 0.51, p.z})
                object.setRotation({0, -(station - 1) * 360 / play.count, 0})
            end
            for _, row in ipairs(play.order) do
                if station == row.seat then object.setColorTint(inlay(row.color)) end
            end
        end
        if object.getGMNotes():match("^dz:faction:%d+$") then
            object.UI.setXml("")
            local description = object.getData().Description or ""
            if description:find("Turn to receive bribes or payments.", 1, true) then
                object.setDescription((description:gsub("Turn to receive bribes or payments%.", "Drop spice on another crest to pay or leave a bribe.")))
            end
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

local function owner(object, color)
    local seat = tonumber((object.getGMNotes() or ""):match("^dz:faction:(%d+)$"))
    if seat and Tabletop.canAct(seat, color) then return seat end
end

-- A face-down crest also opts the seat out of the auction. Guard the physical
-- rotation itself, before another handler can read the changed face.
function Payments.tryRotate(object, color, flip, oldFlip)
    local seat = tonumber((object.getGMNotes() or ""):match("^dz:faction:(%d+)$"))
    if not seat then return true end
    if not Tabletop.canAct(seat, color) then
        if flip ~= oldFlip and seats[seat] and color then
            Tabletop.notify("You're playing " .. color .. ". Only " .. seats[seat] .. " can flip this token.", color)
        end
        return false
    end
    local order = orders[seat]
    if not order then return true end
    if flip ~= oldFlip then
        Payments.cancel(seat)
        Tabletop.notify("Payment cancelled. Flip again to turn the token over.", color)
    else
        order.bribe = not order.bribe
        mark(order)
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
function Payments.accept(bag, object)
    if not reserve(bag) then return true end
    if object.type ~= "Tile" and object.type ~= "Custom_Tile" and object.type ~= "Stack" then return false end
    return spice(object)
end

local function onBank(coin, bank, p)
    if coin.isDestroyed() or coin.getLock() or Motion.busy(coin)
        or (coin.held_by_color and coin.held_by_color ~= "") then return false end
    local q = bank.getPosition()
    return (p.x-q.x)^2 + (p.z-q.z)^2 <= bank.getScale().x^2
        and Payments.accept(bank, coin)
end

-- Dropping directly into an Infinite bag skips onObjectDrop. TTS peels
-- off one coin, then leaves the rest of the stack on top of the bank.
local function clearBank(bank)
    if bank.isDestroyed() or (bank.held_by_color and bank.held_by_color ~= "") then return end
    for _, coin in ipairs(getObjects()) do
        if coin.getGMNotes() == "dz:spice" or coin.type == "Stack" then
            local p = coin.getPosition()
            if onBank(coin, bank, p) and p.y >= .5 and p.y < 3 then coin.destruct() end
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
                    callback_function = function(stack) Pieces.deposit(stack, bag) end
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
    if play.queue or Motion.busy(source) or not Player[color] or not Player[color].seated then return end
    if seat ~= 0 and not Tabletop.canAct(seat, color) then return end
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

local function bribeSpot(play, seat)
    return Tabletop.station(play.count, seat, centered(play, seat) and target or 2.28, row)
end

local home = Ring.home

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

local function faction(play, seat)
    if not seat then return "the bank" end
    for _, member in ipairs(play.order or {}) do
        if member.seat == seat and member.name then
            local name = member.name:gsub("[%[%]<>%c]", "")
            if name ~= "" then return name end
        end
    end
    return seats[seat]
end

local function announce(play, sender, receiver, amount, bribe)
    local from, to = faction(play, sender), faction(play, receiver)
    local action = bribe and (" bribed " .. to .. " with ") or (" paid " .. to .. " ")
    printToAll(from .. action .. amount .. " spice.")
end

local function bribeTop(play, seat)
    local pos = bribeSpot(play, seat)
    pos.y = 0.68
    for _, piece in ipairs(getObjects()) do
        if close(pos, piece.getPosition(), 0.46) and spice(piece) then
            pos.y = pos.y + math.max(1, piece.getQuantity()) * 0.1
        end
    end
    return pos
end

local function resting(object)
    return object and not object.isDestroyed() and not Motion.busy(object)
        and (not object.held_by_color or object.held_by_color == "")
end

local function deposit(coins, play, from, to, amount)
    local purse = find("dz:purse:" .. to)
    if not resting(purse) then
        return Tabletop.notify("Check the spice case. The spice is still on the table.", seats[from])
    end
    if from == to then return Pieces.deposit(coins, purse) end
    -- TTS splits stacks into single tiles. Count the ones the case accepted.
    local paid, timedOut = 0, false
    Pieces.deposit(coins, purse, nil, function()
        paid = paid + 1
        if timedOut then announce(play, from, to, 1)
        elseif paid == amount then announce(play, from, to, paid) end
    end)
    if paid < amount then
        Wait.time(function()
            if paid == amount then return end
            timedOut = true
            if paid > 0 then announce(play, from, to, paid) end
            Tabletop.notify("Only " .. paid .. " of " .. amount .. " spice arrived. Check the loose spice.", seats[from])
        end, 10)
    end
end

-- A native Cancel never calls back. Leave the actual stack free on the
-- crest until OK, and invalidate the request if either piece is picked up.
local function offer(coins, crest, play, to, color)
    local from
    for seat, owner in ipairs(seats) do if owner == color then from = seat break end end
    local actor = from and Seating.occupant(color)
    if not actor or not seats[to] or not resting(crest) or Tabletop.privateZone(crest)
        or coins.getLock() or Motion.busy(coins) then return end
    local amount = math.max(1, coins.getQuantity())
    Payments.pick(coins)
    offers[from] = nil
    if from == to then return deposit(coins, play, from, to, amount) end
    local request = {coins=coins, crest=crest}
    offers[from] = request
    local title = "Send " .. amount .. " spice to " .. faction(play, to)
    Player[color].showOptionsDialog(title, {"Pay", "Bribe"}, 1, function(choice, _, sender)
        if sender ~= color or offers[from] ~= request then return end
        offers[from] = nil
        if play.queue or seats[from] ~= sender or actor ~= Seating.occupant(sender) then return end
        if not resting(coins) or not resting(crest) or coins.getLock() or not spice(coins)
            or Tabletop.privateZone(crest) or Tabletop.privateZone(coins)
            or crest.getGMNotes() ~= "dz:faction:" .. to or math.max(1, coins.getQuantity()) ~= amount
            or not close(coins.getPosition(), crest.getPosition(), crest.getScale().x) then
            return Tabletop.notify("The pieces changed. Drop the spice on the crest again.", sender)
        end
        if choice == "Bribe" then
            local pos = bribeTop(play, to)
            Motion.home(coins, {pos.x, pos.y + (amount-1)*0.05, pos.z})
            announce(play, from, to, amount, true)
        elseif choice == "Pay" then
            deposit(coins, play, from, to, amount)
        end
    end)
end

-- Bid payments use the chosen recipient. A typed payment uses the drop position.
local function transfer(p, order, play, seat, color, confirm)
    local to, receiver
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes()
        local index = tonumber(tag:match("^dz:faction:(%d+)$"))
        local target = (index and index ~= seat) or (tag == "dz:bank" and not order.bribe)
        if target and (order.payee == (index or 0) or p and close(p, piece.getPosition(), piece.getScale().x)) then
            if to or (piece.held_by_color and piece.held_by_color ~= "") then
                if order.payee then Tabletop.notify("Check the recipient's token. No spice moved.", color) end
                return
            end
            to, receiver = piece, index
        end
    end
    if not to then return Tabletop.notify("Cancelled. No spice moved.", color) end
    local auction = confirm ~= nil
    local source = find("dz:purse:" .. seat, auction)
    if not source then return Tabletop.notify("Check your spice case.", color) end
    local destination, pos
    if order.bribe then
        pos = bribeTop(play, receiver)
    else
        if receiver then
            destination = find("dz:purse:" .. receiver, auction)
        else
            destination = to
        end
        if not destination then return Tabletop.notify("Check the recipient's spice case.", color) end
        if confirm and ((source.held_by_color and source.held_by_color ~= "")
            or (destination.held_by_color and destination.held_by_color ~= "")) then
            return Tabletop.notify("Put both spice cases down first.", color)
        end
        local q = destination.getPosition()
        pos = {x=q.x, y=q.y+0.75, z=q.z}
    end
    local started = withdraw(source, order.amount, color, pos, destination, function(delivered)
        local targetName = seats[receiver] or "the bank"
        if delivered ~= order.amount then
            printToAll("Check the transfer from " .. faction(play, seat) .. " to " .. faction(play, receiver) .. ". "
                .. delivered .. " of " .. order.amount .. " spice moved.")
        else
            announce(play, seat, receiver, delivered, order.bribe)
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

function Payments.auction(play, seat, amount, payee, confirm)
    if orders[seat] then
        return Tabletop.notify("Cancel the payment on your crest first.", seats[seat])
    end
    return transfer(nil, {amount=amount, payee=payee}, play, seat, seats[seat], confirm)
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
    return nil, true
end

function Payments.drop(object, play, color)
    local giver = tonumber((object.getGMNotes() or ""):match("^dz:faction:(%d+)$"))
    if orders[giver] then return send(object, orders[giver], play, giver, color), true end
    if giver and owner(object, color) and Shield.read(play, giver, object, color) then
        home(object, play, giver)
        return nil, true
    end
    if phase(play) == "spice-collection" then
        local seat = owner(object, color)
        if seat then return collect(object, play, seat, color) end
    end
    if not spice(object) then return end
    local p = object.getPosition()
    -- A drop on the bank's flat face can miss the native bag trigger.
    -- Native putObject takes just one tile off a stack. The infinite
    -- bank needs no restocking, so retire the verified pile in place.
    local bank = find("dz:bank")
    if bank and onBank(object, bank, p) then
        if bank.held_by_color and bank.held_by_color ~= "" then return end
        if bank.type == "Infinite" then object.destruct() else Pieces.deposit(object, bank) end
        return
    end
    for _, token in ipairs(getObjects()) do
        local tag = token.getGMNotes()
        local seat = tag:match("^dz:faction:(%d+)$")
        if seat and close(p, token.getPosition(), token.getScale().x) then
            offer(object, token, play, tonumber(seat), color)
            return
        end
    end
end

return Payments
