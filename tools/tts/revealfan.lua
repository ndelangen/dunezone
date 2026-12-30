local RevealFan = {}
local prefix = "dz:fan:"
local waiting = {}

-- A card keeps its faction colour after it leaves the fan. Store this
-- separately so picking up the card can restore its original memo.
local outlines = {}

local function private(zone)
    return zone.type == "Hand" or zone.type == "HandTrigger" or zone.getGMNotes() == "dz:private"
end

function RevealFan.forget(piece, zone)
    local id = piece.getGUID()
    local mark = outlines[id]
    if not mark or (zone and not private(zone)) then return end
    outlines[id] = nil
    if piece.isDestroyed() then return end
    if mark.loose and not mark.left and piece.unregisterCollisions then piece.unregisterCollisions() end
    piece.highlightOff()
end

-- Save the remaining seconds. Bounces never restart the countdown, and
-- an old timer cannot clear another battle's highlight on the same card.
local function expire(piece, id, mark)
    Wait.time(function()
        if outlines[id] ~= mark then return end
        if piece.isDestroyed() then outlines[id] = nil return end
        mark.left = mark.left - 1
        if mark.left <= 0 then return RevealFan.forget(piece) end
        expire(piece, id, mark)
    end, 1)
end

function RevealFan.touch(piece)
    local id = piece.getGUID()
    local mark = outlines[id]
    if not mark or not mark.loose or mark.left then return end
    if piece.unregisterCollisions then piece.unregisterCollisions() end
    mark.left = 4
    expire(piece, id, mark)
end

local function outline(piece, loose)
    local mark = outlines[piece.getGUID()]
    if not mark then return end
    mark.loose = loose
    piece.highlightOn(Pieces.tint(mark.color))
    if loose and not mark.left and piece.registerCollisions then piece.registerCollisions(false) end
end

function RevealFan.start(play)
    outlines = play.cardOutlines or {}
    play.cardOutlines = outlines
    for id, mark in pairs(outlines) do
        local piece = Motion.find(id)
        if not piece or piece.type ~= "Card" then
            outlines[id] = nil
        else
            for _, zone in ipairs(piece.getZones()) do RevealFan.forget(piece, zone) end
            -- Floating cards resume through display after their flip or import.
            if outlines[id] and mark.loose then
                outline(piece, true)
                if mark.left then expire(piece, id, mark) end
            end
        end
    end
end

function RevealFan.mark(play, owner, piece, spot)
    local tag = piece.getGMNotes()
    if tag ~= "dz:treachery" and tag:match("^dz:supply:([^|]+)") ~= "treachery" then return end
    for _, row in ipairs(play.order or {}) do
        if seats[row.seat] == owner and row.color then
            RevealFan.forget(piece)
            local id = piece.getGUID()
            outlines[id] = {color=row.color}
            if not (spot.fan and spot.fan[id]) then outline(piece, true) end
            return
        end
    end
end

local function trigger(piece, enabled)
    if not piece.getComponentsInChildren then return end
    for _, collider in ipairs(piece.getComponentsInChildren("Collider")) do
        collider.set("isTrigger", enabled)
    end
end

-- A native collision can have imparted momentum before a saved fan loads.
function RevealFan.suspend(piece)
    trigger(piece, true)
    if piece.setVelocity then piece.setVelocity({0,0,0}) end
    if piece.setAngularVelocity then piece.setAngularVelocity({0,0,0}) end
end

function RevealFan.solid(piece)
    trigger(piece, false)
end

-- Private and public slots share the same local coordinates. The size is
-- the native X/Z scale for either a card or a round leader tile.
function RevealFan.slot(spot, kind, i, count)
    local scale = math.min(1, spot.sx / .907)
    local item = {}
    local k = i - (count+1)/2
    if kind == "leader" then
        -- Spread the portraits across the lower right well. Each portrait
        -- keeps an exposed edge, including in longer homebrew plans.
        local step = math.min(.58, 1 / math.max(1, count-1))
        item.x = (.79968 + step*k) * scale
        item.y, item.z, item.angle = .21 + (count-i)*.112, -.576*scale, 0
        item.size = (count == 1 and .72 or count == 2 and .60 or .49) * scale
    else
        -- Keep the outer corners inside the wheel's turning radius.
        -- Short fans retain the web wheel's fourteen-degree spacing.
        k = k * math.min(1, 2.18 / math.max(1, count-1))
        local a = math.rad(14*k)
        item.x = (.768*k + .96*math.sin(a))*scale
        item.y = -.16 - (count-i)*.034
        item.z = (1.608 + .96*math.cos(a))*scale
        item.angle = a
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
    local piece = Motion.find(id)
    if piece and not piece.isDestroyed() and (not item.marker or piece.memo == item.marker) then
        return piece
    end
end

-- The original piece leaves its private slot at zero. Stage it beneath
-- the public crest so the first visible motion is the shared flip.
function RevealFan.take(piece, spot, kind, i, count)
    local id = piece.getGUID()
    local item = RevealFan.slot(spot, kind, i, count)
    spot.fan = spot.fan or {}
    spot.fan[id] = item
    item.memo = piece.memo
    item.marker = "dz:fan-draw:" .. id
    piece.memo = item.marker
    hover(piece, true)
    piece.setPosition({spot.x, -7, spot.z})
    piece.setRotation({0, 180, 90})
    if kind == "leader" then
        -- On resolution the display disappears. Release a stack over its
        -- reserved centre instead of expanding overlapping portraits in place.
        item.target = {x=spot.x, z=spot.z, y=2 + (count-i)*.15, yaw=0, leader=true}
    else
        item.target = spot.cards[i]
    end
    local original = piece.getScale()
    item.scale = {original.x,original.y,original.z}
    piece.setScale({item.size, 1, item.size})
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
    outline(piece, true)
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
    RevealFan.suspend(piece)
    outline(piece, false)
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
        piece.memo = prefix .. JSON.encode({scale=item.scale, memo=item.memo, target=item.target, pos=item.pos, rot=item.rot})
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
    if item.pos and item.rot then return settle(piece, item) end
    if not importing(piece) then return display(piece) end
    local p, r = piece.getPosition(), piece.getRotation()
    item.pos, item.rot = {p.x,p.y,p.z}, {r.x or 0,r.y,r.z}
    settle(piece, item)
end

function RevealFan.finish(spot)
    for id, item in pairs(spot.fan or {}) do
        local piece = find(id, item)
        -- Earlier saves could store a provisional GUID during extraction.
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
    if not target.leader and blocked(target, objects) then return false end
    piece.memo = item.memo or ""
    piece.setScale(item.scale)
    place(piece, {target.x, target.y or 2, target.z}, {0, (target.yaw + 180) % 360, 0})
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
