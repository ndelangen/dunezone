local Payments = {}
local row, crest, target = 7.6, 4.67, 2.28
local brass = Pieces.tint("#EABA71")
local aqua = Pieces.tint("#88DDD2")

local function phase(play)
    if not play.phases or #play.phases == 0 then return end
    local step = play.phases[(play.phaseStep or 0) % #play.phases + 1]
    if not step.before then return step.id end
end

-- The auction adds the public hand count to this caption.
function Payments.mode(play, seat)
    local paid = play.payments and play.payments["dz:faction:" .. seat]
    local mode = paid and "Payments" or "Bribes"
    local id = phase(play)
    if id == "choam-charity" then return "Flip for 1   /   " .. mode end
    if id == "spice-collection" then return "Collect   /   " .. mode end
    return mode
end

function Payments.place(place, seat, name, definition, spice, warn)
    local data = definition.data
    local contents = {}
    for i = 1, math.min(500, data.rules.spiceCount) do contents[i] = Pieces.spice(spice.front) end
    local purse = Pieces.bag("Spice", contents, "#B77D2C", spice.front, true)
    purse.GMNotes = "dz:purse:" .. seat
    place(purse, 6.15, 2.6)
    if not definition.token or not definition.tokenBack then
        warn("Missing faction token for " .. name)
        return
    end
    local token = Pieces.tile(name, definition.token, definition.tokenBack, 1.9, false, data.themeColor)
    token.Hands, token.HideWhenFaceDown = false, false
    token.GMNotes = "dz:faction:" .. seat
    token.Description = "Drop spice here. Rotate for bribes or payments. Flip to sit out of bidding.\n"
        .. "At CHOAM Charity, flip for one spice or type your claim. Return excess to the bank.\n"
        .. "During collection, drop this crest on a spice pile to collect it.\n"
        .. (data.rules.startText or "")
    place(token, crest, row)
    place({
        Name = "3DText", GMNotes = "dz:receive:" .. seat, Locked = true, Tooltip = false, DragSelectable = false,
        Text = {Text = "Bribes", fontSize = 25, colorstate = brass},
        Transform = {rotX = 90, rotY = 0, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
    }, crest, row + 1.34)
    if definition.emblemObj then
        -- The OBJ starts at the corner of its 100-unit square. Sink it flush with the felt.
        place({
            Name = "Custom_Model", GMNotes = "dz:bribes:" .. seat, Nickname = name .. " bribes",
            ColorDiffuse = Pieces.tint(data.themeColor), Locked = true, DragSelectable = false,
            CustomMesh = {
                MeshURL = Pieces.model(definition.emblemObj), Convex = false, MaterialIndex = 3,
                TypeIndex = 4, CastShadows = false
            },
            Transform = {rotX = 0, rotY = 180, rotZ = 0, scaleX = 0.015, scaleY = 0.002, scaleZ = 0.015}
        }, target - 0.75, row - 0.75)
    end
end

local function display(label, play, seat)
    if phase(play) ~= "bidding" then label.TextTool.setValue(Payments.mode(play, seat)) end
    label.setColorTint(play.payments["dz:faction:" .. seat] and aqua or brass)
end

function Payments.start(play)
    play.payments = play.payments or {}
    for _, object in ipairs(getObjects()) do
        local seat = object.getGMNotes():match("^dz:receive:(%d+)$")
        if seat then display(object, play, seat) end
    end
end

local function find(tag)
    for _, other in ipairs(getObjects()) do
        if other.getGMNotes() == tag then return other end
    end
end

local function owner(object, color)
    local seat = tonumber((object.getGMNotes() or ""):match("^dz:faction:(%d+)$"))
    if not seat then return end
    local holder = Player[seats[seat]]
    if color == seats[seat] or (Player[color] and Player[color].host and holder and not holder.seated) then
        return seat
    end
end

-- A face-down crest also opts the seat out of the auction. Guard the physical
-- rotation itself, before another handler can read the changed face.
function Payments.tryRotate(object, color)
    if not (object.getGMNotes() or ""):match("^dz:faction:%d+$") then return true end
    return owner(object, color) ~= nil
end

-- TTS calls a stack of custom tiles a Tile. It counts as just one object in a
-- bag. Peel off all but the last coin so the quantity on the case stays exact.
local function deposit(coins, bag)
    if not bag or bag.isDestroyed() then return end
    local q = bag.getPosition()
    local function put(coin)
        if coin and not coin.isDestroyed() and not bag.isDestroyed() then bag.putObject(coin) end
    end
    local amount = coins.getQuantity()
    if amount <= 1 then return put(coins) end
    local id = coins.getGUID()
    for i = 1, amount - 1 do
        if not coins.takeObject({
            position = {q.x, q.y + 1 + (i % 16) * 0.14, q.z}, smooth = false, callback_function = put
        }) then break end
    end
    -- As the stack becomes one tile, TTS replaces its object handle.
    -- The GUID survives. Wait for the new tile before putting it away.
    Wait.frames(function()
        local last = getObjectFromGUID(id)
        if last and last.getQuantity() <= 1 and (not last.held_by_color or last.held_by_color == "") then put(last) end
    end, 2)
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
                    callback_function = function(stack) deposit(stack, bag) end
                })
                return
            end
        end
    end, 1)
end

-- The player decides what the rules grant. Only loose tokens physically present
-- in the bank can be claimed. The player's case never has to disclose its contents.
local function charity(seat, amount, color)
    local bank, purse = find("dz:bank"), find("dz:purse:" .. seat)
    if not bank or not purse then return printToColor("Check the spice bank and your spice case.", color) end
    local selected = {}
    for _, entry in ipairs(bank.getObjects()) do
        if entry.gm_notes == "dz:spice" then
            selected[#selected + 1] = entry.guid
            if #selected == amount then break end
        end
    end
    if #selected < amount then return printToColor("The bank needs more loose spice.", color) end
    local pos = purse.getPosition()
    local function transfer(piece)
        if not piece or piece.isDestroyed() then return end
        if piece.getQuantity() > 1 then
            if bank and not bank.isDestroyed() then bank.putObject(piece) end
            printToColor("Split the stack in the spice bank first.", color)
        elseif purse and not purse.isDestroyed() then
            purse.putObject(piece)
        end
    end
    for i, guid in ipairs(selected) do
        bank.takeObject({
            guid = guid, smooth = false, callback_function = transfer,
            position = {pos.x, pos.y + 0.75 + (i % 16) * 0.13, pos.z}
        })
    end
end

function Payments.number(object, color, number, play)
    if phase(play) ~= "choam-charity" then return false end
    local seat = owner(object, color)
    if not seat then return false end
    if number > 0 then charity(seat, number, color) end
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
            object.setRotationSmooth({0, 180 - (seat - 1) * 360 / play.count, oldFlip}, false, true)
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
    local scale = Tabletop.scale(play.count)
    local angle = (seat - 1) * 2 * math.pi / play.count
    local x, z = offset * scale, row * scale - Tabletop.radius(play.count)
    return {x = x * math.cos(angle) - z * math.sin(angle), z = z * math.cos(angle) + x * math.sin(angle)}
end

local function bribe(object, play, seat)
    local p = station(play, seat, target)
    for _, other in ipairs(getObjects()) do
        if other ~= object and close(p, other.getPosition(), 0.46) and spice(other) then
            other.putObject(object)
            return
        end
    end
    object.setPositionSmooth({p.x, 0.8, p.z}, false, false)
end

-- Dropping a crest on the board collects only the nearest unheld spice pile under it.
local function collect(token, play, seat, color)
    local p = token.getPosition()
    if p.x^2 + p.z^2 > 15^2 then return end
    local pile, best = nil, token.getScale().x^2
    for _, other in ipairs(getObjects()) do
        if (not other.held_by_color or other.held_by_color == "") and spice(other) then
            local q = other.getPosition()
            local d = (p.x - q.x)^2 + (p.z - q.z)^2
            if d <= best and q.x^2 + q.z^2 <= 15^2 then pile, best = other, d end
        end
    end
    if not pile then return end
    local home = station(play, seat, crest)
    token.setPositionSmooth({home.x, 0.74, home.z}, false, false)
    local purse = find("dz:purse:" .. seat)
    if purse then deposit(pile, purse) else printToColor("Your spice case is missing.", color) end
end

function Payments.drop(object, play, color)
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
                if purse then deposit(object, purse) else printToAll("The spice case is missing.") end
            else
                bribe(object, play, tonumber(seat))
            end
            return
        end
    end
end

return Payments
