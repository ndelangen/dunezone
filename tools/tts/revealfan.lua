local RevealFan = {}
local prefix = "dz:fan:"
local pending, waiting = {}, {}

local function trigger(piece, enabled)
    if not piece.getComponentsInChildren then return end
    for _, collider in ipairs(piece.getComponentsInChildren("Collider")) do
        collider.set("isTrigger", enabled)
    end
end

-- BattleWheel fans 60 x 80 px cards around their bottom centres, 67 px
-- above the dial centre. Its leader well stays fixed on the lower right.
local function slot(spot, kind, i, count)
    local scale = math.min(1, spot.sx / .907)
    local item = {}
    if kind == "leader" then
        item.x = (.79968 + .36 * (i-1 - (count-1)/3)) * scale
        item.y, item.z, item.angle = .21 + (count-i)*.112, -.576*scale, 0
    else
        local k = i - (count+1)/2
        local a = math.rad(14*k)
        item.x = (.768*k + .96*math.sin(a))*scale
        item.y = -.16 - (count-i)*.034
        item.z = (1.608 + .96*math.cos(a))*scale
        item.angle = a
        item.target = spot.cards[i]
        -- Native CardCustom height at scale .9 is 2.75623 inches.
        item.size = scale * .9 * 1.92 / 2.75623
    end
    return item
end

-- Rotate the entire layout around the dial's world Z axis. Unity takes
-- ZXY Euler angles, so an angled card needs pitch as well as roll.
local function pose(spot, item, angle, lift)
    local roll = math.rad(angle-180)
    local c, s = math.cos(roll), math.sin(roll)
    local a = item.angle
    local pos = {spot.x + c*item.x - s*item.y, spot.y + lift + s*item.x + c*item.y, spot.z + item.z}
    local rot = {math.deg(math.asin(s*math.sin(a))),
        180 + math.deg(math.atan(c*math.tan(a))), math.deg(math.atan2(-s*math.cos(a), c))}
    return pos, rot
end

local function hover(piece, moving)
    piece.use_gravity = false
    piece.interactable = not moving
    piece.setLock(moving)
    trigger(piece, true)
end

local function importing(piece)
    return piece.spawning or piece.loading_custom
end

local function place(piece, pos, rot)
    if importing(piece) then
        hover(piece, true)
        piece.setPosition({pos[1], -7, pos[3]})
        return false
    end
    -- Importing a custom model can replace its original collider.
    -- Make the replacement harmless before it crosses the table.
    trigger(piece, true)
    piece.setRotation(rot)
    piece.setPosition(pos)
    return true
end

local function find(id, item)
    local piece = pending[item] or getObjectFromGUID(id)
    if piece and not piece.isDestroyed() and (not item.marker or piece.memo == item.marker) then
        return piece
    end
end

function RevealFan.take(case, guid, spot, kind, i, count)
    local item = slot(spot, kind, i, count)
    -- Load the artwork under the table while the faction crests turn.
    local pos, rot = {spot.x, -7, spot.z}, {0, 180, 90}
    -- Older bags can assign a new GUID on extraction. Keep the live
    -- reference outside the saved layout until TTS registers the piece.
    local id = guid
    local function spawned(piece)
        pending[item] = nil
        if not spot.fan or spot.fan[id] ~= item or piece.isDestroyed() then return end
        spot.fan[id] = nil
        spot.fan[piece.getGUID()] = item
        hover(piece, true)
    end
    local piece = case.takeObject({guid=guid, smooth=false, position=pos, rotation=rot, callback_function=spawned})
    if not piece then return end
    if piece.getGUID() and piece.getGUID() ~= "" then id = piece.getGUID() end
    spot.fan = spot.fan or {}
    spot.fan[id] = item
    pending[item] = piece
    -- A save can outlive the bag callback that replaces a provisional GUID.
    item.memo = piece.memo
    item.marker = "dz:fan-draw:" .. case.getGUID() .. ":" .. guid
    piece.memo = item.marker
    if item.size then
        local original = piece.getScale()
        item.scale = {original.x,original.y,original.z}
        piece.setScale({item.size, 1, item.size})
    end
    hover(piece, true)
end

function RevealFan.loading(spot)
    for id, item in pairs(spot.fan or {}) do
        local piece = find(id, item)
        if piece and importing(piece) then return true end
    end
    return false
end

function RevealFan.pose(spot, angle, lift)
    for id, item in pairs(spot.fan or {}) do
        local piece = find(id, item)
        if piece then place(piece, pose(spot, item, angle, lift)) end
    end
end

local function release(piece)
    piece.use_gravity, piece.interactable = true, true
    trigger(piece, false)
    piece.setLock(false)
end

local function saved(piece)
    local raw = (piece.memo or ""):match("^dz:fan:(.+)$")
    if not raw then return end
    local ok, item = pcall(JSON.decode, raw)
    if ok and type(item) == "table" and item.scale and item.target then return item end
end

local function deferred(piece)
    local raw = (piece.memo or ""):match("^dz:fan%-load:(.+)$")
    if not raw then return end
    local ok, item = pcall(JSON.decode, raw)
    if ok and type(item) == "table" and item.pos and item.rot then return item end
end

local function display(piece)
    local memo = piece.memo
    hover(piece, false)
    Wait.frames(function()
        if piece.isDestroyed() or piece.memo ~= memo then return end
        if importing(piece) then return RevealFan.restore(piece) end
        trigger(piece, true)
    end, 2)
end

-- A slow import can outlast the wheel animation, even across a second
-- save. Record its landing pose on the piece before retiring the turn.
local putAway
local function settle(piece, item)
    if item.clear and not importing(piece) and putAway(piece, item, getObjects()) then return end
    if not place(piece, item.pos, item.rot) then
        local ticket = "dz:fan-load:" .. JSON.encode(item)
        piece.memo = ticket
        waiting[piece] = ticket
        local function loaded()
            if waiting[piece] ~= ticket then return end
            if piece.isDestroyed() or piece.memo ~= ticket then waiting[piece] = nil return end
            if importing(piece) then return Wait.frames(loaded, 2) end
            waiting[piece] = nil
            settle(piece, item)
        end
        Wait.frames(loaded, 2)
        return
    end
    if item.scale then
        piece.memo = prefix .. JSON.encode({scale=item.scale, memo=item.memo, target=item.target})
        display(piece)
    else
        piece.memo = item.memo or ""
        release(piece)
    end
end

function RevealFan.restore(piece)
    if waiting[piece] then return end
    local delayed = deferred(piece)
    if delayed then return settle(piece, delayed) end
    local item = saved(piece)
    if not item then return end
    if not importing(piece) then return display(piece) end
    local p, r = piece.getPosition(), piece.getRotation()
    item.pos, item.rot = {p.x,p.y,p.z}, {r.x or 0,r.y,r.z}
    settle(piece, item)
end

function RevealFan.finish(spot)
    for id, item in pairs(spot.fan or {}) do
        local piece = find(id, item)
        pending[item] = nil
        if not piece and item.marker then
            for _, candidate in ipairs(getObjects()) do
                if candidate.memo == item.marker then piece = candidate break end
            end
        end
        if piece then
            local pos, rot = pose(spot, item, 180, 0)
            settle(piece, {pos=pos, rot=rot, scale=item.scale, memo=item.memo, target=item.target})
        end
    end
    spot.fan = nil
end

function RevealFan.pick(piece)
    local item = saved(piece)
    if not item then return end
    piece.memo = item.memo or ""
    piece.setScale(item.scale)
    release(piece)
end

-- A reserved full-size slot can fill up while the players resolve the
-- battle. Leave the card in the fan if dropping it would move a piece.
local scenery = {map=true, terrain=true, letters=true, storm=true, decal=true, inlay=true,
    table=true, hand=true, private=true, bribes=true, beacon=true, battle=true}

local function blocked(slot, objects)
    local angle = math.rad(slot.yaw)
    local c, s = math.abs(math.cos(angle)), math.abs(math.sin(angle))
    local w, d = c*1.06+s*1.625, s*1.06+c*1.625
    for _, piece in ipairs(objects) do
        local role = piece.getGMNotes():match("^dz:([^:]+)")
        if piece.type ~= "3DText" and not scenery[role] and (piece.memo or ""):sub(1,#prefix) ~= prefix then
            local box = piece.getBounds and piece.getBounds() or piece.type and piece.getBoundsNormalized()
            if box then
                local p = box.center or piece.getPosition()
                local function overlaps(pos)
                    return pos and pos.y > 0 and math.abs(pos.x-slot.x) < w + box.size.x/2
                        and math.abs(pos.z-slot.z) < d + box.size.z/2
                end
                if overlaps(p) or (piece.getPositionSmooth and overlaps(piece.getPositionSmooth())) then return true end
            end
        end
    end
    return false
end

putAway = function(piece, item, objects)
    local target = item.target
    if blocked(target, objects) then return false end
    piece.memo = item.memo or ""
    piece.setScale(item.scale)
    place(piece, {target.x, 2, target.z}, {0, (target.yaw + 180) % 360, 0})
    release(piece)
    return true
end

function RevealFan.clear()
    local objects = getObjects()
    for _, piece in ipairs(objects) do
        if not piece.held_by_color or piece.held_by_color == "" then
            local item = saved(piece)
            if item and importing(piece) then RevealFan.restore(piece) end
            if item and not importing(piece) then
                putAway(piece, item, objects)
            else
                local delayed = deferred(piece)
                if delayed and delayed.target and not delayed.clear then
                    delayed.clear = true
                    settle(piece, delayed)
                end
            end
        end
    end
end

return RevealFan
