local Tanks = {}
local inner, outer, halfAngle = 16.45, 20.75, 0.61
local gold, teal = Pieces.tint("#D4A366"), Pieces.tint("#397880")
local markers, activePhase = {}

-- A seat identifies a faction even when two homebrew units have the same name.
function Tanks.roster(kits, plan)
    local rows, homes = {}, {}
    for _, piece in ipairs(plan or {}) do
        if (piece.GMNotes or ""):match("^dz:troop:") then
            homes[piece.GMNotes] = {piece.Transform.posX, 1, piece.Transform.posZ}
        end
    end
    for i, kit in ipairs(kits) do
        local data, troops = kit.definition.data, {}
        for index, troop in ipairs(data.troops or {}) do
            troops[index] = {name = troop.name, home = homes["dz:troop:" .. kit.seat .. ":" .. index]}
        end
        rows[i] = {
            seat = kit.seat, name = kit.variant.name, color = data.themeColor,
            revival = data.rules and data.rules.revivalText, troops = troops,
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

local function inside(object)
    -- A singleton already on its way home must stay out of the next sort.
    local p = (object.getPositionSmooth and object.getPositionSmooth()) or object.getPosition()
    local r = math.sqrt(p.x * p.x + p.z * p.z)
    return r >= inner and r <= outer and -p.z * math.tan(halfAngle) >= math.abs(p.x)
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
    if notes == "" and piece.type == "Stack" then
        local members = piece.getObjects() or {}
        if not members[1] then return end
        notes = members[1].gm_notes or ""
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
        piece.setPositionSmooth(target, false, true)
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
    local width = span * 17.40 - 0.06
    local top, bottom = 17.40, 20.05
    local leaders = group.leaders
    local kinds = {}
    for kind in pairs(group.troops) do kinds[#kinds+1] = kind end
    table.sort(kinds)
    local depth = bottom - top - (#leaders > 0 and 0.86 or 0)
    local step, columns = grid(#kinds, width, depth, Tabletop.scale(play.count) / 0.96)
    for i, kind in ipairs(kinds) do
        local row, col = math.floor((i - 1) / columns), (i - 1) % columns
        local count = math.min(columns, #kinds - row * columns)
        local r = top + (row + 0.5) * step
        local a = group.angle + (col - (count - 1) * 0.5) * step / r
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

local function reset(marker, active)
    local object = marker.object
    if not object or object.isDestroyed() then return end
    if object.held_by_color and object.held_by_color ~= "" then return end
    object.setLock(not active)
    object.setRotationSmooth({0, 180 - math.deg(marker.angle), 0}, false, true)
    object.setPositionSmooth(mark(marker.angle, 16.96, 0.55), false, true)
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
local function occupants(play)
    local groups = {}
    for i, row in ipairs(play.tanks) do
        groups[row.seat] = {angle = middle(i, #play.tanks), leaders = {}, troops = {}}
    end
    for _, piece in ipairs(getObjects()) do
        local seat, kind = identity(piece)
        local group = groups[seat]
        if group and (not piece.held_by_color or piece.held_by_color == "") and inside(piece) then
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

local function layout(play)
    if queued or (play.manualTanks and not revival(play)) then return end
    play.tankSizes = play.tankSizes or {}
    queued = true
    Wait.frames(function()
        queued = false
        for seat, group in pairs(occupants(play)) do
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
    markers, activePhase = {}, nil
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
    }, {0, 0.55, -20.40})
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
            local object = fixture(tostring(row.seat), crest, mark(a, 16.96, 0.55))
            markers[row.seat] = {object = object, row = row, angle = a}
        end
    end
    menus()
    Tanks.phase(play)
    layout(play)
end

function Tanks.pick(object, play)
    if not play.tanks then return end
    local seat, kind = identity(object)
    if not seat then return end
    local id = object.getGUID()
    if play.tankSizes and play.tankSizes[id] then
        object.setScale(play.tankSizes[id])
        play.tankSizes[id] = nil
    end
    if inside(object) then
        if kind ~= "leader" then troopSize(object, Tabletop.scale(play.count)) end
        layout(play)
    end
end

function Tanks.drop(object, play)
    local marker = markerFor(object)
    if marker then return reset(marker, revival(play)) end
    if play.tanks and identity(object) and inside(object) then layout(play) end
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
    local tag = "dz:reserve:" .. seat .. ":" .. marker.row.selected
    local bag
    for _, item in ipairs(getObjects()) do
        if item.getGMNotes() == tag then bag = item break end
    end
    if not bag and not home then
        return printToColor("Take the reserve bag out first, or move this troop by hand.", color)
    end
    local function send(piece)
        marker.busy = nil
        troopSize(piece, Tabletop.scale(play.count))
        if bag and not bag.isDestroyed() then
            bag.putObject(piece)
            bag.highlightOn(gold, 1)
        elseif home then
            piece.setPositionSmooth(home, false, true)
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
