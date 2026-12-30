local Snaps = {}
local active
local crest = "dz:snap:crest"
local previous = setmetatable({}, {__mode="k"})

local function owned(tag)
    tag = tag:lower()
    return tag == crest or tag:match("^dz:snap:leader:%d+:%d+$") or tag:match("^dz:snap:troop:%d+:%d+$")
end

local function attach(piece, tag)
    local present, removed, custom = false, false, false
    for _, old in ipairs(piece.getTags() or {}) do
        if old:lower() == tag then present = true
        elseif owned(old) then
            piece.removeTag(old)
            removed = true
        else custom = true end
    end
    if tag then
        if not present and not removed then previous[piece] = piece.use_snap_points == true end
        if not present then piece.addTag(tag) end
        piece.use_snap_points = true
    elseif removed then
        -- A mixed stack can still use a player's own points. On reload
        -- leave those settings alone if its earlier preference is unknown.
        if previous[piece] == false or (previous[piece] == nil and not custom) then piece.use_snap_points = false end
        previous[piece] = nil
    end
end

local function privateZones(objects)
    local zones, shields = {}, {}
    for _, piece in ipairs(objects) do
        if piece.getGMNotes() == "dz:private" then
            zones[#zones+1] = piece
            local owner = piece.getData().FogColor
            if owner then shields[owner] = piece end
        end
    end
    return zones, shields
end

-- TTS can replace a tile with a new object when a player splits a stack.
-- Recheck just the piece in hand. Native rotation snaps set its heading,
-- leaving its face and all scripted drops to the existing handlers.
function Snaps.bind(piece, initial)
    if not active then return end
    local notes = piece.getGMNotes() or ""
    local index = tonumber(notes:match("^dz:faction:(%d+)$"))
    if index and active.play.ring[index] then return attach(piece, crest) end
    if piece.type ~= "Stack" and not notes:match("^dz:troop:") and not notes:match("^dz:leader:") then return end
    local seat, kind = Tanks.identity(piece)
    if not seat or not seats[seat] then return attach(piece, nil) end
    if kind == "leader" then
        local slot = Leaders.slotFor(piece)
        local tag = active.leaders[slot]
        if tag and not initial then
            -- The host may have added a second hidden zone since the deal.
            local zones, shields = privateZones(getObjects())
            if not Leaders.covered(slot, shields[slot.owner], zones) then tag = nil end
        end
        return attach(piece, tag)
    end
    local row = active.troops[seat]
    attach(piece, row and row[kind])
end

function Snaps.start(play)
    if not Global or play.queue or not play.ring then return end
    active = {play=play, leaders={}, troops={}, waiting=Layout.beforeForces(play)}
    local objects, points = getObjects(), {}
    -- Global.setSnapPoints replaces the entire list, including players' points.
    for _, point in ipairs(Global.getSnapPoints() or {}) do
        local tags = point.tags or {}
        if #tags ~= 1 or not owned(tags[1]) then points[#points+1] = point end
    end
    local function add(tag, position, yaw)
        points[#points+1] = {tags={tag}, position=position, rotation={0, yaw, 0}, rotation_snap=true}
        return tag
    end
    for sector = 0, 17 do add(crest, Ring.snap(sector)) end
    local zones, shields = privateZones(objects)
    for seat, owner in ipairs(seats) do
        for _, slot in pairs(Leaders.slots(seat) or {}) do
            if Leaders.covered(slot, shields[owner], zones) then
                local tag = "dz:snap:leader:" .. seat .. ":" .. slot.index
                active.leaders[slot] = add(tag, {slot.x, 0.64, slot.z}, slot.yaw)
            end
        end
    end
    if not active.waiting then
        for _, row in ipairs(play.tanks or {}) do
            local seat, tags = row.seat, {}
            local yaw = (180 - (seat-1)*360/play.count) % 360
            for i, troop in ipairs(row.troops or {}) do
                local p = troop.home
                if p then
                    local tag = "dz:snap:troop:" .. seat .. ":" .. i
                    tags[tostring(i)] = add(tag, {p[1], 0.65, p[3]}, yaw)
                end
            end
            active.troops[seat] = tags
        end
    end
    Global.setSnapPoints(points)
    for _, piece in ipairs(objects) do Snaps.bind(piece, true) end
end

function Snaps.refresh(play)
    if active and active.play == play and active.waiting and not Layout.beforeForces(play) then
        Snaps.start(play)
    end
end

return Snaps
