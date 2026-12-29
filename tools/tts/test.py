"""Offline smoke test for the compiled save. Install lupa in a venv, then run python tools/tts/test.py."""

import json
import math
import subprocess
from pathlib import Path
from xml.etree import ElementTree

from lupa.lua52 import LuaRuntime, lua_type


PHASES = {
    "storm": "icon/storrm_standalone",
    "spice-blow": "icon/spice-blow_standalone",
    "choam-charity": "generic/choam",
    "bidding": "icon/bidding_standalone",
    "revival": "icon/revival_standalone",
    "shipment-and-movement": "icon/shipment_disc",
    "battle": "icon/combat",
    "spice-collection": "icon/collection_standalone",
    "mentat-pause": "icon/mentat",
}


def responses():
    rule = dict(id="r", slug="kiss", name="KISS", ready=True)
    board = dict(id="b", slug="plain", name="Plain")
    variants = [
        dict(
            id=name[0].lower() * 32, slug=name.lower(), familyId=name, name=name, variantName="Gold",
            published=True, linked=True, token=f"/published/faction-tokens/{name}/token.jpg",
        )
        for name in ("Amber", "Blue")
    ]
    phases = [dict(id=key, label=key, symbol=f"/vector/{icon}.svg") for key, icon in PHASES.items()]
    extra = dict(id="vote", label="Vote", symbol="/vector/icon/balance.svg", before="storm",
                 priority=1, allPlayersMustBeReady=True)
    forecast = dict(id="guess", label="Forecast", type="prediction", before="forces", symbol="/vector/icon/mentat.svg")
    face = dict(side="front", name="Guard", strength=0.5, supportedStrength=1, supportCost=1)
    fixtures = {
        "catalogue": dict(rulesets=[rule], phases=phases),
        "rulesets/r": dict(
            ruleset=rule, board=dict(asset=board, skins=[
                dict(id="custom", name="Test", front="/published/custom-board-skins/x/skin.jpg?v=one"),
                dict(id="other", name="Other", front="/published/custom-board-skins/y/skin.jpg"),
            ]), slots=[], battleDialing="advanced",
            factions=variants + [
                dict(variants[0], id="c" * 32, slug="amber-silver", variantName="Silver"),
                dict(variants[0], id="d" * 32, slug="jade", name="Jade", familyId="Jade", linked=False),
            ],
        ),
        "boards/plain": dict(
            **board, front="/published/boards/b/board.jpg", sectors=[[[0, 0], [1, 1]]],
            territories=[
                dict(name="Hill", type="rock", model="boards/b/0.obj", x=0, z=0),
                dict(name="Valley", type="sand", model="boards/b/1.obj", x=6, z=0),
            ],
            labels=[dict(name="Hill", key="hill", x=0.5, y=0.5), dict(name="Valley", key="valley", x=0.7, y=0.5)],
            details=[
                dict(boundaries=[[[-3, -3], [3, -3], [3, 3], [-3, 3], [-3, -3]]], width=0.02, decals=[]),
                dict(boundaries=[[[-2, -2], [2, -2], [0, 2], [-2, -2]]], width=0.02, decals=[]),
            ],
        ),
        "assets/token-disc/spice": dict(front="/published/token-discs/s/spice.jpg"),
    }
    # One card per deck exercises the last-card path without simulating a physics-driven merge.
    for role, data in (
        ("storm", dict(sectors=5)),
        ("spice", dict(spiceBlow=dict(amount=1, territories=["valley", "hill"], boardId="b", spots=[[276, 244]]))),
        ("treachery", {}),
    ):
        asset = dict(type="deck", slug=role, name=role)
        fixtures["rulesets/r"]["slots"].append(dict(slot=role, asset=asset))
        fixtures["assets/deck/" + role] = dict(
            asset=asset, back="/published/cards/test/back.jpg",
            members=[dict(count=1, front=f"/published/cards/test/{role}.jpg",
                          asset=dict(type="card-" + role, data=data))],
        )
    for variant in variants:
        fixtures["factions/" + variant["id"]] = dict(
            token=variant["token"], tokenBack=variant["token"], shieldRevision="d" * 64,
            troops=[dict(troopId="t", front="/published/faction-troops/v/t.jpg")],
            data=dict(
                rules=dict(spiceCount=3, treacheryCount=0, startText=""), leaders=[], extras=[],
                extraPhases=[forecast, extra] if variant["slug"] == "amber" else [],
                troops=[dict(troopId="t", name="Guards", count=4, faces=[face])], themeColor="#775522",
            ),
        )
    return fixtures


def to_python(value):
    if lua_type(value) != "table":
        return value
    if len(value) and set(value) == set(range(1, len(value) + 1)):
        return [to_python(value[i]) for i in range(1, len(value) + 1)]
    return {key: to_python(item) for key, item in value.items()}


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
UI = {setXml=function(xml, assets)
    stormXml = xml
    if assets then uiAssets = assets end
end, setValue=noop}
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
    local key = assert(url:match("^https://dune%.zone/api/tts/v1/(.+)%.json$"), url)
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
    o.setPosition = function(v) t.posX, t.posY, t.posZ = v[1], v[2], v[3] end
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


def pick_factions(game, count=2):
    for i in range(1, count + 1):
        game.flip(game.find(f"dz:draft:crest:{i}"))


def click_control(game, tag, color="White", duration=None):
    piece = game.find(tag)
    assert piece.interactable and not piece.getLock(), tag
    assert len(piece.getButtons()) == 0, tag
    assert game.press(piece, color) is False, tag
    game.flush(duration)


def check_control(piece, label, title):
    assert piece.data.Name == "Custom_Model"
    assert "/battle/choice.obj" in piece.data.CustomMesh.MeshURL
    assert piece.interactable and not piece.getLock()
    assert len(piece.getButtons()) == 0
    assert not label.interactable and label.data.Text.Text == title
    face, ink = piece.getPosition(), label.getPosition()
    assert 0.5 <= face.y < ink.y < 0.75
    assert abs(face.x - ink.x) < 0.01
    assert abs(face.z - ink.z) < 0.65
    color = piece.data.ColorDiffuse
    assert max(color.r, color.g, color.b) - min(color.r, color.g, color.b) < 0.15


def start_draft(game, color="White", duration=None):
    click_control(game, "dz:draft:start", color, duration)


def start_trade(game, color="White", duration=None):
    click_control(game, "dz:swap:start", color, duration)


def offer_trade(game, check_relief):
    token = game.find("KISS")
    assert all(o.getGMNotes() != "dz:welcome:scope" for o in game.getObjects().values())
    assert len(game.views) == 1
    assert token.data.Name == "Custom_Model"
    assert "/obj/ruleset/base.obj" in token.data.CustomMesh.MeshURL
    assert "/obj/ruleset/collider.obj" in token.data.CustomMesh.ColliderURL
    cover = token.data.ChildObjects[1].CustomMesh
    assert "/obj/ruleset/cover.obj" in cover.MeshURL
    assert cover.DiffuseURL.endswith("/image/rulebook-cover/desert-citadel.png")
    game.rotate(token, 0, True, "Red")
    assert json.loads(game.onSave())["stage"] == "welcome"
    game.Player.Red.seated = True
    game.onChat("https://dune.zone/rulesets/kiss", game.Player.White)
    game.flush()
    game.Player.Red.seated = False
    assert len(game.views) == 2 and game.views[2] > game.views[1]
    draft = json.loads(game.onSave())
    assert token.isDestroyed() and draft["stage"] == "draft" and draft["rule"] == "kiss"
    assert [row["enabled"] for row in draft["draft"]] == [False, False, False]
    for key in ("prev", "next"):
        check_relief("dz:draft:" + key, "generic/arrowhead-triangle")
    tags = {o.getGMNotes() for o in game.getObjects().values()}
    assert "dz:draft:settings" not in tags
    assert "dz:draft:supply" not in tags and "dz:draft:supplyValue" not in tags
    for key, symbol in (("rule", "tools"), ("count", "hand")):
        check_relief("dz:draft:" + key, "icon/" + symbol)
    skin = "dz:draft:skin"
    first_skin = game.find(skin)
    assert draft["skin"] == "custom"
    game.turn(first_skin, -15)
    classic = game.find(skin)
    assert classic.data.ChildObjects[1].CustomMesh.MeshURL.endswith("boards/b/0.obj")
    assert len(classic.data.AttachedVectorLines) == 3  # Two territories and a sector line.
    game.rotate(classic, 15, False, "Red")
    assert not classic.isDestroyed()
    game.turn(classic, 15)
    sample = game.find(skin)
    assert sample.getGUID() == first_skin.getGUID()
    assert not sample.getLock() and sample.interactable
    assert classic.getLock() and not classic.interactable and classic.getPosition().y < 0
    mesh = sample.data.ChildObjects[1].CustomMesh
    assert mesh.MeshURL.endswith("boards/b/0-skin.obj")
    assert mesh.DiffuseURL.endswith("images/custom-board-skins/x/skin.png?v=one")
    assert json.loads(game.onSave())["skin"] == "custom"
    game.flip(sample)
    check_relief(skin, "icon/landscape")
    game.flip(game.find(skin))
    assert game.find(skin).data.ChildObjects[1].CustomMesh.DiffuseURL is None
    game.rotate(game.find(skin), -15, False, "White", 0)
    loading = game.find(skin)
    loading.held_by_color = "White"
    game.flush()
    assert not loading.isDestroyed()
    loading.held_by_color = None
    game.dropOn(loading, game.find("dz:draft:start"))
    assert loading.getLock() and not loading.interactable and loading.getPosition().y < 0
    assert game.find(skin).data.ChildObjects[1].CustomMesh.DiffuseURL.endswith("/y/skin.png")
    game.flip(game.find(skin))
    small = "dz:draft:pool:" + "a" * 32
    pick_factions(game)
    game.turn(game.find("Amber / Gold"), 15)
    assert game.find("Amber / Silver")
    # Filter the shared rows without disturbing the current pool.
    click_control(game, "dz:draft:scope")
    game.searchFactions(game.find("dz:draft:search"), "White", "Jade", False)
    assert json.loads(game.onSave())["search"] == "Jade"
    blue = game.find("dz:draft:pool:" + "b" * 32)
    assert game.find(small).data.Nickname.endswith("Silver")
    game.turn(game.find(small), -15)
    assert game.find("Jade / Gold") and not blue.isDestroyed()
    assert game.find(small).data.Nickname.endswith("Gold")
    game.dropOn(game.find(small), game.find("dz:draft:start"))
    assert json.loads(game.onSave())["page"] == 1
    assert game.find("Amber / Gold").highlighted
    assert blue.getGUID() == game.find("Blue / Gold").getGUID()
    game.flip(game.find("Amber / Gold"))
    assert [row["enabled"] for row in json.loads(game.onSave())["draft"]] == [False, True, False]
    assert game.find("Blue / Gold")
    game.flip(game.find("Amber / Gold"))
    assert game.find("Amber / Gold")
    assert game.onObjectNumberTyped(game.find("dz:draft:count"), "White", 16)
    game.flush()
    assert len(game.Hands.getHands()) == 16
    game.flip(game.find("dz:draft:count"))
    assert len(game.Hands.getHands()) == 2
    game.flip(game.find("Amber / Gold"))
    start_draft(game)
    assert json.loads(game.onSave())["stage"] == "draft"
    game.flip(game.find("Amber / Gold"))
    start_draft(game)
    swap = json.loads(game.onSave())
    assert swap["stage"] == "swap"
    assert len(game.views) == 3 and game.views[3] > game.views[2]
    assert {pick["id"] for pick in swap["picks"]} == {"a" * 32, "b" * 32}

    crest1, crest2 = game.find("dz:swap:crest:1"), game.find("dz:swap:crest:2")
    names = (crest1.data.Nickname, crest2.data.Nickname)
    game.dropOn(crest1, crest2)
    return names


def check_seat_changes(game, load, pending):
    def restore(saved):
        pending.update(responses())
        load(saved)

    def crest(seat):
        return game.find(f"dz:swap:crest:{seat}")

    def ready():
        return {p["seat"] for p in json.loads(game.onSave())["picks"] if p["ready"]}

    def flip_ready(seat, color="Red"):
        # Stay in the grace period after the last trade so we can simulate a seat change.
        game.rotate(crest(seat), 0, True, color, 20)

    def pending_map():
        start_trade(game, duration=0)
        for _ in range(10):
            game.flush(1)
            maps = [o for o in game.getObjects().values() if o.getGMNotes() == "dz:map"]
            if maps:
                assert len(maps) == 1
                return maps[0]
        raise AssertionError("Start did not spawn a map.")

    original = game.onSave()
    white, red = game.Player.White, game.Player.Red
    offer = game.find("dz:swap:offer:1:2")
    red.seated, red.steam_id, red.steam_name = True, "guest-one", "Private Name"
    game.onPlayerChangeColor("Red")
    assert offer.isDestroyed()

    # A replacement can precede the color event. Flipping an old offer must do nothing.
    game.dropOn(crest(2), crest(1), "Red")
    stale = game.find("dz:swap:offer:2:1")
    name = crest(1).data.Nickname
    red.steam_id = "guest-two"
    game.flip(stale)
    assert stale.isDestroyed() and crest(1).data.Nickname == name
    game.dropOn(crest(1), crest(2))
    guest_offer = game.onSave()
    assert red.steam_id not in guest_offer and red.steam_name not in guest_offer
    white.steam_id = "host-id"
    restore(guest_offer)
    assert not json.loads(game.onSave())["offers"]

    game.flip(crest(1))
    flip_ready(2, "White")
    assert ready() == {1, 2}
    game.rotate(crest(2), 0, True, "Red")
    assert ready() == {1}
    flip_ready(2)
    assert ready() == {1, 2}
    saved = game.onSave()
    white.steam_id, red.steam_id = red.steam_id, white.steam_id
    white.host, red.host = False, True
    game.onPlayerChangeColor("White")
    assert not ready()
    white.steam_id, red.steam_id = red.steam_id, white.steam_id
    white.host, red.host = True, False
    restore(saved)
    assert ready() == {1}
    flip_ready(2)
    game.onPlayerChangeColor("Grey")
    red.seated = False
    game.flush()
    assert game.find("dz:swap:state:2").data.Text.Text == "Open to trade"
    restore(saved)
    assert ready() == {1}

    # A host without a seat can still prepare and reload an all-ready solo table.
    white.seated, game.Player.Grey = False, white
    game.onPlayerChangeColor("Grey")
    for seat in (1, 2):
        flip_ready(seat, "Grey")
    solo = game.onSave()
    restore(solo)
    assert ready() == {1, 2}
    white.seated, game.Player.Grey = True, None
    restore(solo)
    red.seated, red.steam_id = True, None
    start_trade(game)
    assert "boards/plain" in pending and ready() == {1}
    flip_ready(2)
    game.onPlayerChangeColor("Red")  # Focus changed, but the same seat is still occupied.
    assert ready() == {1, 2}
    game.onPlayerDisconnect(red)  # The roster can lag a disconnect by a frame.
    assert ready() == {1}

    # Restart while the old requests are in flight, then replace Red again
    # between the map spawn and its callback. Neither attempt may deal pieces.
    old_fetch, replies = game.fetch, responses()
    game.fetch = lambda key: json.dumps(replies[key])
    flip_ready(2)
    start = game.find("dz:swap:start")
    start_trade(game, duration=0)
    red.steam_id = "guest-three"
    game.onPlayerChangeColor("Red")
    game.rotate(crest(2), 0, True, "Red", 0)
    board = pending_map()
    red.steam_id = "guest-four"
    game.flush()
    assert board.isDestroyed() and not start.isDestroyed() and ready() == {1}

    # TTS saves spawned objects, but the callback that starts play won't survive a reload.
    flip_ready(2)
    board = pending_map()
    before_callback = game.onSave()
    game.discardCallbacks()
    game.fetch = old_fetch
    restore(before_callback)
    assert board.isDestroyed() and ready() == {1}
    red.seated, red.steam_id, red.steam_name = False, None, None
    white.steam_id = None
    restore(original)


def start_play(game, names, pending):
    game.flip(game.find("dz:swap:offer:1:2"))
    assert game.find("dz:swap:crest:1").data.Nickname == names[1]
    assert game.find("dz:swap:crest:2").data.Nickname == names[0]
    game.flip(game.find("dz:swap:crest:1"))
    start_trade(game)
    assert "boards/plain" in pending
    game.flip(game.find("dz:swap:crest:2"))
    assert not pending
    assert sum(o.getGMNotes() == "dz:map" for o in game.getObjects().values()) == 1


def prediction_buttons(game):
    panel = ElementTree.fromstring(game.stormXml)
    return {button.get("id").rsplit("_", 1)[1]: button.get("id") for button in panel.iter("Button")}


def choose_prediction(game, color, *actions):
    for action in actions:
        game.choosePrediction(game.Player[color], "", prediction_buttons(game)[action])


def check_prediction(game):
    row = json.loads(game.onSave())["predictions"]["rows"][0]
    owner = row["owner"]
    other = "Red" if owner == "White" else "White"
    was_seated = game.Player[owner].seated
    if not was_seated:
        game.Player[owner].seated = True
        game.onPlayerChangeColor(owner)
        game.flush()
    assert ElementTree.fromstring(game.stormXml).get("visibility") == owner
    choose_prediction(game, owner, "pick2", *(["plus"] * 5), "confirm")
    seal = game.find("dz:prediction:1:seal")
    assert seal.is_face_down and not seal.xml
    seal.zones[1] = game.find("dz:private")
    game.rotate(seal, 0, True, other)
    assert "turn 6" not in seal.data.Nickname
    game.rotate(seal, 0, True, owner)
    assert "turn 6" not in seal.data.Nickname
    seal.zones[1] = None
    game.rotate(seal, 0, True, owner)
    assert seal.data.Nickname.endswith("turn 6")
    assert 'image="mark2"' in seal.xml and 'image="digit6"' in seal.xml and "visibility" not in seal.xml
    game.Player[owner].seated = was_seated


def reach_placement(game):
    """Advance the setup tracker so these tests see the pieces a player would."""
    for _ in range(10):
        opening = json.loads(game.onSave())["opening"]
        step = opening["steps"][opening["index"] - 1]
        if step["kind"] == "forces" and not step.get("before"):
            return
        game.turn(game.find("dz:setup:coin"), 15)
    raise AssertionError("Setup did not reach placement")


def finish_setup(game, other="Red"):
    """Settle the initial storm so the private planners land at their stations."""
    reach_placement(game)
    player = game.Player[other]
    seated = player.seated
    player.seated = True
    game.turn(game.find("dz:setup:coin"), 15)
    game.answerStorm(player)
    game.flush()
    player.seated = seated


def check_opening(game):
    setup = game.find("dz:setup:coin")
    heading = game.find("dz:phase:title").data.Text
    first = game.find("dz:phase:1")
    opening = json.loads(game.onSave())["opening"]
    assert [step["kind"] for step in opening["steps"]] == ["treachery", "prediction", "forces", "storm"]
    assert first.getLock() and heading.Text.startswith("Setup")
    waiting = [o for o in game.getObjects().values() if o.getGMNotes().startswith(
        ("dz:troop:", "dz:terrain:", "dz:supply:storm", "dz:supply:spice", "dz:letters:"))]
    assert waiting and all(o.getPosition().y < 0 and o.getLock() and not o.interactable
                           and "Grey" in o.hidden.values() for o in waiting)
    assert not any(o.getGMNotes().startswith("dz:bay:") for o in game.getObjects().values())
    draw = game.find("dz:supply:treachery").getPosition()
    assert (draw.x, draw.z) == (0, 4)
    # Keep the treachery card in the supply for the auction later in this game.
    game.turn(setup, 15)
    assert setup.data.Nickname.endswith("Forecast")
    game.flip(setup)
    assert setup.data.Nickname.endswith("Forecast")
    check_prediction(game)
    game.flip(setup)
    assert setup.data.Nickname.endswith("Place troops")
    check_pieces(game)
    weather = {o.getGMNotes().split("|")[0]: o for o in game.getObjects().values()
               if o.getGMNotes().startswith(("dz:supply:storm", "dz:supply:spice"))}
    assert set(weather) == {"dz:supply:storm", "dz:supply:spice"}
    assert all(not o.getLock() and not len(o.hidden) for o in weather.values())
    game.flip(setup)
    assert setup.data.Nickname.endswith("Place troops")
    check_auction_setup(game)
    assert len(game.find("dz:terrain:1").lines) == 1
    assert game.find("dz:terrain:1").tooltip is False
    glyphs = game.find("dz:letters:1").data.ChildObjects
    assert [glyphs[i].CustomMesh.MeshURL.split("?")[0] for i in range(1, len(glyphs) + 1)] == [
        f"https://dune.zone/obj/copperplate/{ord(ch)}.obj" for ch in "HILLVALLEY"
    ]
    assert "0 of 2 ready" in heading.Text and "Turn your crest" in setup.data.Description
    assert not len(game.find("dz:order:1").getVectorLines())
    game.flip(game.find("dz:order:1"))
    assert "1 of 2 ready" in heading.Text
    game.flip(game.find("dz:order:2"))
    assert "2 of 2 ready" in heading.Text and "Flip to continue" in setup.data.Description
    game.flip(game.find("dz:order:2"))
    assert "1 of 2 ready" in heading.Text and "Turn your crest" in setup.data.Description
    game.flip(game.find("dz:order:2"))
    game.Player.Red.seated = True
    game.flip(setup)
    assert setup.data.Nickname.endswith("Place the storm")
    assert first.getLock() and "Place the storm" in heading.Text
    game.answerStorm()
    game.flush()
    game.Player.Red.seated = False
    assert game.find("dz:dial:White:1").data.ColorDiffuse.r == 0x77 / 255
    spice = game.find("dz:bank").data.ContainedObjects[1]
    assert spice.ColorDiffuse.r == game.find("dz:dial:White:0").data.ColorDiffuse.r < 1
    assert not first.getLock() and heading.Text.startswith("Turn 1")
    assert setup.isDestroyed()
    assert game.find("dz:alliance:1").data.ColorDiffuse.r == 0x77 / 255
    assert game.find("dz:offerLabel:1").data.Text.Text == "Alliance"
    assert game.find("dz:alliance:1").data.CustomImage.ImageURL == game.find("dz:faction:1").data.CustomImage.ImageURL


def check_pieces(game):
    objects = list(game.getObjects().values())
    assert all(not o.getGMNotes().startswith(("dz:phase:pointer", "dz:welcome", "dz:draft:", "dz:swap:")) for o in objects)
    assert all(o.data.Name != "Bag" for o in objects)
    cases = [o.data for o in objects if o.data.Name == "Custom_Model_Bag"]
    assert sorted((case.Nickname, len(case.ContainedObjects)) for case in cases) == sorted([
        ("Spice", 3), ("Spice", 3), ("Faction items", 0), ("Faction items", 0),
    ])
    troop = game.find("dz:troop:1:1")
    assert troop.data.Nickname == "Guards" and troop.data.Name == "Custom_Tile_Stack"
    assert troop.getQuantity() == 4 and not troop.getLock()
    plate = game.find("dz:reserve:1:1")
    assert plate.data.Name == "Custom_Model" and plate.getLock()
    assert (troop.getPosition().x, troop.getPosition().z) == (plate.getPosition().x, plate.getPosition().z)
    for tag in ("dz:troop:1:1", "dz:faction:1"):
        assert game.find(tag).data.ColorDiffuse.r == 0x77 / 255
    assert not any(o.getGMNotes().startswith("dz:alliance:") for o in objects)
    bank = game.find("dz:bank")
    assert bank.type == "Infinite" and bank.data.CustomMesh.TypeIndex == 7 and bank.data.Bag is None
    assert len(bank.data.ContainedObjects) == 1
    assert to_python(bank.getScale()) == dict(x=0.75, y=0.102, z=0.75)
    for seat in (1, 2):
        for key, symbol, radius in (("purse", "spice", .8), ("items", "worthless", .7)):
            case = game.find(f"dz:{key}:{seat}")
            assert case.getLock() and not case.data.DragSelectable and not case.data.Sticky
            assert to_python(case.getScale()) == dict(x=radius, y=.1, z=radius)
            assert case.data.CustomMesh.MeshURL.split("?")[0].endswith(f"/cases/{symbol}-symbol.obj")
            assert not case.data.CustomMesh.DiffuseURL and not case.data.AttachedVectorLines
            assert abs(case.getPosition().y - .56) < .001
            assert abs(abs(case.getPosition().x) - 6.15) < .001
            assert abs(abs(case.getPosition().z) - (32.75 - 3.48)) < .001
    spice = bank.data.ContainedObjects[1]
    assert spice.Name == "Custom_Tile" and spice.GMNotes == "dz:spice"
    assert game.find("dz:shield:1").data.CustomMesh.MeshURL.split("?")[0].endswith("/shield.obj")
    assert game.find("dz:shield:1").data.CustomMesh.DiffuseURL.endswith("?v=" + "d" * 64)


def check_payments(game):
    token = game.find("dz:faction:1")
    assert all(o.getGMNotes() != "dz:receive:1" for o in game.getObjects().values())
    purse = game.find("dz:purse:1").data.ContainedObjects
    coin = game.find("Spice bank").takeObject()
    game.dropOn(coin, token)
    assert coin.isDestroyed() and len(purse) == 4
    game.turn(token, 15, "Red")
    game.turn(token, 15)
    game.flip(token)
    assert token.is_face_down
    game.flip(token)
    assert not token.is_face_down

    return token


def check_transfers(game, load):
    token, other = game.find("dz:faction:1"), game.find("dz:faction:2")
    stand = game.find("dz:alliance:1")
    game.dropOn(stand, other)
    assert len(json.loads(game.onSave())["alliances"]["offers"]) == 1
    game.dropOn(stand, token)
    assert not json.loads(game.onSave())["alliances"]["offers"]
    purse, recipient = game.find("dz:purse:1"), game.find("dz:purse:2")
    bank = game.find("dz:bank")
    a, b, deposits = purse.getQuantity(), recipient.getQuantity(), bank.deposits

    def balances(left, right, paid=0):
        assert (purse.getQuantity(), recipient.getQuantity(), bank.deposits) == (left, right, deposits + paid)

    def pay(n):
        assert game.onObjectNumberTyped(token, "White", n)
        assert f"Pay {n}</Text>" in token.xml and 'visibility="White"' in token.xml

    assert not game.tryObjectEnterContainer(bank, token)
    assert not game.onObjectNumberTyped(token, "Red", 1)
    pay(2)
    game.turn(token, 15, "Red")
    assert "Pay 2" in token.xml
    game.flip(token)
    assert not token.is_face_down and not token.xml
    pay(3)
    game.onPlayerChangeColor("White")
    assert not token.xml
    pay(3)
    load(game.onSave())
    assert not token.xml
    pay(3)
    game.dropOn(token, game.find("dz:tanks:1"))
    assert not token.xml
    pay(3)
    game.dropOn(token, other, "Red")
    pay(a + 1)
    game.dropOn(token, other)
    purse.data.ContainedObjects[1].Number = 3
    pay(a)
    game.dropOn(token, other)
    purse.data.ContainedObjects[1].Number = None
    balances(a, b)

    # Turning a crest doesn't start a new payment. Collect both sends at once.
    def stacks():
        return [o for o in game.getObjects().values() if o.getGMNotes() == "dz:spice"]
    pay(2)
    balances(a, b)
    game.dropOn(token, other)
    balances(a - 2, b)
    game.turn(other, 15, "Red")
    pay(2)
    game.turn(token, 15)
    assert "Pay 2" in token.xml
    game.dropOn(token, other)
    balances(a - 4, b)
    [first] = stacks()
    assert first.getQuantity() == 4
    game.Player.Red.seated = True
    game.dropOn(first, other, "Red")
    balances(a - 4, b + 4)
    pay(1)
    game.dropOn(token, bank)
    balances(a - 5, b + 4, paid=1)
    recipient.destruct()
    pay(2)
    game.dropOn(token, other)
    assert purse.getQuantity() == a - 5 and not stacks()


def plan_battle(game, lua, token):
    wheel = game.find("White battle wheel")
    assert all(not o.getGMNotes().startswith("dz:plan:") for o in game.getObjects().values())
    privacy = {o.data.FogColor: o for o in game.getObjects().values() if o.getGMNotes() == "dz:private"}
    assert set(privacy) == {"White", "Red"}
    assert wheel.data.CustomMesh.MeshURL.split("?")[0].endswith("/wheel/paper.obj")
    assert wheel.data.ChildObjects[1].CustomMesh.MeshURL.split("?")[0].endswith("/wheel/rim.obj")
    for index, name in enumerate(("token", "cheap-hero", "no-leader"), 2):
        layer = wheel.data.ChildObjects[index]
        assert layer.CustomMesh.MeshURL.split("?")[0].endswith(f"/wheel/{name}.obj")
        assert layer.CustomMesh.CastShadows is False
    assert wheel.data.ChildObjects[2].CustomMesh.DiffuseURL
    assert not game.tryObjectEnterContainer(wheel, token)
    wheel.zones = lua.table(privacy["White"])
    game.turn(wheel, 15, "Red")
    assert not wheel.xml
    game.onObjectNumberTyped(wheel, "White", 3)
    game.turn(wheel, -15)
    assert 'visibility="White"' in wheel.xml and "2½" not in wheel.data.Nickname
    troops = game.find("dz:dial:White:1")
    game.onObjectNumberTyped(troops, "White", 2)
    game.turn(wheel, 15)
    game.onObjectNumberTyped(troops, "White", 4)
    plan = json.loads(game.onSave())["wheels"]["White"]
    assert plan["strength"] == 2 and plan["value"] == 2.5
    game.flip(wheel)
    assert 'visibility="White"' in wheel.xml and wheel.getRotation().z == 0
    wheel.zones = lua.table()
    wheel.setPosition(lua.table(0, 0.9, 0))
    return wheel


def check_weather(game, coins, load):
    marker = game.find("Storm")
    control = game.find("dz:setup:coin")
    game.flip(control)
    assert json.loads(game.onSave())["storm"] == 4
    marker.held_by_color = "White"
    game.flip(control)
    assert json.loads(game.onSave())["weather"]["move"] == 5
    marker.held_by_color = None
    game.flip(control)
    assert json.loads(game.onSave())["storm"] == 17
    game.flip(control)
    assert "move" not in json.loads(game.onSave())["weather"]
    game.turn(coins["storm"], 30)

    bank = game.find("dz:bank")
    template = to_python(bank.data.ContainedObjects)

    def loose_spice():
        return [o for o in game.getObjects().values() if o.getGMNotes() == "dz:spice"]

    tiles = [game.find("dz:terrain:1"), game.find("dz:terrain:2")]
    borders = [to_python(tile.lines) for tile in tiles]
    game.flip(control, 60)  # Inspect the guides before their seven-second timeout.
    assert not loose_spice() and "Hill" in control.data.Description
    # The card marks Hill even though it lists Valley first. Each guide follows its own polygon.
    for tile, border, tint in zip(tiles, borders, ("64e6db", "fff8dd")):
        assert tile.highlighted and len(tile.lines) == 2
        guide = tile.lines[2]
        assert [p[::2] for p in to_python(guide.points)] == [p[::2] for p in border[0]["points"]]
        assert bytes(round(guide.color[c] * 255) for c in "rgb").hex() == tint
    revealed = game.onSave()
    game.rotate(control, 15, False, "White", 60)
    assert not loose_spice() and not any(tile.highlighted for tile in tiles)
    assert [to_python(tile.lines) for tile in tiles] == borders
    load(revealed)
    game.flip(game.find("dz:setup:coin"))
    assert to_python(bank.data.ContainedObjects) == template
    spice, = loose_spice()
    assert max(abs(spice.getPosition().x), abs(spice.getPosition().z)) < 3
    game.turn(coins["spice-blow"], 30)
    return spice


def check_charity(game):
    token = game.find("dz:faction:1")
    bank, purse = game.find("dz:bank"), game.find("dz:purse:1")
    before = purse.getQuantity()
    assert not game.onObjectNumberTyped(token, "Red", 2)
    assert game.onObjectNumberTyped(token, "White", 0)
    game.flush()
    assert purse.getQuantity() == before
    game.flip(token)
    assert not token.is_face_down
    assert game.onObjectNumberTyped(token, "White", 2)
    game.flush()
    assert purse.getQuantity() == before + 3
    # TTS reports 99 for an infinite bag even when the next draw exceeds that.
    assert game.onObjectNumberTyped(token, "White", 100)
    game.flush()
    assert purse.getQuantity() == before + 103 and len(bank.data.ContainedObjects) == 1


def check_auction_setup(game):
    supply = game.find("dz:supply:treachery")
    assert supply.getPosition().z == game.find("dz:bay:tray:treachery").getPosition().z
    assert not json.loads(game.onSave())["auction"].get("current")
    tags = [o.getGMNotes() for o in game.getObjects().values()]
    assert not any(tag.startswith(("dz:bidder:", "dz:auction:")) for tag in tags)
    assert not {"dz:bay:auction", "dz:bay:count"}.intersection(tags)


def bid_option_button(xml, label, color="White"):
    root = ElementTree.fromstring(f"<root>{xml or ''}</root>")
    panel = root.find(f'.//Panel[@id="bidOptions_{color}"][@visibility="{color}"]')
    if panel is None:
        return None
    for button in panel.iter("Button"):
        if (button.text == label and button.get("onClick") == "bidChoice"
                and button.get("id", "").startswith("bidOption")):
            return button.get("id")


def check_auction(game, load, phase):
    def bid():
        return json.loads(game.onSave())["bidder"]

    def click(label, color="White", frames=None):
        face = game.find("dz:auction:face")
        root = ElementTree.fromstring(f"<root>{face.xml}</root>")
        controls = [node for node in root.iter() if node.get("onClick") == "Global/bidChoice"]
        matches = [node for node in controls if node.text == label or node.get("tooltip") == label]
        assert len(matches) == 1, (label, [node.text for node in controls])
        game.bidChoice(game.Player[color], "-1", matches[0].get("id"))
        game.flush(frames)

    def option(label):
        click("Options")
        button = bid_option_button(game.stormXml, label)
        assert button, label
        game.bidChoice(game.Player.White, "-1", button)
        game.flush()

    lot = game.find("dz:supply:treachery")
    crest = game.find("dz:faction:1")
    game.flip(crest)
    assert ">1</Text>" in game.find("dz:auction:face").xml
    game.flip(crest)
    assert ">2</Text>" in game.find("dz:auction:face").xml
    game.Player.Red.seated = True
    game.flip(game.find("dz:faction:2"))
    assert game.find("dz:faction:2").is_face_down
    game.flip(game.find("dz:faction:2"))
    assert not game.find("dz:faction:2").is_face_down
    game.Player.Red.seated = False
    click("+", "Red")
    click("Lay out cards", "Red")
    assert lot.getPosition().z == game.find("dz:bay:tray:treachery").getPosition().z
    assert "count" not in json.loads(game.onSave())["auction"]
    click("+")
    assert json.loads(game.onSave())["auction"]["count"] == 3
    click("Options", "Red")
    assert json.loads(game.onSave())["auction"]["count"] == 3
    option("Auto")
    assert "count" not in json.loads(game.onSave())["auction"]
    click("Lay out cards", frames=1)
    game.turn(phase, 30)
    assert not phase.getLock()
    assert lot.is_face_down and bid()["lot"] == lot.getGUID()
    click("Start bidding", "Red")
    prepared = json.loads(game.onSave())
    assert prepared["auction"]["prepared"] == prepared["phaseStep"]
    load(game.onSave())
    click("Start bid at Amber")
    assert game.find("dz:auction:face").getRotation().y == 0
    click("Start bidding")
    assert "prepared" not in json.loads(game.onSave())["auction"]
    assert bid()["turn"] == 1 and bid()["seconds"] == 30
    click("+", "Red")
    assert bid()["amount"] == 0
    game.Player.White.showInputDialog = lambda _, default, respond: respond("4", "White")
    click("Bid")
    game.Player.White.showInputDialog = None
    game.rotate(crest, 0, True, "Red")
    assert not crest.is_face_down and bid()["turn"] == 1 and bid()["amount"] == 4
    click("-")
    click("Confirm")
    assert bid()["turn"] == 2 and bid()["amount"] == 3
    assert game.find("dz:auction:face").getRotation().y == 180
    # White can pass for Red even while inspecting the lot.
    lot.held_by_color = "White"
    click("Pass")
    lot.held_by_color = None
    game.onObjectDrop("White", lot)
    game.flush()
    assert "turn" not in bid() and bid()["high"] == 1 and bid()["amount"] == 3
    load(game.onSave())
    assert "turn" not in bid() and bid()["high"] == 1 and bid()["amount"] == 3


def check_revival(game):
    reserve, marker = game.find("dz:troop:1:1"), game.find("dz:tanks:1")
    troop = reserve.takeObject()
    game.dropOn(troop, marker)
    assert marker.getLock() and not marker.interactable
    assert game.onObjectNumberTyped(troop, "Red", 1)
    assert reserve.getQuantity() == 3
    assert game.onObjectNumberTyped(troop, "White", 1)
    game.flush()
    assert troop.isDestroyed() and reserve.getQuantity() == 4


def check_phases(game, load):
    coins = {name: game.find(f"dz:phase:{i}") for i, name in enumerate(["vote", *PHASES], 1)}
    vote = coins["vote"]
    game.turn(vote, 15)
    assert vote.getRotation().y == 0 and not vote.getLock()
    game.rotate(vote, 30, False, "Red")
    assert not vote.getLock()
    game.flip(game.find("dz:order:1"))
    game.flip(game.find("dz:order:2"))
    game.turn(vote, 30)
    assert vote.getLock() and coins["storm"].getLock() and not coins["spice-blow"].getLock()
    # The setup storm replaces the first draw. Exercise the normal draw on turn two.
    second = json.loads(game.onSave())
    second["phaseStep"] = len(second["phases"]) + 1
    load(json.dumps(second))
    assert not coins["storm"].getLock()
    spice = check_weather(game, coins, load)
    check_charity(game)
    game.turn(coins["choam-charity"], 30)
    assert not coins["bidding"].getLock()
    check_auction(game, load, coins["bidding"])
    payer = game.find("dz:faction:1")
    assert game.onObjectNumberTyped(payer, "White", 1) and "Pay 1" in payer.xml
    game.turn(coins["bidding"], 30)
    assert not payer.xml
    assert "bidder" not in json.loads(game.onSave())
    check_revival(game)
    game.turn(coins["revival"], 30)

    # Red goes first after the storm crosses sector zero.
    ring, red = game.find("dz:faction:1"), game.find("dz:faction:2")
    assert game.find("dz:movement:rim").getRotation().y == red.getRotation().y
    assert not ring.is_face_down
    game.flip(red)
    assert red.is_face_down
    game.Time = {"delta_time": 1 / 60}
    for _ in range(120):
        game.onUpdate()
    game.Time = None
    assert game.find("dz:movement:rim").getRotation().y == ring.getRotation().y
    game.flip(red)
    assert not red.is_face_down
    game.flip(ring)
    assert ring.is_face_down
    game.flip(red)
    game.turn(coins["shipment-and-movement"], 30)
    assert not ring.is_face_down
    assert not coins["battle"].getLock()
    game.onObjectNumberTyped(game.find("dz:dial:White:1"), "White", 3)
    game.onObjectNumberTyped(game.find("dz:dial:White:0"), "White", 2)
    dial = json.loads(game.onSave())["wheels"]["White"]
    assert dial["strength"] == 2.5 and dial["spice"] == 2
    game.turn(coins["battle"], 30)
    purse = game.find("dz:purse:1")
    before = purse.getQuantity()
    game.dropOn(game.find("dz:faction:1"), spice)
    assert spice.isDestroyed() and purse.getQuantity() == before + 1
    game.turn(coins["spice-collection"], 30)
    pause = coins["mentat-pause"]
    game.turn(pause, 30)  # Let the first override request expire.
    game.rotate(pause, 30, False, "White", 30)
    assert not pause.getLock()
    game.turn(pause, 30)
    assert not vote.getLock() and vote.data.Nickname.startswith("Turn 3")
    assert "Back to turn 2" in vote.menu
    game.flip(game.find("dz:order:1"))
    game.flip(game.find("dz:order:2"))
    game.turn(vote, -30)
    assert not pause.getLock() and pause.data.Nickname.startswith("Turn 2")
    assert "Start turn 3" in pause.menu


def check_sudden_death_result(game, load):
    def saved():
        return json.loads(game.onSave())

    def tick():
        for frame in range(60):
            game.Time = {"delta_time": 1 / 60, "time": frame / 60}
            game.onUpdate()
            game.flush(1)
        game.Time = None

    play = saved()
    play["phaseStep"] = 10 * len(play["phases"]) - 1
    play["order"][0]["fremen"] = True
    load(json.dumps(play))
    for seat in (1, 2):
        game.flip(game.find(f"dz:order:{seat}"))
    game.turn(game.find(f"dz:phase:{len(play['phases'])}"), 30)
    assert saved()["suddenDeath"]

    rim = [game.find(f"dz:faction:{seat}") for seat in (1, 2)]
    for step in (30, 31, 32):
        assert saved()["phaseStep"] == step
        phase = game.find(f"dz:phase:{step % 3 + 1}")
        advance = phase.menu["Next phase"]
        assert "winners' rim crests" in phase.data.Description
        wreath = game.find("dz:result:coin")
        assert "crests from the rim" in wreath.data.Description
        if step == 31:
            game.flip(rim[0])
        elif step == 32:
            for crest in rim:
                game.flip(crest)
        turns = saved()["turns"]
        for crest in rim:
            position, face = crest.getPosition(), crest.is_face_down
            game.dropOn(crest, wreath)
            after = crest.getPosition()
            assert (after.x, after.z, crest.is_face_down) == (position.x, position.z, face)
        game.flip(wreath)
        result = saved()["result"]
        assert result["seats"] == [1, 2] and result["kind"] == "alliance"
        assert result["turns"] == turns
        advance("White")
        game.flush()
        load(game.onSave())
        assert saved()["result"] == result
        tick()
        assert saved()["phaseStep"] == step and phase.getLock()
        game.flip(game.find("dz:result:coin"))
        resumed = saved()
        assert "result" not in resumed and resumed["turns"] == turns
        assert not phase.getLock()
        if step == 30:
            assert game.find("dz:revival:coin").interactable
        if step == 32:
            assert game.find("dz:beacon").interactable
            tick()
        else:
            game.rotate(phase, 30, False, "White", 30)
            if saved()["phaseStep"] == step:
                game.rotate(phase, 30, False, "White", 30)
        assert saved()["phaseStep"] == step + 1


def test_save():
    root = Path(__file__).resolve().parents[2]
    save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
    # A starter must work outside the machine that built it. A populated
    # save can bring along a previous deal, its seats and private cards.
    assert not save.get("LuaScriptState")
    assert save["Hands"]["Enable"] and not save["Hands"]["DisableUnused"]
    host, = save["ObjectStates"]
    assert (host["Name"], host["FogColor"], host["GMNotes"]) == ("HandTrigger", "White", "dz:hand")
    assert "file://" not in save["LuaScript"]
    lua = LuaRuntime()
    game = lua.globals()
    pending = responses()
    game.fetch = lambda key: json.dumps(pending.pop(key))
    game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
    game.encode = lambda value: json.dumps(to_python(value))
    lua.execute(TABLE)
    for data in save["ObjectStates"]:
        game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))

    def load(saved):
        lua.execute(save["LuaScript"])
        game.onLoad(saved)
        game.flush()

    def check_relief(name, symbol):
        object = game.find(name)
        attachments = object.getAttachments()
        if object.data.ChildObjects and object.data.CustomMesh:
            assert len(object.data.ChildObjects) == 1, name
            mesh = object.data.ChildObjects[1].CustomMesh.MeshURL
        else:
            assert len(attachments) == 1, name
            mesh = attachments[1].url
        assert mesh.split("?")[0] == f"https://dune.zone/obj/{symbol}.obj", name
        assert (root / "media/vector" / f"{symbol}.svg").is_file(), symbol

    load(save.get("LuaScriptState", ""))
    assert json.loads(game.onSave())["stage"] == "welcome"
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
    assert 'visibility="White"' in wheel.xml and "2½" in wheel.xml
    game.turn(token, -15)
    game.flip(wheel, 10)
    game.flip(wheel)  # A second flip cannot reset while the plan is opening.
    assert wheel.data.Nickname.endswith("Strength 2½") and "visibility" not in wheel.xml
    game.flip(wheel)
    assert wheel.xml == ""
    check_relief("Storm", "icon/storrm_standalone")
    check_relief("dz:phase:1", "icon/balance")
    check_relief("dz:phase:2", "icon/storm_disc")
    check_phases(game, load)
    check_transfers(game, load)
    check_sudden_death_result(game, load)
    assert len(game.views) == before


if __name__ == "__main__":
    test_save()
