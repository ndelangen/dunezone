-- Outside the largest table, so hidden colliders cannot lift a piece in play.
local Motion = {below = {42, -5, 42}}
local moves, parking = {}, {}
local hidden = {"Grey", "Black"}
for _, color in ipairs(available) do hidden[#hidden+1] = color end

local function xyz(v)
    if v then return {v.x or v[1], v.y or v[2], v.z or v[3]} end
end

local function key(object)
    -- TTS only guarantees a stable GUID after the spawn callback.
    if object.spawning then return object end
    local id = object.getGUID()
    return id and id ~= "" and id or object
end

function Motion.busy(object)
    return moves[key(object)] ~= nil or moves[object] ~= nil
end

-- A payment may be topped up while its pile is sliding to another plate.
-- Apply the latest interaction state when that motion releases the stack.
function Motion.interactive(object, enabled)
    local move = moves[key(object)] or moves[object]
    if move then move.interactive = enabled else object.interactable = enabled end
end

function Motion.cancel(object)
    local id = key(object)
    moves[id], moves[object] = nil, nil
    parking[id], parking[object] = nil, nil
end

local function hold(object, move)
    moves[key(object)] = move
    object.interactable = false
    object.setLock(true)
end

-- Loose pieces arrive locked while TTS downloads their models.
function Motion.stage(object, position, locked)
    -- The object can be serialized before TTS has assigned a GUID. Keep its
    -- landing point on the new object until the callback can start a flight.
    local point = xyz(position)
    local memo = object.memo or ""
    if memo ~= "" or locked then point[4] = memo end
    if locked then point[5] = true end
    object.memo = "dz:landing:" .. JSON.encode(point)
    point[4], point[5] = nil, nil
    hold(object, {position=point, locked=locked == true, interactive=true, staged=true, memo=memo})
end

local function settle(object, move)
    if move.position then object.setPosition(move.position) end
    if move.rotation then object.setRotation(move.rotation) end
    object.setLock(move.locked)
    object.interactable = move.interactive
end

-- Retarget a flight without forgetting who could move the piece before it left.
-- Only the newest destination can release the lock or run its callback.
local function begin(object, position, rotation)
    if object.isDestroyed() or (object.held_by_color and object.held_by_color ~= "") then return end
    local id = key(object)
    local prev = moves[id] or moves[object]
    local move = {locked=object.getLock(), interactive=object.interactable ~= false}
    if prev then
        if prev.staged then object.memo = prev.memo end
        move.locked, move.interactive = prev.locked, prev.interactive
        moves[object] = nil
    end
    move.position = xyz(position) or (prev and prev.position)
    move.rotation = xyz(rotation) or (prev and prev.rotation)
    hold(object, move)
    return move, id
end

function Motion.home(object, position, rotation, done, canRelease)
    local move, id = begin(object, position, rotation)
    if not move then return end
    if move.rotation then object.setRotationSmooth(move.rotation, false, true) end
    if move.position then object.setPositionSmooth(move.position, false, true) end
    local deadline = Time and Time.time and object.isSmoothMoving and Time.time + 4
    local function finish()
        if moves[id] ~= move then return end
        if object.isDestroyed() then moves[id] = nil return end
        -- A landing surface can still be downloading when the flight ends.
        -- The smooth movement deadline must never release a piece through it.
        if (deadline and Time.time < deadline and object.isSmoothMoving()) or
            (canRelease and not canRelease(object)) then
            return Wait.frames(finish, 2)
        end
        moves[id] = nil
        settle(object, move)
        if done then done() end
    end
    if deadline then Wait.frames(finish, 2) else finish() end
end

function Motion.save()
    local pending = {}
    for id, move in pairs(moves) do
        if not move.staged then
            local guid = type(id) == "string" and id or id.getGUID()
            if guid and guid ~= "" then pending[guid] = move end
        end
    end
    if next(pending) then return pending end
end

function Motion.resumeSpawn(object)
    local point = (object.memo or ""):match("^dz:landing:(.+)$")
    if not point then return end
    local saved = JSON.decode(point)
    local locked = saved[5] == true
    object.memo = saved[4] or ""
    saved[4], saved[5] = nil, nil
    settle(object, {position=saved, locked=locked, interactive=true})
end

-- On load, an object can be visible to getObjects before the GUID index
-- has caught up with it.
function Motion.find(id)
    local piece = getObjectFromGUID(id)
    if piece then return piece end
    for _, candidate in ipairs(getObjects()) do
        if candidate.getGUID() == id then return candidate end
    end
end

function Motion.restore(pending)
    for id, move in pairs(pending or {}) do
        local object = Motion.find(id)
        if object then settle(object, move) end
    end
end

local storage = "dz:stowed:"
function Motion.stowed(piece)
    return (piece.memo or ""):sub(1, #storage) == storage
end

-- A spawning piece may not have a GUID yet. Keep its destination and lock
-- on the object itself, as Motion.stage does for the other stations.
function Motion.stow(piece, locked, original)
    Motion.resumeSpawn(piece)
    Motion.cancel(piece)
    local p, saved = piece.getPosition()
    if not Motion.stowed(piece) then
        if locked == nil then locked = piece.getLock() end
        local x, y, z = p.x, p.y, p.z
        if original then x, y, z = table.unpack(original) end
        saved = {y < 0 and y + 5 or y, locked, piece.memo or "", x, z}
    end
    piece.setLock(true)
    piece.interactable = false
    piece.setInvisibleTo(hidden)
    if piece.type == "Deck" or piece.type == "Card" then
        -- Hotseat can show a hidden deck after a seat change. Shrink the
        -- stack inside the table, halfway between its slot and the centre.
        saved = saved or JSON.decode(piece.memo:sub(#storage+1))
        local x, z = tonumber(saved[4]) or p.x, tonumber(saved[5]) or p.z
        saved[4], saved[5] = x, z
        saved[6] = saved[6] or xyz(piece.getScale())
        piece.setScale({0.001, 0.001, 0.001})
        piece.setPosition({x/2, -0.75, z/2})
    elseif p.y >= 0 then
        piece.setPosition({p.x, p.y - 5, p.z})
    end
    if saved then piece.memo = storage .. JSON.encode(saved) end
end

-- Opening decks can move to a new station while still hidden. Restore
-- their lock first so a card that was already locked stays put.
function Motion.unstow(piece, interactive, beforeShow)
    if not Motion.stowed(piece) then return end
    local saved, p = JSON.decode(piece.memo:sub(#storage+1)), piece.getPosition()
    piece.memo = saved[3]
    piece.setPosition({saved[4] or p.x, saved[1], saved[5] or p.z})
    if saved[6] then piece.setScale(saved[6]) end
    piece.interactable = interactive
    piece.setLock(saved[2])
    if beforeShow then beforeShow(piece) end
    piece.setInvisibleTo({})
end

function Motion.park(object)
    Motion.cancel(object)
    object.setLock(true)
    object.interactable = false
    object.setInvisibleTo(hidden)
    object.highlightOff()
    local id, ticket = key(object), {}
    parking[id] = ticket
    local below = Motion.below
    object.setPosition(below)
    -- A native Q/E turn can finish after the script has parked the crest.
    -- TTS then lifts it to the tabletop even when the object is locked.
    local function check()
        if parking[id] ~= ticket or object.isDestroyed() then return end
        if object.getPosition().y > -4 then object.setPosition(below) end
    end
    Wait.frames(check, 2)
    Wait.time(function()
        check()
        if parking[id] == ticket then parking[id] = nil end
    end, 0.6)
end

function Motion.unpark(object, position, rotation)
    Motion.cancel(object)
    object.setPosition(position)
    object.setRotation(rotation)
    object.setInvisibleTo({})
end

-- The caller chooses the path around the table. Cubic Bézier easing
-- brings the pointer to rest at both ends without a mid-turn speed spike.
function Motion.sweep(start, delta, t)
    return (start + delta*t*t*(3 - 2*t)) % 360
end

-- Drive every moving piece from the same clock, including after a slow frame.
-- A cancelled piece never calls finish on the object that replaced it.
function Motion.run(delay, duration, update, finish)
    local start = Time and Time.time and Time.time + delay
    local function tick()
        local t = start and math.min(1, (Time.time-start) / duration) or 1
        if t >= 0 then
            local ease = t < 0.5 and 4*t*t*t or 1 - 4*(1-t)^3
            if update(ease, t) == false then return end
        end
        if t < 1 then
            Wait.frames(tick, 1)
        elseif finish then
            finish()
        end
    end
    if delay > 0 and start then Wait.time(tick, delay) else tick() end
end

-- Some custom models report loading even after TTS gives up on a download.
-- Let the rest of the table finish setting up if a model never arrives.
function Motion.loaded(objects, ready)
    local function loaded()
        for _, piece in ipairs(objects) do
            if not piece.isDestroyed() and (piece.spawning or piece.loading_custom) then return false end
        end
        return true
    end
    if loaded() then return ready() end
    Wait.condition(ready, loaded, 60, ready)
end

-- Slide a group of locked props into view. Keep each piece hidden until its
-- own first frame and advance setup only after the last piece has settled.
function Motion.reveal(group, duration, done, start)
    local pieces, remaining = {}, #group
    for i, item in ipairs(group) do pieces[i] = item.piece end
    local function landed()
        remaining = remaining - 1
        if remaining == 0 then done() end
    end
    local function slide(item)
        local piece, hidden = item.piece, true
        local x, y, z = table.unpack(item.target)
        Motion.run(item.delay, duration, function(t)
            if piece.isDestroyed() or not piece.getLock() then return end
            piece.setPosition({x + (item.dx or 0)*(1-t), y + (item.dy or 0)*(1-t), z})
            if hidden then piece.setInvisibleTo({}) hidden = false end
        end, landed)
    end
    Motion.loaded(pieces, function()
        if start then start() end
        if remaining == 0 then return done() end
        for _, item in ipairs(group) do slide(item) end
    end)
end

-- A timed flight shares the same landing record as a native smooth move.
-- Saving midway stores the destination, never the temporary height or lock.
function Motion.arc(object, position, delay, duration, lift, done)
    local move, id = begin(object, position)
    if not move then return end
    local p, q = xyz(object.getPosition()), move.position
    Motion.run(delay, duration, function(t)
        if moves[id] ~= move then return false end
        if object.isDestroyed() then moves[id] = nil return false end
        object.setPosition({p[1] + (q[1]-p[1])*t, p[2] + (q[2]-p[2])*t + lift*math.sin(math.pi*t),
            p[3] + (q[3]-p[3])*t})
    end, function()
        moves[id] = nil
        settle(object, move)
        if done then done() end
    end)
end

return Motion
