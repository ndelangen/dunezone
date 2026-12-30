local emit, players = ...
local actions = {}
Player.Action.RotateIncrementalLeft = 10
Player.Action.RotateIncrementalRight = 11

local function object(guid)
    return assert(getObjectFromGUID(guid), "No object with GUID " .. tostring(guid))
end

local function notify(piece, event, ...)
    if piece.isDestroyed() then return end
    local handler = piece.getVar(event)
    if handler then return handler(...) end
end

local function checkPhysicalTarget(player, piece)
    local id, holder = piece.getGUID(), piece.held_by_color
    assert(not piece.getLock(), id .. " is locked")
    assert(piece.interactable, id .. " is not interactable")
    assert(not holder or holder == player.color, id .. " is already held by " .. tostring(holder))
end

local function sameSeat(player, color)
    return player.color == color and Player[color] == player and (not players.active or player.seated)
end

local function attempt(player, action, piece)
    local color = player.color
    checkPhysicalTarget(player, piece)
    return emit("onPlayerAction", player, action, {piece}) ~= false
        and sameSeat(player, color) and not piece.isDestroyed()
end

local function rotate(player, piece, action, delta)
    if not attempt(player, action, piece) then return end
    local r = piece.getRotation()
    local yaw = (r.y + delta) % 360
    local face = (action == Player.Action.FlipOver and 180 - r.z or r.z) % 360
    local args = {yaw, face, player.color, r.y % 360, r.z % 360}
    if tryObjectRotate and tryObjectRotate(piece, table.unpack(args)) == false then return end
    if not sameSeat(player, args[3]) then return end
    if notify(piece, "tryRotate", table.unpack(args)) == false
        or piece.isDestroyed() or not sameSeat(player, args[3]) then return end
    piece.setRotation({r.x, yaw, face})
    emit("onObjectRotate", piece, table.unpack(args))
    notify(piece, "onRotate", table.unpack(args))
end

local function holding(player)
    if player.getHoldingObjects then return player.getHoldingObjects()[1] end
    for _, piece in ipairs(getObjects()) do
        if piece.held_by_color == player.color then return piece end
    end
end

local function pickUp(player, piece)
    local color = player.color
    assert(not holding(player), color .. " is already holding a piece")
    if not attempt(player, Player.Action.PickUp, piece) then return false end
    piece.held_by_color = color
    local function held()
        return sameSeat(player, color) and not piece.isDestroyed() and piece.held_by_color == color
    end
    emit("onObjectPickUp", color, piece)
    if not held() then return false end
    notify(piece, "onPickUp", color)
    -- Pickup handlers can inspect the hand the piece came from.
    if not held() then return false end
    players.remove(piece)
    return held()
end

function actions.drop(piece, target)
    local color = piece.held_by_color
    if not color then return false end
    piece.held_by_color = nil
    players.drop(piece, target)
    emit("onObjectDrop", color, piece)
    notify(piece, "onDrop", color)
    return true
end

local function destination(target)
    if type(target) == "string" then
        local surface = object(target)
        local p = surface.getPosition()
        return {p.x, surface.type == "HandTrigger" and p.y or p.y + 1, p.z}
    end
    assert(type(target) == "table" and #target == 3, "Drop onto a GUID or an [x, y, z] position")
    for i=1,3 do assert(type(target[i]) == "number", "Expected numeric coordinates") end
    return target
end

local function drop(player, guid, target)
    local piece = assert(holding(player), player.color .. " is not holding a piece")
    assert(not guid or piece.getGUID() == guid, player.color .. " is not holding " .. tostring(guid))
    if target then piece.setPosition(destination(target)) end
    return actions.drop(piece, target)
end

local function visibleTo(player, visibility)
    if not visibility or visibility == "" then return true end
    local targets = {
        [player.color]=true, [player.team or "None"]=true,
        Host=player.host, Admin=player.host or player.admin
    }
    for token in visibility:gmatch("[^|%s]+") do
        if targets[token] then return true end
    end
    return false
end

local function enabled(value)
    return tostring(value):lower() ~= "false"
end

local function available(player, attrs)
    return enabled(attrs.active) and enabled(attrs.interactable) and visibleTo(player, attrs.visibility)
end

local function collectControls(nodes, player, selector, matches)
    for _, node in ipairs(nodes) do
        local attrs = node.attributes or {}
        if available(player, attrs) then
            -- A panel can pass clicks through its background and still have clickable children.
            if attrs.onClick and enabled(attrs.raycastTarget) and selector(node) then
                table.insert(matches, attrs)
            end
            collectControls(node.children or {}, player, selector, matches)
        end
    end
end

local function handler(owner, name)
    return assert(owner.getVar(name), "No click handler named " .. name)
end

local function clickUI(player, owner, label)
    local matches = {}
    local byId = owner == Global or owner.UI.getAttribute(label, "onClick") ~= nil
    local function selector(node)
        if byId then return node.attributes.id == label end
        return node.value == label
    end
    collectControls(owner.UI.getXmlTable(), player, selector, matches)
    assert(#matches <= 1, "Multiple controls named " .. label .. ". Use the element ID.")
    local control = assert(matches[1], "No clickable UI element " .. label .. " for " .. player.color)
    local scope, name = control.onClick:match("^([^/]+)/(.+)$")
    if scope then owner = scope == "Global" and Global or object(scope) end
    handler(owner, name or control.onClick)(player, "-1", control.id)
end

local function click(player, piece, label)
    local match
    for _, button in ipairs(piece.getButtons()) do
        if (button.label or "") == (label or "") then
            assert(not match, "Multiple buttons named " .. tostring(label))
            match = button
            if not label then break end
        end
    end
    if match then
        handler(match.function_owner or Global, match.click_function)(piece, player.color, false)
        return
    end
    if label then return clickUI(player, piece, label) end
    -- A scripted control can intercept the press by vetoing PickUp.
    if pickUp(player, piece) then actions.drop(piece) end
end

local gestures = {
    pick_up = pickUp,
    click = click,
    flip = function(player, piece)
        rotate(player, piece, Player.Action.FlipOver, 0)
    end,
    rotate = function(player, piece, delta)
        assert(type(delta) == "number", "Expected a rotation in degrees")
        local action = delta < 0 and Player.Action.RotateIncrementalLeft or Player.Action.RotateIncrementalRight
        rotate(player, piece, action, delta)
    end,
    number = function(player, piece, number)
        assert(type(number) == "number" and number % 1 == 0, "Expected an integer")
        checkPhysicalTarget(player, piece)
        local color = player.color
        local unhandled = emit("onObjectNumberTyped", piece, color, number, false)
        local consumed = notify(piece, "onNumberTyped", color, number, false)
        if not unhandled or consumed == true or piece.isDestroyed() or not sameSeat(player, color) then return end
        if piece.type == "Deck" and number > 0 then
            assert(players.active, "Seat players before loading to draw from a deck")
            piece.deal(math.min(number, piece.getQuantity()), color)
        end
    end
}

function actions.perform(color, gesture, guid, value)
    local player = assert(Player[color], "No player with color " .. color)
    assert(not players.active or player.seated, "No player seated at " .. color)
    if gesture == "ui" then return clickUI(player, Global, value) end
    if gesture == "drop" then return drop(player, guid, value) end
    local perform = assert(gestures[gesture], "Unknown gesture " .. gesture)
    return perform(player, object(guid), value)
end

return actions
