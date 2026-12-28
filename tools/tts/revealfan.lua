local RevealFan = {}
local prefix = "dz:fan:"
local pending = {}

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
    if item.size then
        local original = piece.getScale()
        item.scale, item.memo = {original.x,original.y,original.z}, piece.memo
        piece.setScale({item.size, 1, item.size})
    end
    hover(piece, true)
end

function RevealFan.loading(spot)
    for id, item in pairs(spot.fan or {}) do
        local piece = pending[item] or getObjectFromGUID(id)
        if piece and not piece.isDestroyed() and (piece.spawning or piece.loading_custom) then return true end
    end
    return false
end

function RevealFan.pose(spot, angle, lift)
    for id, item in pairs(spot.fan or {}) do
        local piece = pending[item] or getObjectFromGUID(id)
        if piece and not piece.isDestroyed() then
            local pos, rot = pose(spot, item, angle, lift)
            piece.setPosition(pos)
            piece.setRotation(rot)
        end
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

function RevealFan.restore(piece)
    local memo = piece.memo or ""
    if not saved(piece) then return end
    hover(piece, false)
    -- TTS can replace a collider when a custom piece finishes loading.
    local function loaded()
        if piece.isDestroyed() or piece.memo ~= memo then return end
        if piece.spawning or piece.loading_custom then return Wait.frames(loaded, 2) end
        trigger(piece, true)
    end
    Wait.frames(loaded, 2)
end

function RevealFan.finish(spot)
    RevealFan.pose(spot, 180, 0)
    for id, item in pairs(spot.fan or {}) do
        local piece = pending[item] or getObjectFromGUID(id)
        pending[item] = nil
        if piece and not piece.isDestroyed() then
            if item.size then
                piece.memo = prefix .. JSON.encode({scale=item.scale, memo=item.memo, target=item.target})
                RevealFan.restore(piece)
            else
                release(piece)
            end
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

function RevealFan.clear()
    local objects = getObjects()
    for _, piece in ipairs(objects) do
        local item = saved(piece)
        if item and (not piece.held_by_color or piece.held_by_color == "") and not blocked(item.target, objects) then
            local target = item.target
            piece.setPosition({target.x, 2, target.z})
            piece.setRotation({0, (target.yaw + 180) % 360, 0})
            RevealFan.pick(piece)
        end
    end
end

return RevealFan
