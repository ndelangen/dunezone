-- Load trusted saves only. The runner executes scenario code directly.
local players, buildActions, parseXml, writeXml, sourceName = ...
local compile = load
local world, scripts, api = {}, {}, {}
if sourceName then
    local inspect, hook = debug.getinfo, debug.sethook
    local hits = {}
    world.hits = hits
    local function record(_, line)
        local lines = hits[inspect(2, "S").source]
        if lines then lines[line] = (lines[line] or 0) + 1 end
    end
    -- Lua 5.2 stores hooks per thread. Both constructors can create a
    -- suspended script that resumes after its originating callback ends.
    local create, wrap = coroutine.create, coroutine.wrap
    coroutine.create = function(fn)
        local thread = create(fn)
        hook(thread, record, "l")
        return thread
    end
    coroutine.wrap = function(fn)
        return wrap(function(...)
            hook(record, "l")
            return fn(...)
        end)
    end
    hook(record, "l")
end
io, os, package, python, debug, require, loadfile, dofile, load = nil
local save, loading, reserved = nil, false, {}
Global = {UI=UI}
self = Global
getAllObjects = getObjects
destroyObject = function(object) object.destruct() end
function getObjectsWithTag(tag)
    local matches = {}
    for _, object in ipairs(getObjects()) do
        if object.hasTag(tag) then table.insert(matches, object) end
    end
    return matches
end
WebRequest.head = function(url) error("Missing HEAD fixture for " .. url) end
local fetchData = WebRequest.get
function WebRequest.get(url, callback)
    if not fetch then error("Missing GET fixture for " .. url) end
    return fetchData(url, callback)
end

function log(value, label, tags)
    local text = tostring(value)
    -- Dune logs the original Lua error inside a pcall handler.
    if (" " .. (tags or ""):lower() .. " "):find("%serror%s")
        or text:match("%.lua:%d+:") or text:lower():match("^error:") then
        error(text, 2)
    end
    print(label or "", text)
end

local function lookup(nodes, id)
    for _, node in ipairs(nodes) do
        if node.attributes.id == id then return node end
        local found = lookup(node.children, id)
        if found then return found end
    end
end

-- The desktop exposes live changes in getXml(), but saves the original XmlUI.
local function uiValues(ui, xml)
    local setXml = ui.setXml
    local nodes
    ui.getXml = function()
        if not xml and nodes then xml = writeXml(nodes) end
        return xml or ""
    end
    ui.getXmlTable = function()
        nodes = nodes or parseXml(ui.getXml())
        return nodes
    end
    ui.setXml = function(raw, assets)
        xml, nodes = raw, nil
        setXml(raw, assets)
    end
    ui.getAttribute = function(id, key)
        local node = lookup(ui.getXmlTable(), id)
        return node and node.attributes[key]
    end
    ui.setAttribute = function(id, key, value)
        local node = lookup(ui.getXmlTable(), id)
        if node then
            node.attributes[key] = tostring(value)
            xml = nil
        end
    end
    ui.setValue = function(id, value)
        local node = lookup(ui.getXmlTable(), id)
        if node then
            node.value = tostring(value)
            xml = nil
        end
    end
    ui.getValue = function(id)
        local node = lookup(ui.getXmlTable(), id)
        return node and node.value
    end
end

local function emit(event, ...)
    local count, allowed = #scripts, true
    -- Number handlers consume a key with true. Action handlers veto with false.
    local cancel = event == "onObjectNumberTyped"
    if _G[event] and _G[event](...) == cancel then allowed = false end
    for i=1,count do
        local env = scripts[i]
        if not env.self.isDestroyed() and env[event] then
            if env[event](...) == cancel then allowed = false end
        end
    end
    return allowed
end

-- Run pending callbacks in registration order. Never run a newly scheduled
-- callback during the same frame, even when the requested delay is zero.
local fps = 60
local current, serial, pending, due = 0, 0, {}, {}
Time = {frame_count=0, time=0, delta_time=1/fps, fixed_delta_time=1/90}
local function schedule(delay, callback, repetitions)
    serial = serial + 1
    local id = serial
    local function enqueue()
        local frame = current + math.max(1, math.ceil(delay))
        due[frame] = due[frame] or {}
        table.insert(due[frame], id)
    end
    pending[id] = function()
        local done = callback()
        if repetitions ~= -1 then repetitions = repetitions - 1 end
        if done or repetitions == 0 then pending[id] = nil end
        if pending[id] then enqueue() end
    end
    enqueue()
    return id
end

function Wait.frames(callback, frames)
    return schedule(frames or 1, callback, 1)
end

function Wait.time(callback, seconds, repetitions)
    repetitions = repetitions or 1
    assert(repetitions == -1 or (repetitions > 0 and repetitions % 1 == 0),
        "Wait.time expects a positive repetition count or -1")
    return schedule(seconds * fps, function() callback() end, repetitions)
end

function Wait.condition(callback, ready, seconds, timeout)
    local deadline = seconds and seconds >= 0 and current + math.ceil(seconds * fps)
    return schedule(1, function()
        if ready() then
            callback()
            return true
        elseif deadline and current >= deadline then
            if timeout then timeout() end
            return true
        end
    end, -1)
end

function Wait.stop(id) pending[id] = nil end
function Wait.stopAll() pending, due = {}, {} end
discardCallbacks = Wait.stopAll

function world.advance(frames)
    for i=1,frames do
        current = current + 1
        Time.frame_count = current
        Time.time = current / fps
        -- TTS sends 90 fixed updates per second. These ticks dispatch Lua
        -- callbacks only. Object movement never predicts Unity collisions.
        emit("onFixedUpdate")
        if current % 2 == 0 then emit("onFixedUpdate") end
        emit("onUpdate")
        for _, id in ipairs(due[current] or {}) do
            if pending[id] then pending[id]() end
        end
        due[current] = nil
    end
end

function flush(frames)
    if frames then return world.advance(frames) end
    for _=1,10000 do
        if not next(pending) then return end
        world.advance(1)
    end
    assert(not next(pending), "Callbacks still pending after 10000 frames. Advance a fixed number of frames instead.")
end

local function script(owner, data, env, name)
    owner.getVar = function(key) return env[key] end
    owner.setVar = function(key, value) env[key] = value end
    owner.getTable, owner.setTable = owner.getVar, owner.setVar
    owner.call = function(key, params)
        local fn = assert(env[key], name .. " has no function " .. key)
        return fn(params)
    end
    owner.script_state = data.LuaScriptState or ""
    if data.LuaScript and data.LuaScript ~= "" then
        local path = sourceName and sourceName(name, data.LuaScript, owner == Global) or name .. ".lua"
        local source = "@" .. path
        local chunk = assert(compile(data.LuaScript, source, "t", env))
        if sourceName then world.hits[source] = world.hits[source] or {} end
        chunk()
    end
end

local function objectScript(object, defer)
    local env = setmetatable({self=object, UI=object.UI}, {__index=api})
    env._G = env
    script(object, object.data, env, object.getGUID())
    if object.data.LuaScript and object.data.LuaScript ~= "" then
        table.insert(scripts, env)
        if not defer and env.onLoad then env.onLoad(object.script_state) end
    end
end

local function xyz(v)
    return {v.x or v[1], v.y or v[2], v.z or v[3]}
end

local function rest(velocity)
    for _, component in ipairs(xyz(velocity)) do
        assert(component == 0, "Physics requires the TTS engine")
    end
end

-- Saved data crosses the script boundary by value, including nested cards.
local function copy(value)
    if type(value) ~= "table" then return value end
    local result = {}
    for key, child in pairs(value) do result[key] = copy(child) end
    return result
end

local function vector(v)
    local p = xyz(v or {})
    return {x=p[1] or 0, y=p[2] or 0, z=p[3] or 0}
end

local function bindLines(owner, data, key)
    owner.getVectorLines = function()
        local lines = copy(data[key] or {})
        for _, line in ipairs(lines) do
            line.points, line.points3 = line.points3 or line.points, nil
        end
        return lines
    end
    owner.setVectorLines = function(lines)
        local saved = copy(lines)
        for _, line in ipairs(saved) do
            line.points3, line.points = line.points or line.points3, nil
            for i, point in ipairs(line.points3) do line.points3[i] = vector(point) end
        end
        data[key] = #saved > 0 and saved or nil
    end
end

-- TTS saves rotated points with a Rotation field. Scripts get a separate
-- rotation_snap flag, even when the requested angle is zero.
local function bindSnaps(owner, data, key)
    owner.getSnapPoints = function()
        local points = {}
        for i, p in ipairs(data[key] or {}) do
            points[i] = {
                position=vector(p.Position), rotation=vector(p.Rotation),
                rotation_snap=p.Rotation ~= nil, tags=copy(p.Tags or {})
            }
        end
        return points
    end
    owner.setSnapPoints = function(points)
        local saved = {}
        for i, p in ipairs(points) do
            saved[i] = {
                Position=vector(p.position), Tags=copy(p.tags),
                Rotation=p.rotation_snap and vector(p.rotation) or nil
            }
        end
        data[key] = saved
    end
end

local function destroy(object)
    players.remove(object)
    emit("onObjectDestroy", object)
    if object.getVar and object.getVar("onDestroy") then object.call("onDestroy") end
end

local function stateChanged(object, previous)
    emit("onObjectStateChange", object, previous)
    if not object.isDestroyed() and object.getVar("onStateChange") then
        object.call("onStateChange", previous)
    end
end

-- Lua 5.2 delegates math.random to the platform C library. Use the same
-- Park-Miller sequence for script draws and deck shuffles on every host.
local seed = 42
function math.randomseed(value)
    seed = math.floor(value) % 2147483647
    if seed == 0 then seed = 1 end
end

function math.random(low, high)
    seed = seed * 48271 % 2147483647
    local fraction = (seed - 1) / 2147483646
    if low == nil then return fraction end
    if high == nil then low, high = 1, low end
    assert(low <= high, "empty random interval")
    return low + math.floor(fraction * (high - low + 1))
end

local function shuffle(deck)
    local cards, ids = deck.ContainedObjects, deck.DeckIDs
    for i=#cards,2,-1 do
        local j = math.random(i)
        cards[i], cards[j] = cards[j], cards[i]
        if ids then ids[i], ids[j] = ids[j], ids[i] end
    end
end

local function reserve(data)
    if data.GUID and data.GUID ~= "" then reserved[data.GUID] = true end
    for _, child in ipairs(data.ContainedObjects or {}) do reserve(child) end
    for _, child in ipairs(data.ChildObjects or {}) do reserve(child) end
    for _, state in pairs(data.States or {}) do reserve(state) end
end

-- ChildObjects use parent-local transforms. Match the table's positionToWorld
-- convention for pieces lying face up or face down, including scaled parents.
local function attachmentPose(parent, child, attaching)
    local p, r, scale = parent.getPosition(), parent.getRotation(), parent.getScale()
    local side = parent.is_face_down and -1 or 1
    local t = child.Transform or {}
    child.Transform = t
    local x, y, z = t.posX or 0, t.posY or 0, t.posZ or 0
    if attaching then
        local c, s = math.cos(math.rad(r.y)), math.sin(math.rad(r.y))
        local dx, dz = x - p.x, z - p.z
        t.posX = side * (dx*c - dz*s) / scale.x
        t.posY = side * (y - p.y) / scale.y
        t.posZ = (dx*s + dz*c) / scale.z
        t.rotY = (side * ((t.rotY or 0) - r.y)) % 360
    else
        t.posX, t.posY, t.posZ = table.unpack(parent.positionToWorld({x,y,z}))
        t.rotY = (r.y + side * (t.rotY or 0)) % 360
    end
    t.rotZ = ((t.rotZ or 0) + (attaching and -r.z or r.z)) % 360
    for _, axis in ipairs({"x","y","z"}) do
        local key = "scale" .. axis:upper()
        local size = t[key] or 1
        t[key] = attaching and size / scale[axis] or size * scale[axis]
    end
end

local function bindAttachments(owner, data)
    owner.getAttachments = function()
        local result = {}
        for i, part in ipairs(data.ChildObjects or {}) do
            result[i] = {
                index=i-1, guid=part.GUID, gm_notes=part.GMNotes or "", tags=copy(part.Tags or {}),
                name=part.Nickname or "", nickname=part.Nickname or "", description=part.Description or "",
                lua_script=part.LuaScript or "", lua_script_state=part.LuaScriptState or "",
                url=part.CustomMesh and part.CustomMesh.MeshURL or part.CustomImage and part.CustomImage.ImageURL
            }
        end
        return result
    end
    owner.addAttachment = function(part)
        assert(part ~= owner and not part.isDestroyed(), "Expected an unattached object")
        local child = part.getData()
        if part.getVar("onSave") then child.LuaScriptState = part.call("onSave") or "" end
        attachmentPose(owner, child, true)
        data.ChildObjects = data.ChildObjects or {}
        table.insert(data.ChildObjects, child)
        part.destruct()
    end
    owner.removeAttachment = function(index)
        local child = table.remove(data.ChildObjects, index + 1)
        if #data.ChildObjects == 0 then data.ChildObjects = nil end
        attachmentPose(owner, child, false)
        return spawnObjectData({data=child})
    end
end

local actions = buildActions(emit, players)
world.perform = actions.perform
local spawn, guid = spawnObjectData, 0
function spawnObjectData(params)
    local data = copy(params.data)
    if not loading then reserve(data) end
    local id = data.GUID
    if not id or id == "" or getObjectFromGUID(id) then
        repeat
            guid = guid + 1
            id = string.format("%06x", guid)
        until not reserved[id] and not getObjectFromGUID(id)
    end
    data.GUID = id
    reserved[id] = true
    data.Transform = data.Transform or {}
    local t = data.Transform
    t.posX, t.posY, t.posZ = t.posX or 0, t.posY or 0, t.posZ or 0
    local o = spawn({data=data, guid=id, on_destroy=destroy, on_state_change=stateChanged,
        callback_function=params.callback_function})
    o.interactable = true
    o.drop = function() return actions.drop(o) end
    uiValues(o.UI, data.XmlUI)
    o.getData = function() return copy(data) end
    bindSnaps(o, data, "AttachedSnapPoints")
    bindLines(o, data, "AttachedVectorLines")
    bindAttachments(o, data)
    if o.type == "Deck" or o.type == "DeckCustom" then
        o.type = "Deck"
        o.shuffle = function() shuffle(data) end
    end
    o.setVelocity, o.setAngularVelocity = rest, rest
    o.getDescription = function() return data.Description or "" end
    o.setPosition = function(v) t.posX, t.posY, t.posZ = table.unpack(xyz(v)) end
    local rotate = o.setRotation
    o.setRotation = function(v)
        local angles = xyz(v)
        t.rotX = angles[1]
        rotate(angles)
    end
    o.setPositionSmooth, o.setRotationSmooth = o.setPosition, o.setRotation
    o.setScale = function(v) t.scaleX, t.scaleY, t.scaleZ = table.unpack(xyz(v)) end
    o.flip = function() o.setRotation({t.rotX or 0, t.rotY or 0, (180 - (t.rotZ or 0)) % 360}) end
    o.getRotation = function() return {x=t.rotX or 0,y=t.rotY or 0,z=t.rotZ or 0} end
    if params.position then o.setPosition(params.position) end
    if params.rotation then o.setRotation(params.rotation) end
    if params.scale then o.setScale(params.scale) end
    players.bind(o)
    if not loading then
        objectScript(o)
        emit("onObjectSpawn", o)
    end
    return o
end

function spawnObject(params)
    return spawnObjectData({
        data={Name=params.type}, position=params.position, rotation=params.rotation,
        scale=params.scale, callback_function=params.callback_function
    })
end

function world.seat(roster) players.install(roster, emit) end
world.roster = players.roster
world.changeColor = players.changeColor
world.disconnect = players.disconnect

function world.join(row)
    assert(players.active, "Configure players before loading the save.")
    players.join(row)
end

function world.load(data)
    uiValues(UI, data.XmlUI)
    save, loading = data, true
    bindSnaps(Global, save, "SnapPoints")
    bindLines(Global, save, "VectorLines")
    local objects, roots = {}, {}
    for _, row in ipairs(save.ObjectStates or {}) do
        if row.GUID and row.GUID ~= "" then
            assert(not roots[row.GUID], "Duplicate saved GUID " .. row.GUID)
            roots[row.GUID] = true
        end
        reserve(row)
    end
    for _, row in ipairs(save.ObjectStates or {}) do
        table.insert(objects, spawnObjectData({data=row}))
    end
    players.restore(data.__simHands)
    loading = false
    -- Share the engine API, while keeping each script's globals private.
    for key, value in pairs(_G) do api[key] = value end
    script(Global, save, _G, "Global")
    for _, object in ipairs(objects) do objectScript(object, true) end
    for _, object in ipairs(objects) do
        if not object.isDestroyed() and object.getVar("onLoad") then
            object.call("onLoad", object.script_state)
        end
    end
    if onLoad then onLoad(Global.script_state) end
end

-- Keep the existing Lua smoke gesture on the same event path as scenario actors.
function dropOn(piece, target, color, frames)
    color = color or "White"
    if world.perform(color, "pick_up", piece.getGUID()) then
        world.perform(color, "drop", piece.getGUID(), target.getGUID())
    end
    flush(frames)
end

local function orderedObjects()
    local objects = getObjects()
    table.sort(objects, function(a,b) return a.getGUID() < b.getGUID() end)
    return objects
end

function world.snapshot()
    local result = {}
    for _, object in ipairs(orderedObjects()) do
        local p = object.getPosition()
        table.insert(result, {
            guid=object.getGUID(), name=object.getName(), x=p.x, y=p.y, z=p.z
        })
    end
    return result
end

function world.capture()
    if onSave then save.LuaScriptState = onSave() or "" end
    save.__simRoster = players.roster()
    save.__simHands = players.capture()
    save.ObjectStates = {}
    for _, object in ipairs(orderedObjects()) do
        local data = object.getData()
        if object.getVar("onSave") then data.LuaScriptState = object.call("onSave") or "" end
        table.insert(save.ObjectStates, data)
    end
    return save
end

return world
