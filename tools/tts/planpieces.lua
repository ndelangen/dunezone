-- Each seat keeps the GUIDs of the loose pieces on its wheel, in drop order.
-- Picking one up restores its normal size and closes the gap in the fan.
local PlanPieces = {}
local hider = "dz:battle-plan"

local function held(piece)
    return piece.held_by_color and piece.held_by_color ~= ""
end

function PlanPieces.list(play, owner)
    return play.plans and play.plans[owner] or {}
end

function PlanPieces.owner(play, piece)
    local guid = piece.getGUID()
    for owner, items in pairs(play.plans or {}) do
        for i, item in ipairs(items) do
            if item.guid == guid then return owner, i end
        end
    end
end

local function adjust(piece, item, owner, locked)
    -- TTS skips non-interactable pieces in hidden zones. Keep the extra
    -- visibility rule active through the countdown, including on reload.
    Tabletop.shieldPiece(piece, hider, owner)
    piece.use_gravity = false
    piece.setLock(locked)
    piece.interactable = not locked
    if item.size then piece.setScale({item.size, 1, item.size}) end
    RevealFan.suspend(piece)
end

local function release(piece, item)
    if item.scale then piece.setScale(item.scale) end
    piece.setLock(false)
    piece.interactable = true
    piece.use_gravity = item.gravity ~= false
    RevealFan.solid(piece)
    piece.attachInvisibleHider(hider, false)
end

local function location(wheel, kind, i, count)
    local p, scale = wheel.getPosition(), wheel.getScale()
    local yaw = wheel.getRotation().y
    local c, s = math.cos(math.rad(yaw)), math.sin(math.rad(yaw))
    local slot
    if kind == "spice" then
        slot = {x=1.18*scale.x, z=1.08*scale.z, y=(.28+i*.16)*scale.y, angle=0}
    else
        slot = RevealFan.slot({sx=scale.x}, kind, i, count)
    end
    -- The public wheel floats above the board. Here leave just enough
    -- height to slide the lower edge of the cards under the rim.
    local y = kind == "card" and (.56 + (i-1)*.034) or p.y + slot.y
    return {
        x = p.x + c*slot.x + s*slot.z, y = y, z = p.z - s*slot.x + c*slot.z,
        yaw = (yaw + 180 + math.deg(slot.angle)) % 360, size = slot.size
    }
end

local function layout(play, owner, wheel, zone)
    local items = PlanPieces.list(play, owner)
    local counts, index, slots = {}, {}, {}
    for _, item in ipairs(items) do counts[item.kind] = (counts[item.kind] or 0) + 1 end
    for i, item in ipairs(items) do
        local kind = item.kind
        index[kind] = (index[kind] or 0) + 1
        local target = location(wheel, kind, index[kind], counts[kind])
        local piece = Motion.find(item.guid)
        if not piece or held(piece) or not Plan.covers(zone, target, kind == "card" and target.size * 1.86 or target.size or 0.4) then return false end
        slots[i] = {piece=piece, target=target}
    end
    for i, item in ipairs(items) do
        local piece, target = slots[i].piece, slots[i].target
        item.pos = {target.x, target.y, target.z}
        item.size, item.yaw = target.size, target.yaw
        adjust(piece, item, owner, false)
        piece.setRotation({0, target.yaw, 0})
        piece.setPosition(item.pos)
    end
    return true
end

function PlanPieces.add(play, owner, wheel, piece, kind)
    local zone = Plan.zoneOf(wheel)
    if not zone or zone.getData().FogColor ~= owner or zone.getData().FogReverseHiding then return end
    local guid = piece.getGUID()
    if not guid or guid == "" or piece.getLock() or PlanPieces.owner(play, piece) then return end
    play.plans = play.plans or {}
    local items = play.plans[owner] or {}
    play.plans[owner] = items
    local scale = piece.getScale()
    -- Keep like cards in the order they were dropped. Both the private
    -- fan and its reveal walk this same list, including after a reload.
    local at = #items + 1
    local priority
    if kind == "card" then
        local cards = 0
        for _, other in ipairs(items) do
            if other.kind == "card" then cards = cards + 1 end
        end
        if cards >= 4 then
            Tabletop.notify("Pick up one of the four cards before adding another.", owner)
            return
        end
        priority = Pieces.battlePriority(piece)
        for i, other in ipairs(items) do
            if other.kind == "card" and (other.priority or 3) > priority then
                at = i
                break
            end
        end
    end
    table.insert(items, at, {
        guid=guid, kind=kind, priority=priority, wheel=wheel.getGUID(), zone=zone.getGUID(),
        scale={scale.x,scale.y,scale.z}, gravity=piece.use_gravity ~= false
    })
    if layout(play, owner, wheel, zone) then return true end
    table.remove(items, at)
end

function PlanPieces.canPick(play, owner, color)
    local dial = play.wheels and play.wheels[owner]
    return owner == color and not (dial and (dial.pledge or dial.opening or dial.seal))
end

-- TTS can resolve a collision before onLoad, leaving the fan with a
-- small velocity. Restore the pose as well as disabling further contacts.
local function restoreSlot(piece, item)
    if not item.pos then return end
    RevealFan.suspend(piece)
    if item.yaw then piece.setRotation({0,item.yaw,0}) end
    piece.setPosition(item.pos)
end

local function closeGap(play, owner, item)
    if #play.plans[owner] == 0 then play.plans[owner] = nil return end
    if not PlanPieces.canPick(play, owner, owner) then return end
    local wheel = item.wheel and Motion.find(item.wheel)
    local zone = Plan.zoneOf(wheel)
    if zone and zone.getGUID() == item.zone and zone.getData().FogColor == owner and not zone.getData().FogReverseHiding then
        layout(play, owner, wheel, zone)
    end
end

function PlanPieces.pick(play, piece, color, destroyed)
    local owner, index = PlanPieces.owner(play, piece)
    if not owner then return end
    if not destroyed and not PlanPieces.canPick(play, owner, color) then
        local item = play.plans[owner][index]
        if piece.drop then piece.drop() end
        restoreSlot(piece, item)
        return true
    end
    local items = play.plans[owner]
    local item = table.remove(items, index)
    if not destroyed then release(piece, item) end
    closeGap(play, owner, item)
end

-- A native Draw can go straight to the hand without a pickup event.
-- Leave sealed plans alone. Their inventory is checked before reveal.
function PlanPieces.enterHand(play, piece, zone)
    if not play.plans or piece.type ~= "Card" or (zone.type ~= "Hand" and zone.type ~= "HandTrigger") then return end
    local owner = (PlanPieces.owner(play, piece))
    if owner and zone.getData().FogColor == owner and PlanPieces.canPick(play, owner, owner) then
        PlanPieces.pick(play, piece, owner)
    end
end

local function inHand(piece, owner)
    for _, zone in ipairs(piece.getZones()) do
        if (zone.type == "Hand" or zone.type == "HandTrigger") and zone.getData().FogColor == owner then
            return true
        end
    end
end

-- A lost piece, foreign pickup or displaced card invalidates consent. Check
-- both sets before publishing either one, without relying on zone callbacks.
function PlanPieces.signature(play, owner, sealed, resolved)
    local ids = {}
    for _, item in ipairs(PlanPieces.list(play,owner)) do
        local piece = Motion.find(item.guid)
        if not piece or piece.isDestroyed() or held(piece) then return end
        if sealed and (not piece.getLock() or piece.interactable) then return end
        if not sealed and (piece.getLock() or piece.interactable == false) then return end
        if item.pos then
            local p, q = piece.getPosition(), item.pos
            if (p.x-q[1])^2 + (p.y-q[2])^2 + (p.z-q[3])^2 > .12^2 then return end
            local zone = Plan.zoneOf(piece)
            if not zone and sealed and #piece.getZones() == 0 then
                zone = getObjectFromGUID(item.zone)
                for _, other in ipairs(getObjects()) do
                    if other.getGUID() ~= item.zone and (other.getGMNotes() == "dz:private"
                        or other.type == "FogOfWarTrigger" or other.type == "FogOfWar")
                        and math.abs(p.y - other.getPosition().y) <= other.getScale().y/2
                        and Plan.covers(other, p, 0) then return end
                end
            end
            if not zone or zone.getGUID() ~= item.zone then return end
            if zone.getData().FogColor ~= owner or zone.getData().FogReverseHiding
                or not Plan.covers(zone, p, 0) then return end
        end
        ids[#ids+1] = item.guid
        if resolved then resolved[#resolved+1] = piece end
    end
    return table.concat(ids, "/")
end

function PlanPieces.lock(play, owner, locked)
    for _, item in ipairs(PlanPieces.list(play, owner)) do
        local piece = Motion.find(item.guid)
        if piece and (not locked or not held(piece)) then adjust(piece, item, owner, locked) end
    end
end

function PlanPieces.start(play)
    for owner, items in pairs(play.plans or {}) do
        local dial = play.wheels and play.wheels[owner]
        local locked = dial and (dial.pledge or dial.seal or dial.opening)
        local missing
        for i = #items, 1, -1 do
            local item = items[i]
            local piece = Motion.find(item.guid)
            if not piece then
                missing = table.remove(items, i)
            elseif not locked and item.kind == "card" and inHand(piece, owner) then
                missing = table.remove(items, i)
                release(piece, item)
            else
                adjust(piece, item, owner, not not locked)
                restoreSlot(piece, item)
            end
        end
        if missing then closeGap(play, owner, missing) end
    end
end

-- Use the objects checked on both sides of the reveal. TTS may still be
-- rebuilding its GUID index when a saved countdown ends.
function PlanPieces.publish(play, owner, resolved)
    local items = PlanPieces.list(play, owner)
    for i, item in ipairs(items) do release(resolved[i], item) end
    if play.plans then play.plans[owner] = nil end
    return items
end

return PlanPieces
