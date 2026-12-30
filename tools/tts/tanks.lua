local Tanks = {}
local inner, outer, halfAngle = Vats.inner, Vats.outer, Vats.halfAngle
local gold = Pieces.tint("#D4A366")
local bays, fromTanks, flipping = {}, {}, {}
local sources, outside, trackedStep = {}, {}
local deferred

-- A seat identifies a faction even when two homebrew units have the same name.
function Tanks.roster(kits, plan)
    local rows, homes, widths = {}, {}, {}
    for _, piece in ipairs(plan or {}) do
        if (piece.GMNotes or ""):match("^dz:troop:") then
            homes[piece.GMNotes] = {piece.Transform.posX, 1, piece.Transform.posZ}
            widths[piece.GMNotes] = 2 * piece.Transform.scaleX
        end
    end
    for i, kit in ipairs(kits) do
        local data, troops = kit.definition.data, {}
        for index, troop in ipairs(data.troops or {}) do
            local tag = "dz:troop:" .. kit.seat .. ":" .. index
            troops[index] = {name = troop.name, home = homes[tag], width = widths[tag]}
        end
        rows[i] = {
            seat = kit.seat, name = kit.variant.name, color = data.themeColor,
            revival = data.rules and data.rules.revivalText, troops = troops, centered = true,
            strengths = Leaders.strengths(kit.definition)
        }
    end
    return rows
end

local function middle(i, count)
    return halfAngle * ((2 * i - 1) / count - 1)
end

local function inside(object, edge)
    -- A singleton already on its way home must stay out of the next sort.
    local p = (object.getPositionSmooth and object.getPositionSmooth()) or object.getPosition()
    if not p.x or not p.z then return false end
    local r = math.sqrt(p.x * p.x + p.z * p.z)
    return r >= (edge or inner) and r <= outer and -p.z * math.tan(halfAngle) >= math.abs(p.x)
end

local function nativeTile(piece)
    return piece.type == "Tile" or piece.type == "Custom_Tile" or piece.type == "Custom_Tile_Stack"
end

local function identity(piece)
    local notes = piece.getGMNotes() or ""
    if piece.type == "Stack" then
        local members = piece.getObjects() or {}
        if not members[1] then return end
        if notes == "" then notes = members[1].gm_notes or "" end
        for _, member in ipairs(members) do if member.gm_notes ~= notes then return end end
    elseif not nativeTile(piece) then
        return
    end
    local leader = notes:match("^dz:leader:(%d+)$")
    if leader then return tonumber(leader), "leader" end
    local seat, kind = notes:match("^dz:troop:(%d+):?(%d*)$")
    if seat then return tonumber(seat), kind end
end

Tanks.identity = identity

local function matching(piece, seat, kind)
    if piece.type == "Stack" then
        local owner, id = identity(piece)
        return owner == seat and id == kind and #piece.getObjects() == piece.getQuantity()
    end
    if not nativeTile(piece) then return false end
    local tag = "dz:troop:" .. seat .. (kind == "" and "" or ":" .. kind)
    if piece.getGMNotes() ~= tag then return false end
    if piece.getQuantity() > 1 then
        for _, member in ipairs(piece.getData().ContainedObjects or {}) do
            if member.GMNotes ~= tag then return false end
        end
    end
    return true
end

local function slide(piece, point, y, settled)
    local p, target = piece.getPosition(), {point.x, y, point.z}
    if math.abs(p.x - target[1]) + math.abs(p.z - target[3]) > 0.04
        or math.abs(piece.getRotation().y % 360 - 180) > 0.5 then
        Motion.home(piece, target, {0, 180, piece.is_face_down and 180 or 0}, settled)
        return true
    end
end

local function grid(count, width, depth, limit)
    local size, columns = 0, 1
    for n = 1, count do
        local pitch = math.min(width / n, depth / math.ceil(count / n), limit)
        if pitch >= size then size, columns = pitch, n end
    end
    return size, columns
end

local function troopSize(piece, diameter)
    local scale = piece.getScale()
    if math.abs(scale.x * 2 - diameter) > 0.001 then
        piece.setScale({diameter / 2, scale.y, diameter / 2})
    end
end

-- Use a separate stack for each troop type. Keep leader portraits visible even
-- when a large faction has lost its full roster. Picking one up restores its size.
local function arrange(group, play, settled)
    local span = halfAngle * 2 / #play.tanks
    local width = span * inner - 0.24
    local center = Vats.center
    local leaders = group.leaders
    -- Turning over a troop can change its role. Keep both faces when
    -- combining casualties, even if they share a reserve.
    local piles = {}
    for _, kind in ipairs(group.kinds) do
        local front, back = {}, {}
        for _, piece in ipairs(group.troops[kind]) do
            table.insert(piece.is_face_down and back or front, piece)
        end
        if front[1] then piles[#piles+1] = front end
        if back[1] then piles[#piles+1] = back end
    end
    if #piles == 0 and #leaders == 0 then return end
    -- Center the combined rows on the emblem. Keep one portrait size for
    -- the first two rows and put troops along their north edge.
    local limit = Tabletop.scale(play.count) / 0.96
    local depth = Vats.back - Vats.front
    local rows, portrait = math.ceil(#leaders / 3), math.min(width / 3, 0.63)
    local step, columns = grid(#piles, width, depth - math.min(rows, 2) * portrait, limit)
    local troopDepth = math.ceil(#piles / columns) * step
    local size = math.min(portrait, (depth - troopDepth) / math.max(1, rows))
    local top = -(troopDepth + rows * size) / 2

    -- Prefer straight rows. If a corner would cross a divider or rim,
    -- follow the arc for that bay instead.
    local originX, _, originZ = Vats.pose(group.angle)
    local straight = true
    local function positions(total, across, pitch, start, radius)
        local result = {}
        for i = 1, total do
            local row, col = math.floor((i - 1) / across), (i - 1) % across
            local count = math.min(across, total - row * across)
            local dx, dz = (col - (count - 1) * 0.5) * pitch, start + (row + 0.5) * pitch
            local x, z = originX + dx, originZ - dz
            local r = math.sqrt(x*x + z*z)
            local side = math.abs(x * math.cos(group.angle) + z * math.sin(group.angle))
            local along = x * math.sin(group.angle) - z * math.cos(group.angle)
            if r - radius < Vats.front or r + radius > Vats.back or
                along * math.sin(span/2) - side * math.cos(span/2) < radius + 0.04 then
                straight = false
            end
            result[i] = {x=x, z=z, dx=dx, dz=dz}
        end
        return result
    end
    local troops = positions(#piles, columns, step, top, step * 0.48)
    local portraits = positions(#leaders, 3, size, top + troopDepth, size * 0.46)
    local function place(point)
        if straight then return point end
        local r = center + point.dz
        local x, _, z = Vats.pose(group.angle + point.dx / r, r)
        return {x=x, z=z}
    end
    for i, pile in ipairs(piles) do
        local point = place(troops[i])
        -- Native tile stacks pivot at the bottom tile. Wait for every
        -- moving piece before merging, since a player can lift one en route.
        local height, moving = 0.57, false
        for _, piece in ipairs(pile) do
            troopSize(piece, step * 0.96)
            if slide(piece, point, height, settled) then moving = true end
            height = height + 0.1 * piece.getScale().y * math.max(1, piece.getQuantity()) + 0.03
        end
        if not moving and pile[2] then
            -- putObject can replace both GUIDs. Re-scan before the next
            -- merge so a new stack is never addressed by an old handle.
            if pile[1].putObject(pile[2]) then settled(true) end
        end
    end
    local bay = bays[group.row.seat]
    Leaders.sort(leaders, bay and bay.ranks or Leaders.ranks(play, group.row))
    for i, piece in ipairs(leaders) do
        local id = piece.getGUID()
        if not play.tankSizes[id] then
            local scale = piece.getScale()
            play.tankSizes[id] = {scale.x, scale.y, scale.z}
        end
        local original = play.tankSizes[id]
        local fit = math.min(1, size * 0.46 / original[1])
        if math.abs(piece.getScale().x - original[1] * fit) > 0.001 then
            piece.setScale({original[1] * fit, original[2], original[3] * fit})
        end
        slide(piece, place(portraits[i]), 0.63, settled)
    end
end

local function revival(play)
    if deferred == play or not play.phases or #play.phases == 0 then return false end
    local phase = play.phases[1 + (play.phaseStep or 0) % #play.phases]
    return phase.id == "revival" and not phase.before
end

local function held(object)
    return object.held_by_color and object.held_by_color ~= ""
end

local function tracking(play)
    return trackedStep == (play.phaseStep or 0) and revival(play) and not play.queue and not play.battle
end

local function moving(piece)
    return piece.spawning or Motion.busy(piece) or (piece.isSmoothMoving and piece.isSmoothMoving())
end

local function valid(piece, row, kind)
    if kind == "leader" then return piece.getQuantity() <= 1 end
    return (not row.troops or row.troops[tonumber(kind)]) and matching(piece, row.seat, kind)
end

local function origin(piece, seat, kind)
    return {seat=seat, kind=kind, count=math.max(1, piece.getQuantity())}
end

-- A pickup changes the physical position before it changes the player's
-- claim. Keep the public origin until the piece lands or enters a bag.
function Tanks.casualties(play)
    local available, roster = {}, {}
    for _, row in ipairs(play.tanks or {}) do roster[row.seat] = row end
    for _, piece in ipairs(getObjects()) do
        local seat, kind = identity(piece)
        if roster[seat] and not available[seat] then
            local source = sources[piece.getGUID()]
            local here = not held(piece) and inside(piece) and not Tabletop.inHandOrHidden(piece)
            if (here or (source and (source.picked or held(piece) or moving(piece))))
                and valid(piece, roster[seat], kind) then
                available[seat] = true
            end
        end
    end
    return available
end

-- Each faction keeps its choice even though everyone uses the same medal.
local function selectTroop(row, group, change)
    local kinds = group.kinds
    if not kinds[1] then return end
    -- A pickup hides a stack from the layout. Keep the saved choice until
    -- the player turns the revival tile or explicitly selects another stack.
    row.selected = row.selected or kinds[1]
    if change ~= 0 then
        local selected = tonumber(row.selected) or 0
        local nextKind = change > 0 and kinds[1] or kinds[#kinds]
        for _, kind in ipairs(kinds) do
            local index = tonumber(kind) or 0
            if change > 0 and index > selected then nextKind = kind break end
            if change < 0 and index < selected then nextKind = kind end
        end
        row.selected = nextKind
    end
    return group.troops[row.selected]
end

-- TTS can combine tiles into a new stack and retire both old GUIDs. Rebuild
-- the occupied columns after a drop, once per batch, with no idle polling.
local queued = false
local function occupants(play, edge, observe)
    local groups, present = {}, {}
    for i, row in ipairs(play.tanks) do
        groups[row.seat] = {angle = middle(i, #play.tanks), leaders = {}, troops = {}, kinds = {}, row = row}
    end
    for _, piece in ipairs(getObjects()) do
        local seat, kind = identity(piece)
        local group = groups[seat]
        if group then
            local id = piece.getGUID()
            local source = sources[id]
            local here = inside(piece, edge) and not Tabletop.inHandOrHidden(piece)
            if observe and source and (source.picked or held(piece) or moving(piece)) then
                present[id] = source
            end
            if here and not held(piece) and valid(piece, group.row, kind) then
                if observe and not present[id] then present[id] = origin(piece, seat, kind) end
                if flipping[id] or Motion.busy(piece) then
                    group.moving = true
                elseif not piece.getLock() and kind == "leader" then
                    table.insert(group.leaders, piece)
                elseif not piece.getLock() then
                    if not group.troops[kind] then
                        group.kinds[#group.kinds+1] = kind
                        group.troops[kind] = {}
                    end
                    table.insert(group.troops[kind], piece)
                end
            end
        end
    end
    if observe then sources = present end
    for _, group in pairs(groups) do
        table.sort(group.kinds, function(a, b) return (tonumber(a) or 0) < (tonumber(b) or 0) end)
        for _, pile in pairs(group.troops) do
            table.sort(pile, function(a, b)
                if a.getQuantity() ~= b.getQuantity() then return a.getQuantity() > b.getQuantity() end
                return a.getGUID() < b.getGUID()
            end)
        end
    end
    return groups
end

local function layout(play, edge, retries)
    if deferred == play or queued or (play.manualTanks and not revival(play)) then return end
    play.tankSizes = play.tankSizes or {}
    local session = bays
    local function settled(merged)
        if session ~= bays then return end
        -- Physics can keep nudging a tile off a blocked spot. Retry its
        -- landing twice, then wait for another change to the tanks.
        if merged then layout(play)
        elseif (retries or 0) < 2 then layout(play, nil, (retries or 0) + 1) end
    end
    queued = true
    Wait.frames(function()
        if session ~= bays then return end
        queued = false
        for id in pairs(play.tankSizes) do
            if not getObjectFromGUID(id) then play.tankSizes[id] = nil end
        end
        for seat, group in pairs(occupants(play, edge, tracking(play))) do
            local bay = bays[seat]
            if not group.moving and not (bay and bay.busy) then
                if revival(play) and bay then selectTroop(bay.row, group, 0) end
                if not play.manualTanks then arrange(group, play, settled) end
            end
        end
        if tracking(play) and Tanks.onChanged then Tanks.onChanged(play) end
    end, 2)
end

-- Native stacks can split without a pickup or a container event. Use
-- that fallback only for a tile beside a pile which lost that quantity.
local function splitSource(object, seat, kind)
    if kind == "leader" or outside[object.getGUID()] then return end
    local amount = math.max(1, object.getQuantity())
    local p = object.getPosition()
    for id, source in pairs(sources) do
        if source.seat == seat and source.kind == kind and source.count > amount then
            local rest = getObjectFromGUID(tostring(id))
            if rest and rest ~= object and (source.picked or held(rest) or inside(rest))
                and matching(rest, seat, kind)
                and source.count - math.max(1, rest.getQuantity()) >= amount then
                local q = rest.getPosition()
                local reach = object.getScale().x + rest.getScale().x + 0.45
                if p.x and p.z and q.x and q.z and (p.x-q.x)^2 + (p.z-q.z)^2 < reach^2 then
                    local guess = origin(object, seat, kind)
                    guess.parent = source
                    return guess
                end
            end
        end
    end
end

local function removed(object, destination, play)
    if not tracking(play) then return end
    local seat, kind = identity(object)
    if not seat or (kind ~= "leader" and not matching(object, seat, kind)) then return end
    local id = object.getGUID()
    local source = sources[id] or splitSource(object, seat, kind)
    if not source or source.seat ~= seat or source.kind ~= kind then return end
    if source.parent then source.parent.count = math.max(1, source.parent.count - source.count) end
    local here = inside(destination)
    if here and object == destination then
        sources[id] = origin(object, seat, kind)
    else
        sources[id] = nil
        fromTanks[id] = true
    end
    local bay = bays[seat]
    if not here and not (bay and bay.returning == id) and Tanks.onManual then
        Tanks.onManual(play, seat)
    end
    layout(play)
end

function Tanks.enter(container, object, play)
    removed(object, container, play)
    Tanks.change(object, play)
end

local function detached(object, play, source)
    local id, checks = object.getGUID(), 30
    source.picked = true
    sources[id] = source
    fromTanks[id] = true
    -- A single tile dropped from a held pile can spawn without a separate
    -- drop event. Confirm where it landed after TTS finishes spawning it.
    local function confirm()
        if sources[id] ~= source or not tracking(play) then return end
        if object.isDestroyed() then
            sources[id] = nil
            return layout(play)
        end
        if checks > 0 and moving(object) then
            checks = checks - 1
            return Wait.frames(confirm, 2)
        end
        if object.getGUID() ~= id then
            sources[id], fromTanks[id] = nil, nil
            id = object.getGUID()
            sources[id], fromTanks[id] = source, true
        end
        if not held(object) then removed(object, object, play) end
    end
    Wait.frames(confirm, 2)
end

function Tanks.release(object, play)
    if not tracking(play) then return end
    local source = sources[object.getGUID()]
    if source and moving(object) then return detached(object, play, source) end
    removed(object, object, play)
end

function Tanks.change(object, play)
    if not play.tanks or play.queue then return end
    local tag = object.getGMNotes() or ""
    if tag:match("^dz:troop:") or tag:match("^dz:leader:") or object.type == "Stack" then
        local id = object.getGUID()
        if sources[id] or inside(object) or (play.tankSizes and play.tankSizes[id]) then layout(play) end
        if tracking(play) and not sources[id] then
            local seat, kind = identity(object)
            local bay = bays[seat]
            if bay and kind ~= "leader" and valid(object, bay.row, kind) then
                local source = splitSource(object, seat, kind)
                if source then detached(object, play, source) end
            end
        end
    end
end

function Tanks.leave(container, object, play)
    if tracking(play) then
        local seat, kind = identity(object)
        if seat and kind ~= "leader" and matching(object, seat, kind) then
            local id = object.getGUID()
            local source = sources[container.getGUID()]
            local carried = source and source.seat == seat and source.kind == kind and (source.picked or held(container))
            if matching(container, seat, kind) and (carried or (inside(container) and not Tabletop.inHandOrHidden(container))) then
                outside[id] = nil
                detached(object, play, origin(object, seat, kind))
                if source then source.count = math.max(1, container.getQuantity()) end
            else
                -- A known reserve or bag overrides a tentative spawn match.
                -- Cancel its pending check and ignore later split guesses.
                outside[id], sources[id], fromTanks[id] = true, nil, nil
                if inside(object) then layout(play) end
                return
            end
        end
    end
    Tanks.change(object, play)
end

function Tanks.phase(play)
    local step = revival(play) and (play.phaseStep or 0) or nil
    if step == trackedStep then return end
    trackedStep, sources, outside = step, {}, {}
    if step then
        occupants(play, nil, true)
        layout(play)
    end
end

function Tanks.toggleSort(play)
    play.manualTanks = not play.manualTanks
    layout(play)
end

function Tanks.hidden(play)
    return deferred == play
end

function Tanks.start(play, covered, stage)
    deferred = covered and play or nil
    bays, fromTanks, flipping, queued = {}, {}, {}, false
    sources, outside, trackedStep = {}, {}, nil
    local rows = play.tanks
    if not rows or #rows == 0 then return end
    local existing = {}
    for _, piece in ipairs(getObjects()) do
        local key = (piece.getGMNotes() or ""):match("^dz:tanks:(.+)$")
        if key then existing[key] = piece end
    end
    if covered then stage = {covered=true} end
    local oldEdge = Vats.start(existing, stage)
    for i, row in ipairs(rows) do
        if not covered then bays[row.seat] = {row=row, ranks=Leaders.ranks(play, row)} end
        Vats.symbol(play, row, middle(i, #rows), #rows, existing[tostring(row.seat)], stage)
    end
    if covered then return end
    layout(play, oldEdge)
    Tanks.phase(play)
end

function Tanks.reveal(play, done)
    if deferred ~= play then
        if done then done() end
        return
    end
    local stage = {}
    Tanks.start(play, false, stage)
    if Tanks.onReveal then Tanks.onReveal(play, stage) end
    Vats.rise(stage, done or function() end)
end

function Tanks.pick(object, play)
    if deferred == play or not play.tanks then return end
    local seat, kind = identity(object)
    if not seat or (kind ~= "leader" and not matching(object, seat, kind)) then return end
    local id = object.getGUID()
    local here = inside(object) and not Tabletop.inHandOrHidden(object)
    if tracking(play) then
        local source = sources[id] or splitSource(object, seat, kind)
        if here and bays[seat] and valid(object, bays[seat].row, kind) then
            outside[id] = nil
            source = origin(object, seat, kind)
        end
        if source then
            source.picked = true
            sources[id] = source
        end
    end
    fromTanks[id] = (here or sources[id]) and true or nil
    if play.tankSizes and play.tankSizes[id] then
        object.setScale(play.tankSizes[id])
        play.tankSizes[id] = nil
    end
    if fromTanks[id] then
        if kind ~= "leader" then troopSize(object, Tabletop.scale(play.count)) end
        layout(play)
    end
end

local function troopType(play, seat, kind)
    for _, row in ipairs(play.tanks or {}) do
        if row.seat == seat and row.troops then return row.troops[tonumber(kind)], row end
    end
end

local function planet(tag)
    return tag:match("^dz:planet:%d+:%d+$") ~= nil
end

local function onPlate(play, piece, troop)
    local p = (piece.getPositionSmooth and piece.getPositionSmooth()) or piece.getPosition()
    if not p.x or not p.z then return false end
    local home = troop.home
    return (p.x - home[1])^2 + (p.z - home[3])^2 < (0.5 * (troop.width or Tabletop.scale(play.count)))^2
end

-- Only troops still in their reserve positions belong in the placement guide.
function Tanks.atHome(play, piece, seat)
    local index, kind = identity(piece)
    if index ~= seat or kind == "leader" or held(piece) then return false end
    local troop = (troopType(play, seat, kind))
    if not troop or not troop.home then return false end
    return onPlate(play, piece, troop)
end

local function troopRotation(play, seat)
    return {0, (180 - (seat - 1) * 360 / play.count) % 360, 0}
end

-- Native flips, splits and merges may finish after the event. Correct
-- heading once the tile settles, without turning over its chosen face.
function Tanks.orient(piece, play)
    if not play or play.queue or piece.isDestroyed() then return end
    local seat, kind = identity(piece)
    if not seat or not seats[seat] then return end
    local function settle(left)
        if piece.isDestroyed() or held(piece) or Motion.busy(piece) or piece.getLock() or PlanPieces.owner(play, piece) then return end
        if left > 0 and (piece.spawning or piece.resting == false) then
            return Wait.frames(function() settle(left - 1) end, 3)
        end
        local home = kind == "leader" and Leaders.atHome(piece) or Tanks.atHome(play, piece, seat)
        local yaw = home and troopRotation(play, seat)[2] or 180
        if math.abs((piece.getRotation().y - yaw + 180) % 360 - 180) > 0.1 then
            Motion.home(piece, nil, {0, yaw, piece.is_face_down and 180 or 0})
        end
    end
    Wait.frames(function() settle(30) end, 3)
end

local function prepareTroop(piece, play, seat)
    troopSize(piece, Tabletop.scale(play.count))
    piece.setRotation(troopRotation(play, seat))
end

-- Pre-plate saves have a loose sample beside a finite case.
local function sampleSpot(bag, play, seat, scale)
    local a = (seat - 1) * 2 * math.pi / play.count
    local c, s, p = math.cos(a), math.sin(a), bag.getPosition()
    local across = (p.x * c + p.z * s) / scale - 1.4
    local depth = (p.z * c - p.x * s + Tabletop.radius(play.count)) / scale
    if math.abs(across) <= 8 and depth >= 6.4 and depth <= 8.7 then
        return {p.x - 1.4 * scale * c, 1, p.z - 1.4 * scale * s}
    end
end

-- The displayed sample is a real troop. Typing six next to one sample
-- withdraws five, so the stack the player picks up has exactly six.
local function drawFromCase(bag, color, number, play)
    local index, kind = (bag.getGMNotes() or ""):match("^dz:reserve:(%d+):(%d+)$")
    if not index then return false end
    local seat = tonumber(index)
    local function stop(reason)
        Tabletop.notify(reason, color)
        return true
    end
    if number < 1 or number > 99 or number % 1 ~= 0 then return stop("Type a troop count from 1 to 99.") end
    if held(bag) then return stop("Set the troop case down first.") end
    local troop, scale = (troopType(play, seat, kind)), Tabletop.scale(play.count)
    local spot = troop and (troop.home or sampleSpot(bag, play, seat, scale))
    if not spot then return stop("Set the case on the faction's public strip with room on its left.") end
    local tag, sample = "dz:troop:" .. index .. ":" .. kind
    for _, other in ipairs(getObjects()) do
        local p = other.getPosition()
        local distance = (p.x - spot[1])^2 + (p.z - spot[3])^2
        if distance < (1.05 * scale)^2 and not planet(other.getGMNotes()) then
            if sample or distance > (0.5 * scale)^2 or other.getGMNotes() ~= tag
                or held(other) or other.getLock() or Tabletop.inHandOrHidden(other) or other.getQuantity() > 1 then
                return stop("Clear the troop spot beside this case first.")
            end
            sample = other
        end
    end

    local needed = number - (sample and 1 or 0)
    local indices = Pieces.looseTiles(bag, tag)
    if #indices < needed then return stop("There aren't enough loose troops in this case.") end
    if sample then
        prepareTroop(sample, play, seat)
        sample.setPosition({spot[1], 0.60, spot[3]})
        sample.highlightOn(gold, 1)
    end
    for i = 1, needed do
        local tile = bag.takeObject({
            index = indices[#indices + 1 - i], smooth = false, rotation = troopRotation(play, seat),
            position = {spot[1], 0.65 + 0.13 * i, spot[3]}
        })
        if not tile then return stop("The case changed. Check the stack before drawing again.") end
    end
    return true
end

-- Reserve the height of every stack already flying home. A mid-flight
-- save can leave separate piles on the plate after callbacks are lost.
-- Count those piles where they stand, without sweeping up nearby troops.
local function stock(play, seat, kind, troop, except)
    local plate = "dz:reserve:" .. seat .. ":" .. kind
    local result = {count=0, piles={}}
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes()
        if piece ~= except and tag ~= plate and not planet(tag) and onPlate(play, piece, troop) then
            if held(piece) or not matching(piece, seat, kind) or Tabletop.inHandOrHidden(piece) then return end
            if Motion.busy(piece) then
                result.incoming = true
            elseif piece.getLock() then
                return
            else
                table.insert(result.piles, piece)
            end
            result.count = result.count + math.max(1, piece.getQuantity())
        end
    end
    return result
end

-- Fill the public strip from the reserves toward the left edge. Keep
-- older saves on their original single spot beside the relevant stack.
local function shipment(play, seat, troop, row)
    local candidates, scale = {}, Tabletop.scale(play.count)
    if row.centered then
        for i, x in ipairs({-3.44, -4.75, -6.06, -7.37}) do
            candidates[i] = Tabletop.station(play.count, seat, x, Tabletop.shipmentDepth)
        end
    elseif #row.troops > 3 then
        candidates[1] = Tabletop.station(play.count, seat, -7.5, 7.6)
    else
        local a, d = (seat - 1) * 2 * math.pi / play.count, 1.4 * scale
        candidates[1] = {x=troop.home[1] - d * math.cos(a), z=troop.home[3] - d * math.sin(a)}
    end
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes()
        if not planet(tag) then
            local p = (piece.getPositionSmooth and piece.getPositionSmooth()) or piece.getPosition()
            local gap = 1.05 * scale
            if row.centered and (tag:match("^dz:reserve:") or tag:match("^dz:troop:")) then
                gap = 0.55 * scale + piece.getScale().x
            end
            for i = #candidates, 1, -1 do
                local q = candidates[i]
                if p.x and p.z and (p.x-q.x)^2 + (p.z-q.z)^2 < gap^2 then table.remove(candidates, i) end
            end
            if #candidates == 0 then return end
        end
    end
    return candidates[1]
end

-- A number on the stack or its plate sets aside that many real tiles.
-- Drawing the entire pile leaves an empty plate and avoids taking the
-- last tile from a stack whose handle TTS has already replaced.
function Tanks.number(object, color, number, play)
    local index, kind = (object.getGMNotes() or ""):match("^dz:reserve:(%d+):(%d+)$")
    local seat
    if index then
        seat = tonumber(index)
        if not seat then return false end
    else
        seat, kind = identity(object)
        if not seat or not Tanks.atHome(play, object, seat) then return false end
    end
    if not seats[seat] or not Tabletop.participating(color) or Tabletop.inHandOrHidden(object) then return true end
    local troop, row = troopType(play, seat, kind)
    if not troop or not troop.width then return index and drawFromCase(object, color, number, play) or false end
    if held(object) then return true end
    local function stop(reason)
        Tabletop.notify(reason, color)
        return true
    end
    if number < 1 or number > 99 or number % 1 ~= 0 then return stop("Type a troop count from 1 to 99.") end
    local supply = stock(play, seat, kind, troop)
    if not supply then return stop("Clear the reserve spot and unlock the stack first.") end
    if supply.incoming then return stop("Let the reserve stack settle first.") end
    if number > supply.count then return stop("There aren't enough troops in this reserve.") end
    local piles = supply.piles
    for i, pile in ipairs(piles) do
        if pile == object then piles[i], piles[1] = piles[1], pile break end
    end
    local p = shipment(play, seat, troop, row)
    if not p then return stop("Clear a space to the left of the reserves first.") end
    local scale = Tabletop.scale(play.count)
    local rotation = {0, 180, piles[1].is_face_down and 180 or 0}
    local moved = 0
    for _, pile in ipairs(piles) do
        local count = math.max(1, pile.getQuantity())
        if count <= number - moved then
            troopSize(pile, scale)
            Motion.home(pile, {p.x, 0.65 + 0.13 * moved, p.z}, rotation)
            moved = moved + count
            if moved == number then break end
        else
            for i = moved + 1, number do
                local tile = pile.takeObject({
                    smooth=false, position={p.x, 0.6 + 0.13*i, p.z}, rotation=rotation
                })
                if not tile then return stop("Check the troops beside the reserves before drawing again.") end
                troopSize(tile, scale)
            end
            break
        end
    end
    return true
end

local function toPlate(piece, play, seat, kind, troop, color)
    local supply = stock(play, seat, kind, troop, piece)
    if not supply then
        Tabletop.notify("Clear the reserve spot and unlock the stack first.", color)
        return false
    end
    local scale = Tabletop.scale(play.count)
    troopSize(piece, troop.width)
    local height = 0.65 + 0.1 * scale * supply.count
    Motion.home(piece, {troop.home[1], height, troop.home[3]}, troopRotation(play, seat), function()
        if Tabletop.inHandOrHidden(piece) then return end
        local landed = stock(play, seat, kind, troop, piece)
        if landed and landed.piles[1] then landed.piles[1].putObject(piece) end
    end)
    return true
end

-- Only the dropped troops travel. Other piles, including casualties next to
-- a seat's reserves, stay where the players left them.
local function returnTroops(object, play, color, seat, kind)
    if not seats[seat] or not Tabletop.participating(color) or held(object) or object.getLock()
        or Tabletop.inHandOrHidden(object) then return end
    local troop = (troopType(play, seat, kind))
    if not troop then return end

    local crest, bag
    local faction, reserve = "dz:faction:" .. seat, "dz:reserve:" .. seat .. ":" .. kind
    for _, item in ipairs(getObjects()) do
        local tag = item.getGMNotes()
        if tag == faction then crest = item end
        if tag == reserve then bag = item end
    end
    if not crest or held(crest) or Tabletop.inHandOrHidden(crest)
        or (bag and (held(bag) or Tabletop.inHandOrHidden(bag))) then return end
    local p, q = object.getPosition(), crest.getPosition()
    if (p.x - q.x)^2 + (p.z - q.z)^2 > crest.getScale().x^2 then return end
    if not matching(object, seat, kind) then return end
    if troop.width then
        toPlate(object, play, seat, kind, troop, color)
    elseif bag then
        Pieces.deposit(object, bag, function(piece)
            if held(bag) or Tabletop.inHandOrHidden(bag) or Tabletop.inHandOrHidden(piece) then return false end
            prepareTroop(piece, play, seat)
        end)
        bag.highlightOn(gold, 1)
    elseif troop.home then
        prepareTroop(object, play, seat)
        Motion.home(object, troop.home)
    else
        return Tabletop.notify("Take the reserve bag out first, or move these troops by hand.", color)
    end
    return true
end

function Tanks.drop(object, play, color)
    if not play.tanks then return end
    local seat, kind = identity(object)
    if not seat then return end
    local id = object.getGUID()
    local casualty = fromTanks[id]
    fromTanks[id] = nil
    if inside(object) then return layout(play) end
    if not casualty and kind ~= "leader" then return returnTroops(object, play, color, seat, kind) end
end

function Tanks.troopSeat(piece)
    local seat, kind = identity(piece)
    local bay = bays[seat]
    if bay and kind ~= "leader" and inside(piece) and valid(piece, bay.row, kind) then return seat end
end

function Tanks.cycle(play, seat, change, color)
    local bay = bays[seat]
    if not bay or not tracking(play) then return end
    local group = occupants(play)[seat]
    if bay.busy or group.moving then return Tabletop.notify("Let the troops settle first.", color) end
    local row = bay.row
    local prior = group.troops[row.selected]
    local piles = selectTroop(row, group, change)
    if not piles then return Tabletop.notify("There are no troops to revive in the tanks.", color) end
    if prior and prior ~= piles then
        for _, pile in ipairs(prior) do pile.highlightOff() end
    end
    for _, pile in ipairs(piles) do pile.highlightOn(gold, 2) end
    local troop = row.troops and row.troops[tonumber(row.selected)]
    Tabletop.notify(troop and troop.name or "Troop", color)
end

-- The revival tile, a typed count and a single paid revival all draw real troops.
function Tanks.free(play, seat, allowance, callback, color, target)
    local bay = bays[seat]
    if play.battle or not revival(play) or not bay then return nil, "Wait for the revival phase." end
    if bay.busy then return nil, "Finish the current revival first." end
    local group = occupants(play)[seat]
    if group.moving then return nil, "Let the troops settle first." end
    if target then
        local owner, kind = identity(target)
        if owner ~= seat then return nil, "Choose a stack from the same faction in the Tanks." end
        local piles = group.troops[kind]
        local found = false
        for _, pile in ipairs(piles or {}) do if pile == target then found = true break end end
        if not found then return nil, "Choose an available troop stack in the tanks." end
        local available = math.max(1, target.getQuantity())
        if allowance > available then
            local amount = available == 1 and "1 troop" or available .. " troops"
            return nil, "This stack has " .. amount .. ". Type a smaller count or use the revival tile for the whole type."
        end
        bay.row.selected = kind
    end
    local selected = bay.row.selected
    if selected and not group.troops[selected] and group.kinds[1] then
        return nil, "Turn the revival tile to choose an available troop type or type a count on a stack."
    end
    local piles = target and {target} or selectTroop(bay.row, group, 0)
    if not piles then return nil, "There are no troops to revive in the tanks." end
    local kind = bay.row.selected
    local troop = (troopType(play, seat, kind))
    local bag
    if troop and troop.width then
        if not troop.home or not stock(play, seat, kind, troop) then
            return nil, "Clear the reserve spot and unlock the stack first."
        end
    else
        local tag = "dz:reserve:" .. seat .. ":" .. kind
        for _, item in ipairs(getObjects()) do
            if item.getGMNotes() == tag then bag = item break end
        end
        if (not bag and not (troop and troop.home)) or (bag and (held(bag) or Tabletop.inHandOrHidden(bag))) then
            return nil, "Set the reserve bag down first, or move these troops by hand."
        end
    end

    local step, player = play.phaseStep, color and Seating.occupant(color)
    local remaining, moved, pending = allowance, 0, 1
    bay.busy = true
    local function finish()
        pending = pending - 1
        if pending > 0 then return end
        bay.busy = nil
        layout(play)
        callback(moved)
    end
    local function send(piece)
        if piece.isDestroyed() or held(piece) or piece.getLock() or not inside(piece)
            or not matching(piece, seat, kind) or Tabletop.inHandOrHidden(piece) then return end
        local count = math.max(1, piece.getQuantity())
        local id = piece.getGUID()
        if troop and troop.width then
            if not toPlate(piece, play, seat, kind, troop, color) then return end
        elseif bag then
            if bag.isDestroyed() or held(bag) or Tabletop.inHandOrHidden(bag) then return end
            prepareTroop(piece, play, seat)
            local before = bag.getQuantity()
            -- A native put can fire onObjectEnterContainer immediately.
            -- Exempt this one tile, never the rest of the faction's bay.
            bay.returning = id
            local deposited = bag.putObject(piece)
            bay.returning = nil
            if not deposited and not piece.isDestroyed() and bag.getQuantity() <= before then return end
            bag.highlightOn(gold, 1)
        else
            prepareTroop(piece, play, seat)
            Motion.home(piece, troop.home)
        end
        sources[id] = nil
        moved = moved + count
        return true
    end
    for _, pile in ipairs(piles) do
        if remaining <= 0 then break end
        local count = math.max(1, pile.getQuantity())
        local take = math.min(count, remaining)
        if take == count and (not bag or count == 1) then
            if not send(pile) then break end
        else
            -- If the destination becomes blocked, return the loose tile
            -- to its original pile while both are still in the tanks.
            local original, p = pile.getGUID(), pile.getPosition()
            local function split(tile)
                if bays[seat] ~= bay then return end
                if tile.isDestroyed() or tile.getQuantity() > 1 then return finish() end
                if play.phaseStep ~= step or play.battle or not revival(play)
                    or (color and player ~= Seating.occupant(color)) or not send(tile) then
                    local rest = getObjectFromGUID(original)
                    if rest and rest ~= tile
                        and not held(tile) and not tile.getLock() and inside(tile) and not Tabletop.inHandOrHidden(tile)
                        and not held(rest) and not rest.getLock() and inside(rest) and not Tabletop.inHandOrHidden(rest)
                        and matching(tile, seat, kind) and matching(rest, seat, kind) then
                        rest.putObject(tile)
                    end
                end
                finish()
            end
            for i = 1, math.min(take, count - 1) do
                pending = pending + 1
                local tile = pile.takeObject({
                    position = {p.x, p.y + 1 + (count + i) * 0.13, p.z},
                    smooth = false, callback_function = split
                })
                if not tile then pending = pending - 1 break end
            end
            -- Older bags hold singles. Keep the claim pending through the
            -- final tile, whose handle TTS replaces as the stack dissolves.
            if take == count then
                pending = pending + 1
                Wait.frames(function()
                    local last = getObjectFromGUID(original)
                    if last then split(last) else finish() end
                end, 2)
            end
        end
        remaining = remaining - take
    end
    finish()
    return true
end

function Tanks.rotate(object, _spin, flip, _color, _oldSpin, oldFlip, play)
    if deferred == play or flip == oldFlip or not play.tanks or play.manualTanks then return end
    local seat, kind = identity(object)
    if not seat or kind == "leader" or not inside(object) then return end
    -- Native F reports its target before the tile turns. Keep other
    -- drops from merging this pile with its old face during the flip.
    local id, checks = object.getGUID(), 30
    local function settled()
        if flipping[id] ~= settled then return end
        if checks > 0 and not object.isDestroyed() and not held(object)
            and (object.resting == false or object.is_face_down ~= (flip == 180)) then
            checks = checks - 1
            return Wait.frames(settled, 2)
        end
        flipping[id] = nil
        layout(play)
    end
    flipping[id] = settled
    return Wait.frames(settled, 2)
end

return Tanks
