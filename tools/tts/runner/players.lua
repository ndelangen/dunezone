-- A configured roster owns seats. Cards belong to hand zones by color.
local presets = ...
local players = {}
local connected, colors, hands, held = {}, {}, {}, {}
local emit

local function remove(list, item)
    for i, value in ipairs(list) do
        if value == item then table.remove(list, i) return end
    end
end

local function transform(hand)
    local zone = hand.zone
    local rotation = zone and zone.getRotation() or {x=0, y=0, z=0}
    local a = math.rad(rotation.y)
    return {
        position=zone and zone.getPosition() or {x=0, y=1, z=0},
        scale=zone and zone.getScale() or {x=1, y=1, z=1},
        rotation=rotation, forward={x=math.sin(a), y=0, z=math.cos(a)},
        right={x=math.cos(a), y=0, z=-math.sin(a)}, up={x=0, y=1, z=0}
    }
end

local function instance(color)
    local player = {color=color, seated=false, host=false}
    player.changeColor = function(target)
        if not player.steam_id then return false end
        return players.changeColor(player.steam_id, target, player)
    end
    player.lookAt = function(view) table.insert(views, view.distance) end
    player.getHoldingObjects = function()
        local objects = {}
        for _, piece in ipairs(getObjects()) do
            if piece.held_by_color == player.color then table.insert(objects, piece) end
        end
        return objects
    end
    player.getHandCount = function() return #hands[player.color] end
    player.getHandObjects = function(index)
        local hand = hands[player.color][index or 1]
        return hand and {table.unpack(hand.cards)} or {}
    end
    player.getHandTransform = function(index)
        local hand = hands[player.color][index or 1]
        return hand and transform(hand)
    end
    player.setHandTransform = function(pose, index)
        local hand = hands[player.color][index or 1]
        local zone = hand and hand.zone
        if not zone then return false end
        if pose.position then zone.setPosition(pose.position) end
        if pose.rotation then zone.setRotation(pose.rotation) end
        if pose.scale then zone.setScale(pose.scale) end
        return true
    end
    return player
end

local function seat(color)
    if not hands[color] then
        assert(type(color) == "string" and color:find("%S"), "Expected a player color")
        local existing = Player[color]
        assert(not existing or (type(existing) == "table" and existing.color == color),
            "Invalid player color " .. color)
        hands[color] = {}
        table.insert(colors, color)
        Player[color] = instance(color)
    end
    return Player[color]
end

local function find(id)
    for _, player in ipairs(connected) do
        if player.steam_id == id then return player end
    end
end

local function occupy(player, color)
    player.color, player.seated = color, color ~= "Grey"
    if player.seated then
        Player[color] = player
        -- Saves without explicit hand triggers still support a first hand.
        if not hands[color][1] then hands[color][1] = {cards={}} end
    end
end

-- Dropping a piece can run scripts that try to move either player again.
-- Keep the old seat visible to the callbacks and reserve the destination.
local moving = {}
local function vacate(player, destination)
    if not player.seated then return end
    for _, piece in ipairs(player.getHoldingObjects()) do
        moving[player] = destination or "Grey"
        local ok, err = pcall(piece.drop)
        moving[player] = nil
        if not ok then error(err, 0) end
    end
    Player[player.color] = instance(player.color)
    player.seated = false
end

local function connect(row, defaultHost)
    local id = tostring(row.id or "player-" .. (#connected + 1))
    assert(not find(id), "Duplicate player ID " .. id)
    assert(not seat(row.color).seated, "Duplicate player color " .. row.color)
    local player = instance(row.color)
    player.steam_id, player.steam_name = id, row.name or row.color
    player.host = row.host == true or (row.host == nil and defaultHost)
    player.admin, player.promoted = player.host, false
    if player.host then
        for _, other in ipairs(connected) do assert(not other.host, "Duplicate host") end
    end
    occupy(player, row.color)
    table.insert(connected, player)
    return player
end

function players.install(roster, dispatch)
    players.active, emit = true, dispatch
    for _, color in ipairs(presets) do seat(color) end
    local defaultHost = true
    for _, row in ipairs(roster) do if row.host then defaultHost = false end end
    for i, row in ipairs(roster) do connect(row, defaultHost and i == 1) end
    Player.getPlayers = function() return {table.unpack(connected)} end
    Player.getSpectators = function()
        local spectators = {}
        for _, player in ipairs(connected) do
            if player.color == "Grey" then table.insert(spectators, player) end
        end
        return spectators
    end
    Player.getColors = function() return {table.unpack(colors)} end
    Player.getAvailableColors = function()
        local available = {}
        for _, color in ipairs(colors) do
            if #hands[color] > 0 then table.insert(available, color) end
        end
        return available
    end
    function getSeatedPlayers()
        local names = {}
        for _, player in ipairs(connected) do
            if player.seated then table.insert(names, player.color) end
        end
        return names
    end
end

function players.roster()
    if not players.active then return end
    local rows = {}
    for i, player in ipairs(connected) do
        rows[i] = {id=player.steam_id, name=player.steam_name, color=player.color, host=player.host}
    end
    return rows
end

function players.join(row)
    local player = connect(row, #connected == 0)
    emit("onPlayerConnect", player)
    if player.seated and player.color == row.color then emit("onPlayerChangeColor", row.color) end
end

function players.changeColor(id, color, requester)
    local player = find(id)
    if requester and requester ~= player then return false end
    assert(player, "No connected player with ID " .. id)
    if player.color == color then return true end
    if moving[player] then return false end
    for _, target in pairs(moving) do
        if target == color and color ~= "Grey" then return false end
    end
    if seat(color).seated then
        if requester then return false end
        error("The " .. color .. " seat is occupied")
    end
    vacate(player, color)
    occupy(player, color)
    emit("onPlayerChangeColor", color)
    return true
end

function players.disconnect(id)
    local player = assert(find(id), "No connected player with ID " .. id)
    vacate(player)
    remove(connected, player)
    emit("onPlayerDisconnect", player)
    emit("onPlayerChangeColor", "Grey")
end

function players.remove(object)
    local hand = held[object]
    if hand then
        held[object] = nil
        remove(hand.cards, object)
        if hand.zone then
            remove(object.zones, hand.zone)
            emit("onObjectLeaveZone", hand.zone, object)
        end
    elseif players.active and object.type == "HandTrigger" then
        local zones = hands[object.data.FogColor]
        for i, zone in ipairs(zones or {}) do
            if zone.zone == object then
                table.remove(zones, i)
                for j=#zone.cards,1,-1 do players.remove(zone.cards[j]) end
                break
            end
        end
    end
end

local function enter(hand, object, mode)
    if held[object] == hand then return end
    players.remove(object)
    held[object] = hand
    table.insert(hand.cards, object)
    if hand.zone then table.insert(object.zones, hand.zone) end
    if mode == "restore" then return end
    if mode == "deal" then
        local pose = transform(hand)
        object.setPosition(pose.position)
        object.setRotation({0, pose.rotation.y, 0})
    end
    if hand.zone then emit("onObjectEnterZone", hand.zone, object) end
end

local function inside(hand, point)
    local pose = transform(hand)
    local dx, dz = point.x - pose.position.x, point.z - pose.position.z
    local function within(direction, width)
        return math.abs(dx * direction.x + dz * direction.z) <= width / 2
    end
    return math.abs(point.y - pose.position.y) <= pose.scale.y / 2
        and within(pose.right, pose.scale.x) and within(pose.forward, pose.scale.z)
end

local function destination(point, target)
    local match, overlap
    for _, color in ipairs(colors) do
        for _, hand in ipairs(hands[color]) do
            if hand.zone then
                if hand.zone.getGUID() == target then return hand end
                if inside(hand, point) then
                    if match then overlap = true end
                    match = hand
                end
            end
        end
    end
    -- An explicit trigger disambiguates overlapping hands. Coordinates cannot.
    if not overlap then return match end
end

function players.drop(object, target, mode)
    if not players.active or object.type ~= "Card" or object.held_by_color or object.isDestroyed() then return end
    local point = object.getPosition()
    if held[object] and inside(held[object], point) then return end
    players.remove(object)
    if object.use_hands == false or object.data.Hands == false then return end
    local hand = destination(point, target)
    if hand then enter(hand, object, mode) end
end

local function deal(source, count, color, index, bottom)
    local targets = color and color ~= "" and {color} or getSeatedPlayers()
    if source.isDestroyed() or count < 1 or #targets == 0 then return false end
    if count * #targets > math.max(1, source.getQuantity()) then return false end
    local destinations = {}
    for i, name in ipairs(targets) do
        local hand = hands[name] and hands[name][index or 1]
        if not hand then return false end
        destinations[i] = hand
    end
    for _=1,count do
        for _, hand in ipairs(destinations) do
            local card = source
            if source.type == "Deck" then
                local first = source.is_face_down ~= (bottom == true)
                card = source.takeObject({index=first and 0 or source.getQuantity()-1})
                -- TTS replaces a deck with its last loose card.
                source = source.remainder or source
            end
            -- A pickup callback can deal the card straight into a hand.
            card.held_by_color = nil
            enter(hand, card, "deal")
        end
    end
    return true
end

function players.bind(object)
    if not players.active then return end
    -- Putting an object into a bag can retire it without an onDestroy event.
    if object.type == "Bag" or object.type == "Custom_Model_Bag" or object.data.Bag then
        object.data.ContainedObjects = object.data.ContainedObjects or {}
        local put = object.putObject
        object.putObject = function(piece, ...)
            local result = put(piece, ...)
            if piece.isDestroyed() then
                piece.held_by_color = nil
                players.remove(piece)
            end
            return result
        end
    end
    if object.type == "HandTrigger" and object.data.FogColor then
        local color = object.data.FogColor
        seat(color)
        local zones = hands[color]
        local hand = zones[1]
        if not hand or hand.zone then
            hand = {cards={}}
            table.insert(zones, hand)
        end
        hand.zone, object.cards = object, hand.cards
    elseif object.type == "Card" or object.type == "Deck" then
        object.deal = function(...) return deal(object, ...) end
        local position = object.setPosition
        object.setPosition = function(point)
            position(point)
            players.drop(object)
        end
        object.setPositionSmooth = object.setPosition
    end
end

-- Save membership separately from the real TTS objects. Restoring it before
-- onLoad avoids both an invented deal and a second round of zone callbacks.
function players.capture()
    if not players.active then return end
    local saved = {}
    for _, color in ipairs(colors) do
        for i, hand in ipairs(hands[color]) do
            local row = {color=color, index=i, zone=hand.zone and hand.zone.getGUID(), cards={}}
            table.insert(saved, row)
            for _, card in ipairs(hand.cards) do
                if not card.isDestroyed() then table.insert(row.cards, card.getGUID()) end
            end
        end
    end
    return saved
end

function players.restore(saved)
    if not players.active then return end
    if not saved then
        local objects = getObjects()
        table.sort(objects, function(a, b) return a.getGUID() < b.getGUID() end)
        for _, object in ipairs(objects) do players.drop(object, nil, "restore") end
        return
    end
    -- A snapshot lists every hand, including empty ones. Discard the temporary
    -- fallback so a seat whose last trigger was deleted stays without a hand.
    for _, zones in pairs(hands) do
        if zones[1] and not zones[1].zone then zones[1] = nil end
    end
    for _, row in ipairs(saved) do
        seat(row.color)
        local zones = hands[row.color]
        -- ObjectStates can reload in GUID order. Keep the original creation order.
        if row.zone then
            for i, hand in ipairs(zones) do
                if hand.zone and hand.zone.getGUID() == row.zone then
                    zones[row.index], zones[i] = hand, zones[row.index]
                    break
                end
            end
        elseif not zones[row.index] then
            zones[row.index] = {cards={}}
        end
        local hand = assert(zones[row.index], "Missing saved hand for " .. row.color)
        for _, guid in ipairs(row.cards) do
            enter(hand, assert(getObjectFromGUID(guid), "Missing saved card " .. guid), "restore")
        end
    end
end

return players
