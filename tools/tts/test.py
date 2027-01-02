"""Offline smoke test for the compiled save. Install lupa in a venv, then run python tools/tts/test.py."""

import json
import math
import sys
from collections import Counter
from pathlib import Path

from lupa.lua52 import LuaRuntime

# External table checks also load this file with runpy, which skips the script directory.
here = str(Path(__file__).resolve().parent)
if here not in sys.path:
    sys.path.insert(0, here)

from compiled_table import fresh_save, static_url
from measure import observe_load
from smoke_payments import check_payments, check_transfers
from smoke_phases import check_phases, check_sudden_death_result
from smoke_setup import check_opening, check_seat_changes, offer_trade, setup_responses, start_play
from smoke_table import PHASES, responses, to_python


TABLE = """
-- MoonSharp rejects an explicit out-of-range index. Lua 5.2 silently
-- accepts table.remove({}, 1), which masked a failure loading empty slots.
local remove = table.remove
function table.remove(items, index)
    if index == nil then return remove(items) end
    assert(index >= 1 and index <= #items, "position out of bounds")
    return remove(items, index)
end

math.randomseed(42)
JSON = {decode = decode, encode = encode}
local function noop() end
log, printToAll, printToColor = error, noop, noop
Turns = {enable=false, type=1, order={}}
globalMenu = {}
function addContextMenuItem(label, callback, keep_open, require_table)
    if not require_table then globalMenu[label] = callback end
end
function clearContextMenu() globalMenu = {} end
Player = setmetatable({}, {__index = {Action = {PickUp=8, FlipOver=5}}})
for color in ("White Red Orange Green Blue Purple Yellow Teal Brown Pink Navy Pine Mint Tan Sky Plum"):gmatch("%a+") do
    Player[color] = {host=color=="White", seated=color=="White", color=color, setHandTransform=noop}
end
UI, uiAttributes, uiValues = {}, {}, {}
function UI.setXml(xml, assets)
    stormXml, uiAttributes, uiValues = xml, {}, {}
    if assets then uiAssets = assets end
end
function UI.setValue(id, value) uiValues[id] = value end
function UI.setAttribute(id, key, value)
    uiAttributes[id] = uiAttributes[id] or {}
    uiAttributes[id][key] = value
end
function answerStorm(second)
    -- Nine each makes a full circuit, keeping the weather fixture at sector index 5.
    for _, player in ipairs({Player.White, second or Player.Red}) do
        local id = stormXml:match('id="(storm_%d+_' .. player.color .. '_confirm)"')
        local minus = stormXml:match('id="(storm_%d+_' .. player.color .. '_minus)"')
        assert(id and minus)
        chooseStormNumber(player, "", minus)
        chooseStormNumber(player, "", id)
    end
end
views = {}
Player.getPlayers = function() return {Player.White, Player.Red} end
Player.White.lookAt = function(view) views[#views+1] = view.distance end
Player.Red.lookAt = function() error("Guest camera moved") end
function stringColorToRGB() return {r=1, g=1, b=1} end
local world, serial, frames, now = {}, 0, {}, 0
function discardCallbacks() frames = {} end
Wait = {condition = function(f, ready) assert(ready()); f() end}
function Wait.frames(f, delay)
    local at = now + (delay or 1)
    local i = #frames + 1
    while i > 1 and frames[i-1].at > at do i = i - 1 end
    table.insert(frames, i, {at=at, run=f})
end
function Wait.time(f, seconds) Wait.frames(f, seconds * 60) end
function flush(duration)
    local stop = duration and now + duration
    while frames[1] and (not stop or frames[1].at <= stop) do
        local event = table.remove(frames, 1)
        now = event.at
        event.run()
    end
    if stop then now = stop end
end
WebRequest = {get = function(url, callback)
    firstRequest = firstRequest or url
    if url:find("https://dune.zone/published/files/resolve?", 1, true) == 1 then
        return callback({response_code=404})
    end
    local key = assert(url:match("^https://dune%.zone/api/tts/v1/(boards/.+)%.json%?files=1&paths=csv$")
        or url:match("^https://dune%.zone/api/tts/v1/(.+)%.json%?files=1$")
        or url:match("^https://dune%.zone/api/tts/v1/(rulebooks/.+)%.json$"), url)
    Wait.frames(function()
        if key:match("^rulebooks/") then
            return callback({response_code=200, text=fetchBooks and fetchBooks(key) or '{"books":[]}'})
        end
        callback({response_code=200, text=fetch(key)})
    end)
end}
function WebRequest.head(url, callback)
    local absent = url:find("/y/skin.png", 1, true) and not retry
    if absent then retry = true end
    Wait.frames(function() callback({response_code=absent and 404 or 200}) end, 3)
end
function getObjectFromGUID(id) return world[id] end
function getObjects()
    local objects = {}
    for _, o in pairs(world) do table.insert(objects, o) end
    return objects
end
Hands = {getHands = function()
    local hands = {}
    for _, o in pairs(world) do
        if o.data.Name == "HandTrigger" then table.insert(hands, o) end
    end
    return hands
end}
local function nextGUID()
    repeat serial = serial + 1 until not world[tostring(serial)]
    return tostring(serial)
end
local function pose(piece)
    local t = {}
    for k, v in pairs(piece.data.Transform or {}) do t[k] = v end
    return t
end
local function addCards(deck, piece, first)
    assert((piece.type == "Card" or piece.type == "Deck") and not piece.isDestroyed())
    local data = piece.data
    deck.CustomDeck = deck.CustomDeck or {}
    if not deck.DeckIDs then
        deck.DeckIDs = {}
        for i, card in ipairs(deck.ContainedObjects) do deck.DeckIDs[i] = card.CardID or 0 end
    end
    for key, sheet in pairs(data.CustomDeck or {}) do deck.CustomDeck[key] = sheet end
    for i, card in ipairs(data.ContainedObjects or {data}) do
        local at = first and i or #deck.ContainedObjects + 1
        table.insert(deck.ContainedObjects, at, card)
        table.insert(deck.DeckIDs, at, card.CardID or 0)
    end
    piece.destruct()
end
local function newDeck(base)
    return {Name="Deck", Transform=pose(base), ContainedObjects={}, DeckIDs={}, CustomDeck={}}
end
function group(piles)
    if #piles < 2 then return piles end
    local data = newDeck(piles[1])
    for _, piece in ipairs(piles) do addCards(data, piece) end
    return {spawnObjectData({data=data})}
end
function spawnObjectData(p)
    local d = p.data
    local id = d.States and d.GUID or nextGUID()
    local t = d.Transform or {}
    local o = {data=d, attachments={}, lines=d.AttachedVectorLines or {}, zones={}, is_face_down=t.rotZ==180}
    o.type = d.Name == "CardCustom" and "Card" or d.Name
    if d.Name == "Custom_Tile_Stack" then o.type = "Tile" end
    local infinite = d.Name == "Custom_Model_Infinite_Bag"
    if infinite then o.type, o.deposits = "Infinite", 0 end
    world[id] = o
    if d.States then
        d.GUID = id
        for _, state in pairs(d.States) do state.GUID = state.GUID or nextGUID() end
    end
    o.getGUID = function() return id end
    o.getData = function() return d end
    o.getCustomObject = function()
        local tile = d.CustomImage and d.CustomImage.CustomTile
        return tile and {thickness=tile.Thickness}
    end
    o.setCustomObject = function(tile) d.CustomImage.CustomTile.Thickness = tile.thickness end
    o.reload = function() o.reloads = (o.reloads or 0) + 1; return o end
    o.getStateId = function()
        if not d.States or not next(d.States) then return -1 end
        -- The active state is the one missing from the saved alternatives.
        local index = 1
        while d.States[index] or d.States[tostring(index)] do index = index + 1 end
        return index
    end
    o.getStates = function()
        local states = {}
        for key, state in pairs(d.States or {}) do
            local name = state.Nickname or ""
            states[#states+1] = {
                id=tonumber(key), guid=state.GUID, name=name, nickname=name, description=state.Description or "",
                lua_script=state.LuaScript or "", lua_script_state=state.LuaScriptState or ""
            }
        end
        table.sort(states, function(a,b) return a.id < b.id end)
        return states
    end
    o.setState = function(index)
        local states, current = d.States, o.getStateId()
        if current == -1 or o.isDestroyed() then return end
        local key = states[tonumber(index)] and tonumber(index) or tostring(index)
        local target = states[key]
        if not target then return end
        o.destruct()
        states[key], d.States = nil, nil
        states[type(key) == "string" and tostring(current) or current] = d
        target.States, target.Transform = states, target.Transform or {}
        local pose = target.Transform
        pose.posX, pose.posY, pose.posZ = t.posX, t.posY, t.posZ
        local replacement = spawnObjectData({data=target})
        if onObjectStateChange then onObjectStateChange(replacement, id) end
        return replacement
    end
    o.getGMNotes = function() return d.GMNotes or "" end
    o.setGMNotes = function(value) d.GMNotes = value end
    o.getTags = function() return {table.unpack(d.Tags or {})} end
    o.getSnapPoints = function() return o.snapPoints or {} end
    o.setSnapPoints = function(points) o.snapPoints = points end
    o.hasTag = function(tag)
        for _, name in ipairs(o.getTags()) do if name == tag then return true end end
        return false
    end
    o.addTag = function(tag)
        d.Tags = d.Tags or {}
        if not o.hasTag(tag) then table.insert(d.Tags, tag) end
    end
    o.removeTag = function(tag)
        for i, name in ipairs(o.getTags()) do if name == tag then table.remove(d.Tags, i) return end end
    end
    o.getPosition = function() return {x=t.posX, y=t.posY, z=t.posZ} end
    o.getRotation = function() return {y=t.rotY or 0, z=t.rotZ or 0} end
    o.positionToWorld = function(v)
        local a = math.rad(t.rotY or 0)
        local side = t.rotZ == 180 and -1 or 1
        local x, z = side*v[1]*(t.scaleX or 1), v[3]*(t.scaleZ or 1)
        return {t.posX + x*math.cos(a) + z*math.sin(a), t.posY + side*v[2]*(t.scaleY or 1),
                t.posZ - x*math.sin(a) + z*math.cos(a)}
    end
    o.setPosition = function(v) t.posX, t.posY, t.posZ = v[1] or v.x, v[2] or v.y, v[3] or v.z end
    o.setRotation = function(v) t.rotY, t.rotZ, o.is_face_down = v[2], v[3], v[3]==180 end
    o.setPositionSmooth, o.setRotationSmooth = o.setPosition, o.setRotation
    o.setInvisibleTo = function(colors) o.hidden = colors end
    o.attachInvisibleHider = function(key, enabled, colors)
        o.hiders = o.hiders or {}
        o.hiders[key] = enabled and colors or nil
    end
    o.getLock = function() return d.Locked == true end
    o.setLock = function(value) d.Locked = value end
    o.createInput = function(input) o.input = input end
    o.editInput = function(input) o.input.value = input.value end
    local buttons = {}
    o.createButton = function(button)
        button.index = #buttons
        buttons[#buttons+1] = button
        o.button = buttons[1]
    end
    o.editButton = function(changes)
        local button = assert(buttons[changes.index+1])
        for key, value in pairs(changes) do button[key] = value end
    end
    o.getButtons = function() return buttons end
    o.clearButtons = function() buttons, o.button = {}, nil end
    o.getName = function() return d.Nickname or "" end
    o.setName = function(name) d.Nickname = name end
    o.setDescription = function(text) d.Description = text end
    o.getScale = function() return {x=t.scaleX or 1, y=t.scaleY or 1, z=t.scaleZ or 1} end
    o.getBoundsNormalized = function()
        if d.GMNotes == "dz:inlay:rim" then return {center={y=0}, size={y=1.34}} end
        if o.type == "Custom_PDF" then return {size={x=4*t.scaleX, y=0.2, z=4*t.scaleZ}} end
        if o.type == "backgammon_piece_white" then
            local scale = o.getScale()
            return {size={x=0.915*scale.x, y=0.2305*scale.y, z=0.919*scale.z}}
        end
        return {size={x=2, y=0.25, z=2}}
    end
    o.setVectorLines = function(lines) o.lines = lines end
    o.getVectorLines = function() return o.lines end
    o.getAttachments = function() return o.attachments end
    o.getZones = function() return o.zones end
    o.getQuantity = function()
        if infinite then return 99 end
        if d.Name == "Custom_Tile_Stack" then return d.Number end
        return d.ContainedObjects and #d.ContainedObjects or -1
    end
    o.getObjects = function()
        if o.type == "Hand" or o.type == "HandTrigger" then return o.cards or {} end
        if infinite then return nil end
        local entries = {}
        for i, member in ipairs(d.ContainedObjects) do
            member.GUID = member.GUID or nextGUID()
            entries[i] = {guid=member.GUID, index=i-1, gm_notes=member.GMNotes}
        end
        return entries
    end
    o.addAttachment = function(part)
        local url = part.data.CustomMesh and part.data.CustomMesh.MeshURL or part.data.CustomImage.ImageURL
        table.insert(o.attachments, {gm_notes=part.getGMNotes(), url=url, index=#o.attachments})
        world[part.getGUID()] = nil
    end
    o.removeAttachment = function(index)
        table.remove(o.attachments, index+1)
        return {destruct=noop}
    end
    o.TextTool = {
        setValue = function(value) d.Text.Text = value end,
        setFontSize = function(size) d.Text.fontSize = size end
    }
    o.UI = {setXml = function(xml) o.xml = xml end}
    o.highlightOn = function() o.highlighted = true end
    o.highlightOff = function() o.highlighted = false end
    if o.type == "Deck" then o.shuffle = function() o.shuffles = (o.shuffles or 0) + 1 end end
    o.takeObject = function(params)
        params = params or {}
        if d.Name == "Custom_Tile_Stack" then
            assert(d.Number > 1)
            local data = {}
            for k, v in pairs(d) do data[k] = v end
            if d.Tags then data.Tags = {table.unpack(d.Tags)} end
            data.Name, data.Number, data.Transform = "Custom_Tile", nil, {}
            for k, v in pairs(t) do data.Transform[k] = v end
            d.Number = d.Number - 1
            if d.Number == 1 then d.Name, d.Number = "Custom_Tile", nil end
            local tile = spawnObjectData({data=data, callback_function=params.callback_function})
            if params.position then tile.setPosition(params.position) end
            if params.rotation then tile.setRotation(params.rotation) end
            return tile
        end
        if infinite then assert(not params.index and not params.guid) end
        for i, member in ipairs(d.ContainedObjects) do
            if (not params.guid or member.GUID == params.guid) and (not params.index or params.index == i-1) then
                local data = infinite and JSON.decode(JSON.encode(member)) or table.remove(d.ContainedObjects, i)
                if o.type == "Deck" then
                    if d.DeckIDs then table.remove(d.DeckIDs, i) end
                    if #d.ContainedObjects == 1 then
                        local last = table.remove(d.ContainedObjects)
                        last.Transform = pose(o)
                        o.remainder = spawnObjectData({data=last})
                        o.destruct()
                    end
                end
                local piece = spawnObjectData({data=data, callback_function=params.callback_function})
                if params.position then piece.setPosition(params.position) end
                if params.rotation then piece.setRotation(params.rotation) end
                return piece
            end
        end
        error("Missing piece in " .. d.Nickname)
    end
    o.putObject = function(piece)
        if o.type == "Card" or o.type == "Deck" then
            -- In a face-down deck the card slipped underneath has the last index.
            local above = (piece.getPosition().y or 0) > (o.getPosition().y or 0)
            local first = above == o.is_face_down
            if o.type == "Card" then
                local data = newDeck(o)
                addCards(data, o)
                addCards(data, piece, first)
                return spawnObjectData({data=data})
            end
            addCards(d, piece, first)
            return o
        end
        if d.Name == "Custom_Tile" or d.Name == "Custom_Tile_Stack" then
            assert(d.GMNotes == piece.getGMNotes() and not piece.isDestroyed())
            if #o.getTags() ~= #piece.getTags() then return nil end
            for _, tag in ipairs(o.getTags()) do if not piece.hasTag(tag) then return nil end end
            d.Number = math.max(1, o.getQuantity()) + math.max(1, piece.getQuantity())
            o.type, d.Name = "Tile", "Custom_Tile_Stack"
            world[piece.getGUID()] = nil
            return o
        end
        if infinite then
            assert(not piece.isDestroyed())
            o.deposits = o.deposits + 1
            piece.destruct()
            return o
        end
        piece.data.GUID = piece.getGUID()
        table.insert(d.ContainedObjects, piece.data)
        world[piece.getGUID()] = nil
        return o
    end
    o.isDestroyed = function() return world[id] ~= o end
    o.destruct = function()
        if o.isDestroyed() then return end
        if onObjectDestroy then onObjectDestroy(o) end
        world[id] = nil
    end
    o.setScale = function(v) t.scaleX, t.scaleY, t.scaleZ = v[1], v[2], v[3] end
    o.setColorTint = function(color) d.ColorDiffuse = color end
    o.getColorTint = function() return d.ColorDiffuse end
    o.menu = {}
    o.clearContextMenu = function() o.menu = {} end
    o.addContextMenuItem = function(name, callback) o.menu[name] = callback end
    o.setAngularVelocity, o.setVelocity = noop, noop
    if p.callback_function then Wait.frames(function() p.callback_function(o) end) end
    return o
end
function spawnObject(p)
    return spawnObjectData({data={Name=p.type}, callback_function=p.callback_function})
end
function find(name)
    for _, o in pairs(world) do
        if o.data.Nickname == name or o.getGMNotes() == name then return o end
    end
    error("Missing object " .. name)
end
function rotate(o, spin, flip, color, duration)
    -- Real TTS sends no rotate events for Q, E or F over a locked object.
    if o.getLock() then
        flush(duration)
        return
    end
    local old = o.getRotation()
    local yaw, face = old.y + spin, flip and 180 - old.z or old.z
    if tryObjectRotate(o, yaw, face, color, old.y, old.z) then
        o.setRotation({0, yaw, face})
        onObjectRotate(o, yaw, face, color, old.y, old.z)
    end
    flush(duration)
end
function flip(o, duration) rotate(o, 0, true, "White", duration) end
function turn(o, degrees, color) rotate(o, degrees, false, color or "White") end
function press(o, color, ...)
    return onPlayerAction(Player[color or "White"], Player.Action.PickUp, {o, ...})
end
function dropOn(piece, target, color, duration)
    local p = target.getPosition()
    piece.setPosition({p.x, p.y + 1, p.z})
    onObjectDrop(color or "White", piece)
    flush(duration)
end
"""


def plan_battle(game, lua, token):
    wheel = game.find("White battle wheel")
    assert all(not o.getGMNotes().startswith("dz:plan:") for o in game.getObjects().values())
    privacy = {o.data.FogColor: o for o in game.getObjects().values() if o.getGMNotes() == "dz:private"}
    assert set(privacy) == {"White", "Red"}
    assert wheel.data.CustomMesh.MeshURL == static_url("/obj/wheel/paper.obj")
    assert wheel.data.ChildObjects[1].CustomMesh.MeshURL == static_url("/obj/wheel/rim.obj")
    for index, name in enumerate(("token", "cheap-hero", "no-leader"), 2):
        layer = wheel.data.ChildObjects[index]
        assert layer.CustomMesh.MeshURL == static_url(f"/obj/wheel/{name}.obj")
        assert layer.CustomMesh.CastShadows is False
    assert wheel.data.ChildObjects[2].CustomMesh.DiffuseURL
    assert not game.tryObjectEnterContainer(wheel, token)
    wheel.zones = lua.table(privacy["White"])
    # Locked wheels change strength through their context menu. Only the owner may use it.
    wheel.menu["Add 0.5 strength"]("Red")
    assert not wheel.xml
    game.onObjectNumberTyped(wheel, "White", 3)
    wheel.menu["Subtract 0.5 strength"]("White")
    assert 'visibility="White"' in wheel.xml
    assert "2½" not in wheel.data.Nickname
    troops = game.find("dz:dial:White:1")
    game.onObjectNumberTyped(troops, "White", 2)
    wheel.menu["Add 0.5 strength"]("White")
    game.onObjectNumberTyped(troops, "White", 4)
    plan = json.loads(game.onSave())["wheels"]["White"]
    assert plan["strength"] == 2
    assert math.isclose(plan["value"], 2.5, abs_tol=1e-12)
    game.flip(wheel)
    assert 'visibility="White"' in wheel.xml
    assert wheel.getRotation().z == 0
    wheel.zones = lua.table()
    wheel.setPosition(lua.table(0, 0.9, 0))
    return wheel


def _check_starter(save):
    # A starter must work outside the machine that built it. A populated
    # save can bring along a previous deal, its seats and private cards.
    assert not save.get("LuaScriptState")
    assert save["Hands"]["Enable"]
    assert not save["Hands"]["DisableUnused"]
    host, = save["ObjectStates"]
    assert (host["Name"], host["FogColor"], host["GMNotes"]) == ("HandTrigger", "White", "dz:hand")
    assert "file://" not in save["LuaScript"]


def _restore_plan(game, load, wheel, token):
    game.flip(game.find("Storm"))
    saved = game.onSave()
    play = json.loads(saved)
    assert "queue" not in play
    assert [phase["id"] for phase in play["phases"]] == ["vote", *PHASES]
    count = len(game.getObjects())
    wheel.UI.setXml("")
    load(saved)
    assert len(game.getObjects()) == count
    assert json.loads(game.onSave())["storm"] == 4
    assert game.find("dz:storm").getRotation().y == 80
    assert wheel.xml == ""
    game.onObjectDrop("White", wheel)
    game.flush()
    assert 'visibility="White"' in wheel.xml
    assert "2½" in wheel.xml
    game.turn(token, -15)
    # Only the battle panel reveals a plan. A flip leaves the wheel private.
    game.flip(wheel)
    assert 'visibility="White"' in wheel.xml
    assert wheel.getRotation().z == 0


def _check_reconnect(game, lua):
    # TTS may report a connection before the spectator appears in the roster.
    # Exercise the empty array in Lua, where zero is truthy.
    moves = []
    red = game.Player.Red
    red.steam_id, red.seated = "76561198000000001", True
    game.onPlayerDisconnect(red)
    guest = lua.table(color="Grey", steam_id=red.steam_id, changeColor=lambda color: moves.append(color) or True)
    red.steam_id, red.seated = None, False
    game.Player.getSpectators = lambda: lua.table()
    game.onPlayerConnect(guest)
    game.flush(2)
    assert moves == []
    game.Player.getSpectators = lambda: lua.table(guest)
    game.flush()
    assert moves == ["Red"], moves
    game.Player.getSpectators = None


def test_save():
    totals = Counter()
    root = Path(__file__).resolve().parents[2]
    save = fresh_save()
    _check_starter(save)
    lua = LuaRuntime()
    game = lua.globals()
    pending = setup_responses()
    # Exercise compact outlines in the saved Lua. The reload below still gets legacy pairs.
    for face in pending["boards/plain"]["details"]:
        face["boundaries"] = [",".join(str(n) for point in path for n in point) for path in face["boundaries"]]
    game.fetch = lambda key: json.dumps(pending.pop(key))
    game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
    game.encode = lambda value: json.dumps(to_python(value))
    lua.execute(TABLE)
    for data in save["ObjectStates"]:
        game.spawnObjectData(lua.table_from({"data": data}, recursive=True))

    def load(saved):
        lua.execute(save["LuaScript"])
        with observe_load(game, saved, totals):
            game.onLoad(saved)
            game.flush()

    def check_relief(name, symbol):
        piece = game.find(name)
        attachments = piece.getAttachments()
        if piece.data.ChildObjects and piece.data.CustomMesh:
            assert len(piece.data.ChildObjects) == 1, name
            mesh = piece.data.ChildObjects[1].CustomMesh.MeshURL
        else:
            assert len(attachments) == 1, name
            mesh = attachments[1].url
        assert mesh == static_url(f"/obj/{symbol}.obj"), name
        assert (root / "media/vector" / f"{symbol}.svg").is_file(), symbol

    load(save.get("LuaScriptState", ""))
    assert game.firstRequest == "https://dune.zone/api/tts/v1/catalogue.json?files=1", game.firstRequest
    assert game.onChat("ordinary chat", game.Player.White) is None
    assert game.onChat("!whisper private message", game.Player.White) is False
    assert json.loads(game.onSave())["stage"] == "welcome"
    _check_reconnect(game, lua)
    names = offer_trade(game, check_relief)
    check_seat_changes(game, load, pending)

    # A saved offer must still refer to the same pair of factions after the catalogue reloads.
    pending = responses()
    before = game.onSave()
    lua.execute(save["LuaScript"])
    game.onLoad(before)
    assert json.loads(game.onSave()) == json.loads(before)
    game.flush()
    pending["factions/" + "a" * 32]["data"]["rules"]["treacheryCount"] = 1
    start_play(game, names, pending)
    before = len(game.views)
    check_opening(game)
    token = check_payments(game)
    wheel = plan_battle(game, lua, token)
    _restore_plan(game, load, wheel, token)
    check_relief("Storm", "icon/storrm_standalone")
    check_relief("dz:phase:1", "icon/balance")
    check_relief("dz:phase:2", "icon/storm_disc")
    check_phases(game, load)
    check_transfers(game, load)
    check_sudden_death_result(game, load)
    assert len(game.views) == before
    return totals


if __name__ == "__main__":
    counts = test_save()
    # Allow two more scans per load than the current average. Each auction has nine arcs and a warning.
    assert counts["loads"] and counts["scans"] <= 46 * counts["loads"], counts
    assert counts["auction_loads"] and counts["retained"] >= 10 * counts["auction_loads"], counts
