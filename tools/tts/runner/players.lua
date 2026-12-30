-- A configured roster owns seats. Cards belong to hand zones by color.
local players = {}
local seated, colors, hands, held = {}, {}, {}, {}
local emit, active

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

local function seat(color)
    if hands[color] then return Player[color] end
    local zones = {}
    hands[color] = zones
    table.insert(colors, color)
    local player = {color=color, seated=false, host=false}
    Player[color] = player
    player.lookAt = function(view) table.insert(views, view.distance) end
    player.getHoldingObjects = function()
        local objects = {}
        for _, piece in ipairs(getObjects()) do
            if piece.held_by_color == color then table.insert(objects, piece) end
        end
        return objects
    end
    player.getHandCount = function() return #zones end
    player.getHandObjects = function(index)
        local hand = zones[index or 1]
        return hand and {table.unpack(hand.cards)} or {}
    end
    player.getHandTransform = function(index)
        local hand = zones[index or 1]
        return hand and transform(hand)
    end
    player.setHandTransform = function(pose, index)
        local zone = zones[index or 1].zone
        if not zone then return false end
        if pose.position then zone.setPosition(pose.position) end
        if pose.rotation then zone.setRotation(pose.rotation) end
        if pose.scale then zone.setScale(pose.scale) end
        return true
    end
    return player
end

function players.install(roster, dispatch)
    if not roster or #roster == 0 then return end
    active, emit = true, dispatch
    for color, player in pairs(Player) do
        if type(player) == "table" and player.color == color then seat(color) end
    end
    table.sort(colors)
    local ids = {}
    for i, row in ipairs(roster) do
        local player = seat(row.color)
        local id = tostring(row.id or "player-" .. i)
        assert(not player.seated, "Duplicate player color " .. row.color)
        assert(not ids[id], "Duplicate player ID " .. id)
        ids[id] = true
        player.seated, player.host = true, i == 1
        player.steam_id, player.steam_name = id, row.name or row.color
        seated[i] = player
        -- Saves without explicit hand triggers still support a first hand.
        hands[row.color][1] = {cards={}}
    end
    Player.getPlayers = function() return {table.unpack(seated)} end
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
        for i, player in ipairs(seated) do names[i] = player.color end
        return names
    end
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
    elseif active and object.type == "HandTrigger" then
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
    if not active or object.type ~= "Card" or object.held_by_color or object.isDestroyed() then return end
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
            enter(hand, card, "deal")
        end
    end
    return true
end

function players.bind(object)
    if not active then return end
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
    if not active then return end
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
    if not active then return end
    if not saved then
        local objects = getObjects()
        table.sort(objects, function(a, b) return a.getGUID() < b.getGUID() end)
        for _, object in ipairs(objects) do players.drop(object, nil, "restore") end
        return
    end
    for _, row in ipairs(saved) do
        local zones = hands[row.color]
        -- ObjectStates can reload in GUID order. Keep the original creation order.
        if row.zone then
            for i, hand in ipairs(zones) do
                if hand.zone.getGUID() == row.zone then
                    zones[row.index], zones[i] = hand, zones[row.index]
                    break
                end
            end
        end
        local hand = assert(zones[row.index], "Missing saved hand for " .. row.color)
        for _, guid in ipairs(row.cards) do
            enter(hand, assert(getObjectFromGUID(guid), "Missing saved card " .. guid), "restore")
        end
    end
end

return players
