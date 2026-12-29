local Plan = {}
local play, rows = {}, {}
local nextTarget = 0

-- Preserve print order for the leader slots, even while portraits are away.
function Plan.prepare(pieces)
    local leaders = {}
    for _, piece in ipairs(pieces) do
        local seat = tonumber((piece.GMNotes or ""):match("^dz:leader:(%d+)$"))
        local owner = seat and seats[seat]
        if owner and piece.CustomImage then
            local list = leaders[owner] or {}
            list[#list+1] = piece.CustomImage.ImageURL
            leaders[owner] = list
        end
    end
    return {leaders = leaders}
end

-- Load every troop face for this seat together, regardless of the dial.
-- TTS can resolve an image from another object's list, so qualify each name.
local function catalogue(owner)
    local assets, faces = {}, {}
    local prefix = api .. "images/"
    for _, piece in ipairs(getObjects()) do
        local color, index = Forces.identify(piece)
        if owner == color and index and index > 0 and not faces[index] then
            local face = piece.getData().CustomImage
            local url = face and face.ImageURL
            if url and url:sub(1, #prefix) == prefix then
                local name = "plan" .. owner .. index
                local path = url:match("^[^?]+")
                if path and path:find("/faction%-troops/") then url = Pieces.rounded(url) end
                assets[#assets+1] = {name = name, url = url}
                faces[index] = name
            end
        end
    end
    return assets, faces
end

local function ownerOf(object)
    return (object.getGMNotes() or ""):match("^dz:wheel:(%a+):%w+$")
end

local function rowFor(owner)
    if not rows[owner] then rows[owner] = {owner = owner, ink = ""} end
    return rows[owner]
end

function Plan.troop(owner, index, x, y)
    if not play.previews then return "" end
    local row = rowFor(owner)
    if not row.faces then row.assets, row.faces = catalogue(owner) end
    local face = row.faces[index]
    if not face then return "" end
    return string.format(
        '<Image visibility="%s" image="%s" position="%d %d -17" width="46" height="46" raycastTarget="false"/>',
        owner, face, x, y)
end

function Plan.covers(zone, spot, inset)
    local p, size = zone.getPosition(), zone.getScale()
    local angle = math.rad(zone.getRotation().y)
    local dx, dz = spot.x - p.x, spot.z - p.z
    return math.abs(dx * math.cos(angle) - dz * math.sin(angle)) + inset < size.x/2
        and math.abs(dx * math.sin(angle) + dz * math.cos(angle)) + inset < size.z/2
end

function Plan.zoneOf(object)
    if not object or object.isDestroyed() or (object.held_by_color and object.held_by_color ~= "") then return end
    local shield
    for _, zone in ipairs(object.getZones()) do
        if zone.getGMNotes() == "dz:private" then
            if shield or zone.isDestroyed() then return end
            shield = zone
        end
    end
    return shield
end

local function claim(row)
    local battle = play.battle
    if not battle or battle.stage ~= "preparing" or row.public or row.paused
        or not row.actor or row.actor ~= Seating.occupant(row.owner) then return end
    local dial = play.wheels and play.wheels[row.owner]
    if dial and (dial.revealed or dial.seal or dial.opening or dial.pledge) then return end
    local zone = Plan.zoneOf(row.wheel)
    if not zone or row.wheel.is_face_down or not Plan.covers(zone, row.wheel.getPosition(), 0) then return end
    local data = zone.getData()
    if data.Name ~= "FogOfWarTrigger" or data.FogColor ~= row.owner or data.FogReverseHiding then return end
    for _, side in pairs(battle.sides) do
        if seats[side.seat] == row.owner and not side.ready then return side end
    end
end

local function render(row)
    row.lockId, row.side = nil, nil
    if row.author and not row.public and row.author ~= Seating.occupant(row.owner) then
        row.paused = true
    end
    if row.public or row.paused then row.actor = nil end
    if row.paused and not row.public then return row.wheel.UI.setXml("") end
    local xml = row.ink
    local side = claim(row)
    if side then
        nextTarget = nextTarget + 1
        row.lockId, row.side = "lock" .. nextTarget, side
        xml = xml .. string.format(
            '<Text id="%s" visibility="%s" position="0 -172 -19" width="138" height="46" fontSize="27" fontStyle="Bold" color="#35291B" raycastTarget="true" onClick="Global/lockBattlePlan">Ready</Text>',
            row.lockId, row.owner)
    end
    if row.assets then
        row.wheel.UI.setXml(xml, row.assets)
        row.assets = nil
    else
        row.wheel.UI.setXml(xml)
    end
end

function Plan.refreshClaims()
    for _, row in pairs(rows) do
        if row.wheel and not row.wheel.isDestroyed() and row.side ~= claim(row) then render(row) end
    end
end

local function stop(row)
    row.actor = nil
    if row.side and not row.wheel.isDestroyed() then render(row) end
end

-- The same player can leave a side and claim it again before a click arrives.
function Plan.lockTarget(owner, id)
    local row = rows[owner]
    if row and id and row.lockId == id and row.side and Plan.press(row.wheel, owner) then return row.wheel end
end

function Plan.start(game)
    play, rows = game, {}
    -- A saved seat may have a different player after loading. A passive
    -- repaint during a countdown reset must keep that seat's plan hidden.
    for owner, dial in pairs(game.wheels or {}) do
        if not dial.revealed then rowFor(owner).paused = true end
    end
    for _, object in ipairs(getObjects()) do
        local tag = object.getGMNotes() or ""
        if tag:match("^dz:wheel:") or tag:match("^dz:dial:") then object.UI.setXml("") end
    end
end

function Plan.paint(wheel, owner, dial, ink)
    local row = rowFor(owner)
    row.wheel, row.ink = wheel, ink
    row.public = not not (dial and (dial.revealed or dial.seal or dial.opening))
    render(row)
end

function Plan.hide(object)
    if object.getGMNotes() == "dz:private" then return Plan.hideAll() end
    local row = rows[ownerOf(object)]
    if row then stop(row) end
end

function Plan.hideAll()
    for _, row in pairs(rows) do stop(row) end
end

-- Keep the dial blank across a seat change until its new owner acts.
function Plan.seatChange(color)
    for owner, row in pairs(rows) do
        local occupant = Seating.occupant(owner)
        if color == owner or row.author ~= occupant or (row.actor and row.actor ~= occupant) then
            local dial = play.wheels and play.wheels[owner]
            if dial and not dial.revealed then
                row.paused = true
                if not row.public and row.wheel and not row.wheel.isDestroyed() then row.wheel.UI.setXml("") end
            end
            stop(row)
        end
    end
end

-- An owner's gesture resumes the dial. A zone event can only refresh Ready.
function Plan.change(wheel, color)
    local owner = ownerOf(wheel)
    if not owner or play.queue then return end
    local row = rowFor(owner)
    if color then
        if color ~= owner or row.public then return stop(row) end
        local actor = Seating.occupant(owner)
        if not actor then return stop(row) end
        local changed = row.actor ~= actor or row.wheel ~= wheel
        row.actor, row.author, row.wheel = actor, actor, wheel
        if row.paused then
            row.paused = nil
            return render(row)
        end
        if changed then return render(row) end
    end
    if row.wheel == wheel and row.side ~= claim(row) then render(row) end
end

-- A click on the physical wheel has the same effect as Ready. A click on
-- a card, leader or dial still belongs to that piece. After a reload, let
-- the new occupant see the hidden values before accepting a commitment.
function Plan.press(wheel, color)
    if not color or not play.battle or play.battle.stage ~= "preparing"
        or wheel.isDestroyed() or ownerOf(wheel) ~= color or Motion.busy(wheel) then return end
    local row = rowFor(color)
    if row.wheel and row.wheel ~= wheel then return end
    if row.paused then
        Plan.change(wheel, color)
        return
    end
    if not row.actor then Plan.change(wheel, color) end
    return row.side and row.side == claim(row)
end

return Plan
