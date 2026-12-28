local Tanks = {}
-- The sector crests end at 17.8. The closest player labels start at 21.73.
local inner, outer, halfAngle = 18, 21.3, 0.61
local markerRadius, labelRadius = inner + 0.55, outer - 0.35
local gold, teal = Pieces.tint("#D4A366"), Pieces.tint("#397880")
local markers, fromTanks, activePhase = {}, {}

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
            token = kit.definition.token or kit.variant.token
        }
    end
    return rows
end

local function mark(angle, radius, y)
    return {radius * math.sin(angle), y, -radius * math.cos(angle)}
end

local function middle(i, count)
    return halfAngle * ((2 * i - 1) / count - 1)
end

local function inside(object, edge)
    -- A singleton already on its way home must stay out of the next sort.
    local p = (object.getPositionSmooth and object.getPositionSmooth()) or object.getPosition()
    local r = math.sqrt(p.x * p.x + p.z * p.z)
    return r >= (edge or inner) and r <= outer and -p.z * math.tan(halfAngle) >= math.abs(p.x)
end

local function rim(rows)
    local lines = {}
    local function arc(r, first, last, thickness, color)
        local points = {}
        local steps = math.max(2, math.ceil((last - first) * 55))
        for i = 0, steps do points[i+1] = mark(first + i * (last - first) / steps, r, 1.032) end
        lines[#lines+1] = {points = points, color = color, thickness = thickness}
    end
    local function rule(a, r1, r2, color)
        lines[#lines+1] = {points = {mark(a, r1, 1.032), mark(a, r2, 1.032)}, color = color, thickness = 0.048}
    end
    arc(inner, -halfAngle, halfAngle, 0.064, gold)
    arc(outer, -halfAngle, halfAngle, 0.064, gold)
    arc(outer - 0.61, -halfAngle, halfAngle, 0.042, teal)
    rule(-halfAngle, inner, outer, gold)
    rule(halfAngle, inner, outer, gold)
    local width = halfAngle / #rows
    for i, row in ipairs(rows) do
        local a = middle(i, #rows)
        if i > 1 then rule(a - width, inner + 0.16, outer - 0.73, teal) end
        arc(inner + 0.10, a - width * 0.8, a + width * 0.8, 0.103, Pieces.tint(row.color))
    end
    return lines
end

local function identity(piece)
    local notes = piece.getGMNotes() or ""
    if piece.type == "Stack" then
        local members = piece.getObjects() or {}
        if not members[1] then return end
        if notes == "" then notes = members[1].gm_notes or "" end
        for _, member in ipairs(members) do if member.gm_notes ~= notes then return end end
    end
    local leader = notes:match("^dz:leader:(%d+)$")
    if leader then return tonumber(leader), "leader" end
    local seat, kind = notes:match("^dz:troop:(%d+):?(%d*)$")
    if seat then return tonumber(seat), kind end
end

local function slide(piece, a, r, y)
    local p, target = piece.getPosition(), mark(a, r, y)
    if math.abs(p.x - target[1]) + math.abs(p.z - target[3]) > 0.04 then
        Motion.home(piece, target)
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
local function arrange(group, play)
    local span = halfAngle * 2 / #play.tanks
    local width = span * inner - 0.06
    local top, bottom = inner + 0.98, outer - 0.70
    local leaders = group.leaders
    local kinds = {}
    for kind in pairs(group.troops) do kinds[#kinds+1] = kind end
    table.sort(kinds)
    -- In a wide bay, flank the revival crest with troop stacks so leader
    -- portraits have a full row. Narrow bays stack the rows behind the crest.
    local limit = Tabletop.scale(play.count) / 0.96
    local room = #kinds > 0 and (width - 0.88) / (2 * math.ceil(#kinds / 2)) or 0
    local flank = room >= 0.77
    local step, columns
    if flank then
        top, step, columns = inner + 0.21, math.min(room, limit), #kinds
    else
        local depth = bottom - top - (#leaders > 0 and 0.84 or 0)
        step, columns = grid(#kinds, width, depth, limit)
    end
    for i, kind in ipairs(kinds) do
        local row, col = math.floor((i - 1) / columns), (i - 1) % columns
        local count = math.min(columns, #kinds - row * columns)
        local r = top + (row + 0.5) * step
        local a = group.angle + (col - (count - 1) * 0.5) * step / r
        if flank then
            local side = i % 2 == 1 and -1 or 1
            a = group.angle + side * (0.44 + (math.ceil(i / 2) - 0.5) * step) / r
        end
        local height = 0.53
        for _, piece in ipairs(group.troops[kind]) do
            troopSize(piece, step * 0.96)
            local thickness = piece.getBoundsNormalized().size.y
            slide(piece, a, r, height + thickness * 0.5)
            height = height + thickness + 0.03
        end
    end
    top = top + math.ceil(#kinds / columns) * step
    if #leaders == 0 then return end
    table.sort(leaders, function(a, b) return a.getGUID() < b.getGUID() end)
    local size, across = grid(#leaders, width, bottom - top, 2.12)
    local rows = math.ceil(#leaders / across)
    for i, piece in ipairs(leaders) do
        local row, col = math.floor((i - 1) / across), (i - 1) % across
        local count = math.min(across, #leaders - row * across)
        local r = (top + bottom) / 2 + (row - (rows - 1) * 0.5) * size
        local a = group.angle + (col - (count - 1) * 0.5) * size / r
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
        slide(piece, a, r, 0.63)
    end
end

local function revival(play)
    if not play.phases or #play.phases == 0 then return false end
    local phase = play.phases[1 + (play.phaseStep or 0) % #play.phases]
    return phase.id == "revival" and not phase.before
end

local function markerFor(object)
    local seat = tonumber((object.getGMNotes() or ""):match("^dz:tanks:(%d+)$"))
    local marker = markers[seat]
    if marker and not marker.object.isDestroyed() and marker.object.getGUID() == object.getGUID() then return marker end
end

local function held(object)
    return object.held_by_color and object.held_by_color ~= ""
end

local function reset(marker, active)
    local object = marker.object
    if not object or object.isDestroyed() then return end
    if held(object) then return end
    Motion.home(object, mark(marker.angle, markerRadius, 0.55), {0, 180 - math.deg(marker.angle), 0}, function()
        object.setLock(not active)
    end)
end

-- A turn changes the type, a flip takes one troop. Never infer a cost or a
-- limit from the faction's free-form revival rule.
local function selectTroop(marker, piles, change)
    local row, object = marker.row, marker.object
    if not object or object.isDestroyed() then return end
    local kinds, selected = {}, 1
    for k in pairs(piles) do kinds[#kinds+1] = k end
    table.sort(kinds)
    for i, kind in ipairs(kinds) do if kind == row.selected then selected = i end end
    row.selected = #kinds > 0 and kinds[1 + (selected - 1 + change) % #kinds] or nil
    local pile = piles[row.selected]
    local troop = row.selected and row.troops and row.troops[tonumber(row.selected)]
    local caption = troop and troop.name or "Troop"
    object.setName(row.name .. (pile and "   /   " .. caption or ""))
    local tip = pile and "Flip to revive one troop." or "No troops in the tanks."
    if #kinds > 1 then tip = tip .. " Rotate to choose a type." end
    object.setDescription(tip .. " Move leaders by hand. Pay any cost yourself.\n" .. (row.revival or ""))
    if pile then object.highlightOn(gold) else object.highlightOff() end
    if change ~= 0 and pile then pile[1].highlightOn(gold, 2) end
    return pile and pile[1], troop and troop.home
end

-- TTS can combine tiles into a new stack and retire both old GUIDs. Rebuild
-- the occupied columns after a drop, once per batch, with no idle polling.
local queued = false
local function occupants(play, edge)
    local groups = {}
    for i, row in ipairs(play.tanks) do
        groups[row.seat] = {angle = middle(i, #play.tanks), leaders = {}, troops = {}}
    end
    for _, piece in ipairs(getObjects()) do
        local seat, kind = identity(piece)
        local group = groups[seat]
        if group and not held(piece) and inside(piece, edge) then
            if kind == "leader" then
                table.insert(group.leaders, piece)
            else
                group.troops[kind] = group.troops[kind] or {}
                table.insert(group.troops[kind], piece)
            end
        end
    end
    return groups
end

local function layout(play, edge)
    if queued or (play.manualTanks and not revival(play)) then return end
    play.tankSizes = play.tankSizes or {}
    queued = true
    Wait.frames(function()
        queued = false
        for seat, group in pairs(occupants(play, edge)) do
            if not play.manualTanks then arrange(group, play) end
            if revival(play) and markers[seat] then selectTroop(markers[seat], group.troops, 0) end
        end
    end, 2)
end

function Tanks.phase(play)
    local active = revival(play)
    if active == activePhase then return end
    activePhase = active
    for _, marker in pairs(markers) do
        reset(marker, active)
        if not active and marker.object and not marker.object.isDestroyed() then
            marker.object.highlightOff()
            marker.object.setName(marker.row.name)
            marker.object.setDescription("Drop fallen troops and leaders anywhere in the tanks.")
        end
    end
    if active then layout(play) end
end

function Tanks.start(play)
    markers, fromTanks, activePhase = {}, {}, nil
    local rows = play.tanks
    if not rows or #rows == 0 then return end
    local existing = {}
    for _, piece in ipairs(getObjects()) do
        local key = (piece.getGMNotes() or ""):match("^dz:tanks:(.+)$")
        if key then existing[key] = piece end
    end
    local function fixture(key, data, p)
        if existing[key] then return existing[key] end
        data.GMNotes = "dz:tanks:" .. key
        data.Locked, data.Sticky, data.DragSelectable = true, false, false
        local t = data.Transform or {scaleX = 1, scaleY = 1, scaleZ = 1, rotX = data.Text and 90 or 0, rotY = 0, rotZ = 0}
        t.posX, t.posY, t.posZ = p[1], p[2], p[3]
        data.Transform = t
        return spawnObjectData({data = data})
    end
    local base = fixture("rim", {Name = "BlockSquare"}, {0, -0.5, 0})
    base.interactable = false
    base.setVectorLines(rim(rows))
    local label = fixture("label", {
        Name = "3DText", Text = {Text = "TLEILAXU TANKS", fontSize = 31, colorstate = gold}
    }, {0, 0.55, -labelRadius})
    -- Collect the first row from the old tanks once, before the larger
    -- board crests cover it. Later drops must clear the new inner rim.
    local oldEdge
    if existing.label and math.abs(label.getPosition().z + 20.40) < 0.01 then
        if not play.manualTanks then oldEdge = 16.45 end
        label.setPosition({0, 0.55, -labelRadius})
    end
    label.interactable = false
    local function menus()
        for _, entry in pairs(markers) do
            local marker = entry.object
            marker.clearContextMenu()
            marker.addContextMenuItem(play.manualTanks and "Sort the tanks by faction" or "Arrange the tanks by hand", function()
                play.manualTanks = not play.manualTanks
                menus()
                layout(play)
            end)
        end
    end
    for i, row in ipairs(rows) do
        if row.token then
            local a = middle(i, #rows)
            local crest = Pieces.tile(row.name, row.token, nil, 0.74, false, row.color)
            crest.Transform.rotY = 180 - math.deg(a)
            crest.Hands, crest.HideWhenFaceDown, crest.Snap, crest.Grid = false, false, false, false
            local object = fixture(tostring(row.seat), crest, mark(a, markerRadius, 0.55))
            markers[row.seat] = {object = object, row = row, angle = a}
        end
    end
    menus()
    layout(play, oldEdge)
    Tanks.phase(play)
end

function Tanks.pick(object, play)
    if not play.tanks then return end
    local seat, kind = identity(object)
    if not seat then return end
    local id = object.getGUID()
    fromTanks[id] = inside(object) or nil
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
    if not Tabletop.canAct(seat, color) then return true end
    local function stop(reason)
        printToColor(reason, color)
        return true
    end
    if number < 1 or number > 99 or number % 1 ~= 0 then return stop("Type a troop count from 1 to 99.") end
    if held(bag) then return stop("Set the troop case down first.") end
    local troop, scale = (troopType(play, seat, kind)), Tabletop.scale(play.count)
    local spot = troop and (troop.home or sampleSpot(bag, play, seat, scale))
    if not spot then return stop("Set the case on your public strip with room on its left.") end
    local tag, sample = "dz:troop:" .. index .. ":" .. kind
    for _, other in ipairs(getObjects()) do
        local p = other.getPosition()
        local distance = (p.x - spot[1])^2 + (p.z - spot[3])^2
        if distance < (1.05 * scale)^2 and not planet(other.getGMNotes()) then
            if sample or distance > (0.5 * scale)^2 or other.getGMNotes() ~= tag
                or held(other) or other.getLock() or other.getQuantity() > 1 then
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

local function matching(piece, seat, kind)
    if piece.type == "Stack" then
        local owner, id = identity(piece)
        return owner == seat and id == kind and #piece.getObjects() == piece.getQuantity()
    end
    if piece.type ~= "Tile" and piece.type ~= "Custom_Tile" and piece.type ~= "Custom_Tile_Stack" then return false end
    local tag = "dz:troop:" .. seat .. ":" .. kind
    if piece.getGMNotes() ~= tag then return false end
    if piece.getQuantity() > 1 then
        for _, member in ipairs(piece.getData().ContainedObjects or {}) do
            if member.GMNotes ~= tag then return false end
        end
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
            if held(piece) or not matching(piece, seat, kind) then return end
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
            candidates[i] = Tabletop.station(play.count, seat, x, 7.91)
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
    local troop, row = troopType(play, seat, kind)
    if not troop or not troop.width then return index and drawFromCase(object, color, number, play) or false end
    if not Tabletop.canAct(seat, color) or held(object) then return true end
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
    local rotation = troopRotation(play, seat)
    if piles[1].is_face_down then rotation[3] = 180 end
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
        local landed = stock(play, seat, kind, troop, piece)
        if landed and landed.piles[1] then landed.piles[1].putObject(piece) end
    end)
    return true
end

-- Only the dropped troops travel. Other piles, including casualties next to
-- a seat's reserves, stay where the players left them.
local function returnTroops(object, play, color, seat, kind)
    if not Tabletop.canAct(seat, color) or held(object) or object.getLock() then return end
    local troop = (troopType(play, seat, kind))
    if not troop then return end

    local crest, bag
    local faction, reserve = "dz:faction:" .. seat, "dz:reserve:" .. seat .. ":" .. kind
    for _, item in ipairs(getObjects()) do
        local tag = item.getGMNotes()
        if tag == faction then crest = item end
        if tag == reserve then bag = item end
    end
    if not crest or held(crest) or (bag and held(bag)) then return end
    local p, q = object.getPosition(), crest.getPosition()
    if (p.x - q.x)^2 + (p.z - q.z)^2 > crest.getScale().x^2 then return end
    for _, zone in ipairs(crest.getZones()) do
        if zone.getGMNotes() == "dz:private" then return end
    end

    if not matching(object, seat, kind) then return end
    if troop.width then
        toPlate(object, play, seat, kind, troop, color)
    elseif bag then
        Pieces.deposit(object, bag, function(piece) prepareTroop(piece, play, seat) end)
        bag.highlightOn(gold, 1)
    elseif troop.home then
        prepareTroop(object, play, seat)
        Motion.home(object, troop.home)
    else
        return printToColor("Take the reserve bag out first, or move these troops by hand.", color)
    end
    return true
end

function Tanks.drop(object, play, color)
    local marker = markerFor(object)
    if marker then return reset(marker, revival(play)) end
    if not play.tanks then return end
    local seat, kind = identity(object)
    if not seat then return end
    local id = object.getGUID()
    local casualty = fromTanks[id]
    fromTanks[id] = nil
    if inside(object) then return layout(play) end
    if not casualty and kind ~= "leader" then return returnTroops(object, play, color, seat, kind) end
end

function Tanks.rotate(object, spin, flip, color, oldSpin, oldFlip, play)
    local marker = markerFor(object)
    if not marker or not revival(play) then return end
    Wait.frames(function() reset(marker, revival(play)) end, 16)
    local seat = marker.row.seat
    if color ~= seats[seat] and not (Player[color] and Player[color].host) then return end
    local change = flip ~= oldFlip and 0 or ((spin - oldSpin) % 360 > 180 and -1 or 1)
    local pile, home = selectTroop(marker, occupants(play)[seat].troops, change)
    if change ~= 0 or not pile or marker.busy then return end
    if Motion.busy(pile) then return printToColor("Wait for the troops to settle.", color) end
    local tag = "dz:reserve:" .. seat .. ":" .. marker.row.selected
    local kind = marker.row.selected
    local troop = (troopType(play, seat, kind))
    if troop and troop.width and not stock(play, seat, kind, troop) then
        return Tabletop.notify("Clear the reserve spot and unlock the stack first.", color)
    end
    local bag
    for _, item in ipairs(getObjects()) do
        if item.getGMNotes() == tag then bag = item break end
    end
    if not bag and not home then
        return printToColor("Take the reserve bag out first, or move this troop by hand.", color)
    end
    local original = pile.getGUID()
    local function send(piece)
        marker.busy = nil
        if troop and troop.width then
            -- A plate can become obstructed between the flip and the split.
            -- Reunite the loose tile with its original pile if it is still here.
            if not toPlate(piece, play, seat, kind, troop, color) then
                local rest = getObjectFromGUID(original)
                if rest and rest ~= piece and not held(rest) and not rest.getLock()
                    and inside(rest) and matching(rest, seat, kind) then rest.putObject(piece) end
            end
        elseif bag and not bag.isDestroyed() then
            prepareTroop(piece, play, seat)
            bag.putObject(piece)
            bag.highlightOn(gold, 1)
        elseif home then
            prepareTroop(piece, play, seat)
            Motion.home(piece, home)
        end
        layout(play)
    end
    if pile.getQuantity() > 1 then
        local p = pile.getPosition()
        marker.busy = true
        local piece = pile.takeObject({position = {p.x, p.y + 2, p.z}, smooth = false, callback_function = send})
        if not piece then marker.busy = nil end
    else
        send(pile)
    end
end

return Tanks
