local Order = {}
local crests, checklist = {}, nil
local nextColor, readyColor = Pieces.tint("#A9EFFF"), Pieces.tint("#76DED0")
local pitch = 1.68

local function fremen(name)
    local normalized = (name or ""):lower():match("^%s*(.-)%s*$")
    return normalized == "fremen" or normalized == "the fremen"
end

local function fremenFamily(kit, lookup)
    if fremen(kit.variant.name) then return true end
    local choice = lookup and lookup[kit.variant.slug]
    for _, variant in ipairs(choice and choice.family.rows or {}) do
        if fremen(variant.name) then return true end
    end
end

function Order.prepare(kits, lookup)
    local rows = {}
    for i, kit in ipairs(kits) do
        local isFremen = fremenFamily(kit, lookup)
        local troops = kit.definition.data.troops
        local troop = isFremen and troops and troops[1]
        rows[i] = {
            seat = kit.seat, id = kit.variant.id, name = kit.variant.name, variantName = kit.variant.variantName,
            fremen = isFremen,
            fremenTroop = troop and type(troop.vector) == "string" and troop.vector:match("^/obj/troop/[%w_%-]+%.obj$") or nil,
            color = kit.definition.data.themeColor or kit.variant.color,
            token = kit.definition.token or kit.variant.token,
            startText = (kit.definition.data.rules.startText or ""):gsub("[%[%]<>]", "")
        }
    end
    return rows
end

function Order.revivalRows(play)
    if not play.suddenDeath then return play.order or {} end
    local rows = {}
    for _, row in ipairs(play.order or {}) do
        -- Earlier saves already stored the faction's name separately from its edition.
        if row.fremen or fremen(row.name) then rows[#rows + 1] = row end
    end
    return rows
end

local function placing(play)
    local opening = play.opening
    local step = opening and opening.steps[opening.index]
    return step and step.kind == "forces" and not step.before
end

-- Match whole names from this board. A longer name claims its own words,
-- so Imperial Basin won't also light up Basin. Never infer troop counts
-- or choose between alternatives in a homebrew instruction.
local function words(text)
    local normalized = " " .. text:lower():gsub("’", ""):gsub("'", "") .. " "
    return (normalized:gsub("[%s%p]+", " "))
end

local function guide(play, row)
    local source, names, targets = words(row.startText or ""), {}, {}
    for i, label in ipairs(play.labels or {}) do
        local name = words(label.name)
        if #name > 2 then names[#names + 1] = {name = name, index = i} end
    end
    table.sort(names, function(a, b) return #a.name > #b.name end)
    for _, item in ipairs(names) do
        local first, last = source:find(item.name, 1, true)
        while first do
            targets["dz:terrain:" .. item.index] = true
            source = source:sub(1, first - 1) .. " | " .. source:sub(last + 1)
            first, last = source:find(item.name, first + 2, true)
        end
    end
    local color = stringColorToRGB(seats[row.seat])
    local reserve = "^dz:reserve:" .. row.seat .. ":%d+$"
    targets["dz:reserves:" .. row.seat] = true
    for _, object in ipairs(getObjects()) do
        local tag = object.getGMNotes() or ""
        if targets[tag] and tag:match("^dz:terrain:") then
            Terrain.guide(object, play, color, 7)
        elseif (targets[tag] or tag:match(reserve) or Tanks.atHome(play, object, row.seat)) and not Tabletop.privateZone(object) then
            object.highlightOn(color, 7)
        end
    end
end

local function begin(play, step, movement)
    local sequence = {}
    for i in ipairs(play.order) do sequence[i] = i end
    if movement then
        local ring = Storm.ring()
        local function rank(i)
            return Storm.distance(play.order[i].seat, play.storm, play.count, ring)
        end
        table.sort(sequence, function(i, j)
            local a, b = rank(i), rank(j)
            if a == b then return play.order[i].seat < play.order[j].seat end
            return a < b
        end)
    end
    return {step = step, movement = movement, sequence = sequence, done = {}}
end

local function indexOf(list, value)
    for i, item in ipairs(list) do if item == value then return i end end
end

-- Keep the arranged order beneath the finished turns. Undo then puts a faction
-- back among those still to go, even if it finished ahead of its turn.
local function lineup(turns)
    if not turns.movement then return turns.sequence end
    local line = {}
    for i, id in ipairs(turns.done) do line[i] = id end
    for _, id in ipairs(turns.sequence) do
        if not indexOf(turns.done, id) then line[#line + 1] = id end
    end
    return line
end

-- The longer rows reach the bank. Those tables have wider margins.
local function rowRadius(count)
    return count > 8 and 21.1 or 20.36
end

function Order.heading(play)
    -- Move the heading out one row when the players have turns to mark.
    local above = play.turns and 1.28
    return {0, 0.56, above and rowRadius(#play.order) + above or 20.36}
end

local function spot(i, count, done, active, tableSize)
    local radius = rowRadius(tableSize or count)
    local angle = (i - (count + 1) / 2) * pitch / radius
    local r = done and radius - 0.16 or radius
    return {r * math.sin(angle), active and 0.63 or 0.58, r * math.cos(angle)}, 180 + math.deg(angle)
end

local function place(row, object, pos, yaw, done, active, fixed)
    local scale = done and 0.46 or active and 0.65 or 0.58
    local height, roll = active and 1.72 or 1, done and 180 or 0
    if not object or object.isDestroyed() then
        -- Both faces show the crest. The red faction back means passing in Bidding.
        local data = Pieces.tile(row.name, row.token, nil, scale * 2, false, row.color)
        data.GMNotes = "dz:order:" .. row.seat
        data.Locked = fixed == true
        data.Hands, data.Sticky, data.HideWhenFaceDown = false, false, false
        data.Grid, data.Snap, data.DragSelectable = false, false, false
        data.CustomImage.CustomTile.Thickness = 0.14
        local t = data.Transform
        t.posX, t.posY, t.posZ, t.rotY, t.rotZ, t.scaleY = pos[1], pos[2], pos[3], yaw, roll, height
        return spawnObjectData({data = data})
    end
    if not object.held_by_color or object.held_by_color == "" then
        if math.abs(object.getScale().x - scale) > 0.001 then object.setScale({scale, height, scale}) end
        if object.getGMNotes():match("^dz:parked:order:") then
            object.setGMNotes("dz:order:" .. row.seat)
            Motion.unpark(object, pos, {0, yaw, roll})
            object.setLock(fixed == true)
            object.interactable = true
            return object
        end
        if fixed and not object.getLock() then object.setLock(true) end
        local p, r = object.getPosition(), object.getRotation()
        local moved = math.abs(p.x - pos[1]) + math.abs(p.z - pos[3]) > 0.02 or math.abs(p.y - pos[2]) > 0.03
        local turned = math.abs((r.y - yaw + 180) % 360 - 180) > 0.1
            or math.abs((r.z - roll + 180) % 360 - 180) > 0.1
        if moved or turned or Motion.busy(object) then Motion.home(object, pos, {0, yaw, roll}) end
    end
    return object
end

-- The small row still permits reordering. Its larger counterpart on the
-- board records the same move, then recovers its previous bidding face.
local function movementFaces(play, turns)
    if not play.ring or not turns or not turns.movement then return end
    local active = turns == play.turns
    turns.faces = turns.faces or {}
    local done = {}
    for _, id in ipairs(turns.done) do done[play.order[id].seat] = true end
    for _, token in ipairs(getObjects()) do
        local seat = tonumber(token.getGMNotes():match("^dz:faction:(%d+)$"))
        if seat then
            local key = tostring(seat)
            if turns.faces[key] == nil then turns.faces[key] = token.is_face_down == true end
            local down = active and done[seat] == true or not active and turns.faces[key]
            if token.is_face_down ~= down or Motion.busy(token) then
                Motion.home(token, nil, {0, Ring.rotation(play, seat), down and 180 or 0})
            end
        end
    end
end

-- Keep the same crest from setup through the final vote. Release a held
-- crest on drop before sending it below the table.
local function park(crest, seat)
    if crest.held_by_color and crest.held_by_color ~= "" then return end
    crest.setGMNotes("dz:parked:order:" .. seat)
    Motion.park(crest)
end

local function crestName(row)
    return seats[row.seat] .. "   /   " .. row.name:gsub("[%[%]<>]", "")
end

local function showRevival(play, entries)
    for seat, crest in pairs(crests) do
        if not entries.hints[seat] and not crest.isDestroyed() and not crest.getGMNotes():match("^dz:parked:") then
            park(crest, seat)
        end
    end
    for i, row in ipairs(entries.waiting) do
        local seat = row.seat
        local pos, yaw = spot(i, #entries.waiting, false, false, #play.order)
        -- Native tile origins are on the bottom. Locked crests cannot
        -- settle under gravity like the loose turn markers do.
        pos[2] = 0.5
        local crest = place(row, crests[seat], pos, yaw, false, false, true)
        crests[seat] = crest
        crest.setName(crestName(row))
        crest.setDescription(entries.hints[seat])
        entries.bind(play, crest)
        crest.highlightOff()
    end
end

-- Older saves keep the ready ring on the underside of each turn crest.
local function removeReadyRing(object)
    local lines = object.getVectorLines()
    if not lines then return end
    for i, line in ipairs(lines) do
        if line.loop and math.abs(line.thickness - 0.135) < 0.001
            and #(line.points or line.points3 or {}) == 48 then
            table.remove(lines, i)
            object.setVectorLines(lines)
            return
        end
    end
end

local function show(play)
    local turns = play.turns
    if turns.revival then
        if checklist then showRevival(play, checklist) end
        return
    end
    local line = lineup(turns)
    movementFaces(play, turns)
    for i, id in ipairs(line) do
        local row = play.order[id]
        local done = indexOf(turns.done, id) ~= nil
        local active = turns.movement and i == #turns.done + 1
        local pos, yaw = spot(i, #line, done, active)
        local crest = place(row, crests[row.seat], pos, yaw, done, active)
        crests[row.seat] = crest
        local status, hint
        if turns.movement then
            if done then status = "Finished"
            elseif active then status = "Move now"
            else status = "Waiting" end
            hint = "Flip when you finish. Drop on an unfinished crest to take its place."
        else
            if done then status = "Ready" else status = "Waiting" end
            hint = "Flip when ready."
        end
        crest.setName(crestName(row) .. "   /   " .. status)
        if done then hint = "Flip to undo." end
        if placing(play) then
            local instructions = row.startText or ""
            if instructions ~= "" then instructions = instructions .. "\n" end
            hint = instructions .. "Turn to highlight reserves and named territories. " .. hint
        end
        crest.setDescription(hint)
        if active then crest.highlightOn(nextColor)
        elseif done and not turns.movement then crest.highlightOn(readyColor)
        else crest.highlightOff() end
    end
end

function Order.checklist(play, waiting, hints, bind)
    checklist = {waiting=waiting, hints=hints, bind=bind}
    showRevival(play, checklist)
end

local function track(play, step, movement, revival)
    local visible = not play.result and play.order and #play.order > 0 and step ~= nil
    local wanted = {}
    for _, row in ipairs(play.order or {}) do wanted[row.seat] = true end
    local previous = play.turns
    if visible then
        if not play.turns or play.turns.step ~= step then play.turns = begin(play, step, movement) end
        play.turns.revival = revival or nil
    else
        play.turns = nil
    end
    if previous ~= play.turns then
        checklist = nil
        movementFaces(play, previous)
    end
    crests = {}
    for _, object in ipairs(getObjects()) do
        local tag = object.getGMNotes() or ""
        if tag == "dz:phase:title" then object.setPosition(Order.heading(play)) end
        local seat = tonumber(tag:match("^dz:order:(%d+)$") or tag:match("^dz:parked:order:(%d+)$"))
        if seat then
            removeReadyRing(object)
            -- A late landing must not restore the lock from the previous phase.
            if not revival then object.clearContextMenu() end
            if visible and not tag:match("^dz:parked:") and (revival or (previous and previous.revival)) then
                Motion.cancel(object)
                object.setLock(revival == true)
                object.interactable = true
            end
            if not wanted[seat] then object.destruct()
            elseif visible then
                crests[seat] = object
                if revival and tag:match("^dz:parked:order:") then park(object, seat) end
            else park(object, seat) end
            wanted[seat] = nil
        end
    end
    if visible then show(play) end
end

-- Setup can have several votes before the first turn. Keep them separate
-- even when two factions give their instructions the same ID.
function Order.setup(play, step, index)
    local required = step and step.kind ~= "prediction"
    track(play, required and "setup:" .. index or nil, false)
end

function Order.phase(play)
    -- On reload this runs before Opening.start. A fresh deal still needs
    -- to put the setup steps in storm order before placing its first crests.
    local setup = play.opening
    local step = setup and setup.steps[setup.index]
    if step then
        if setup.ordered then Order.setup(play, step.ready and step, setup.index) end
        return
    end
    local index = play.phaseStep or 0
    local entry = play.phases and #play.phases > 0 and play.phases[1 + index % #play.phases]
    local movement = entry and not entry.before and entry.id == "shipment-and-movement"
    local revival = entry and not entry.before and entry.id == "revival" and not play.battle
        and play.tanks and #play.tanks > 0 and #Order.revivalRows(play) > 0
    local ready = entry and ((entry.before and entry.allPlayersMustBeReady)
        or (not entry.before and entry.id == "mentat-pause"))
    track(play, (movement or ready or revival) and index or nil, movement, revival)
end

function Order.ready(play)
    if not play.turns or play.turns.revival or #play.turns.done == #play.order then return true end
    for _, crest in pairs(crests) do
        if crest.isDestroyed() then show(play) break end
    end
    return false
end

function Order.seat(object)
    local seat = tonumber((object.getGMNotes() or ""):match("^dz:order:(%d+)$"))
    local crest = crests[seat]
    if crest and not crest.isDestroyed() and crest.getGUID() == object.getGUID() then return seat end
end

local function owner(object, play, color)
    if not play.turns then return end
    local seat = Order.seat(object)
    if not seat then return end
    if Tabletop.canAct(seat, color) then
        for i, row in ipairs(play.order) do if row.seat == seat then return i end end
    end
    printToColor("Only " .. seats[seat] .. " can move this crest.", color)
    return false
end

function Order.drop(object, play, color)
    if not play.turns then
        local seat = object.getGMNotes():match("^dz:order:(%d+)$")
        if seat then park(object, seat) return true end
        return
    end
    local id = owner(object, play, color)
    if id == nil then return end
    local turns = play.turns
    if id and turns.movement and not indexOf(turns.done, id) then
        local line, p = lineup(turns), object.getPosition()
        for i = #turns.done + 1, #line do
            local target = spot(i, #line)
            if line[i] ~= id and (target[1] - p.x)^2 + (target[3] - p.z)^2 < (pitch / 2)^2 then
                table.remove(line, indexOf(line, id))
                table.insert(line, i, id)
                turns.sequence = line
                break
            end
        end
    end
    show(play)
    return true
end

function Order.rotate(object, spin, flip, color, oldSpin, oldFlip, play)
    local turns = play.turns
    local id = owner(object, play, color)
    if not id and turns and turns.movement and flip ~= oldFlip then
        local seat = tonumber(object.getGMNotes():match("^dz:faction:(%d+)$"))
        if seat and Tabletop.canAct(seat, color) then
            for i, row in ipairs(play.order) do if row.seat == seat then id = i end end
        end
    end
    if id == nil then return end
    if id and flip ~= oldFlip then
        local at = indexOf(turns.done, id)
        if at then table.remove(turns.done, at) else table.insert(turns.done, id) end
    elseif id and spin ~= oldSpin and placing(play) and not Layout.revealing(play) then
        guide(play, play.order[id])
    end
    Wait.frames(function()
        if play.turns == turns then show(play) end
    end, 16)
    return true
end

return Order
