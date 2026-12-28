local Forces = {}

local names = {basic = "Basic", advanced = "Advanced", gf92 = "GF9 2.0", kiss = "KISS"}

-- These little copies of the actual troop faces belong to the wheel. The troops
-- on the map stay where the players put them until they resolve their battle.
function Forces.plan(plan, kit, place, mode, spice)
    local seat, definition = kit.seat, kit.definition
    local owner, faces, prints = seats[seat], {}, {}
    local data = definition.data
    for _, troop in ipairs(data.troops) do
        for _, face in ipairs(troop.faces or {}) do
            local print
            for _, art in ipairs(definition.troops or {}) do
                if art.troopId == troop.troopId then print = art[face.side] end
            end
            if print then
                table.insert(faces, face)
                table.insert(prints, print)
            end
        end
    end
    if #faces == 0 then return end
    mode = mode or "advanced"
    local binding = {mode = mode, faces = faces, spots = {}}
    kit.dials = binding
    local width = math.min(1.05, 8.3 / (#faces + 1))
    local function register(i, title, art, x, hint)
        local tile = Pieces.tile(title, art, nil, width, false, i == 0 and gameColors.spiceStack or data.themeColor)
        tile.GMNotes = "dz:dial:" .. owner .. ":" .. i
        tile.Hands, tile.Snap, tile.Grid, tile.HideWhenFaceDown = false, false, false, false
        tile.Description = names[mode] .. "   /   " .. hint
        place(plan, tile, x, 0.39, seat - 1)
        local t = tile.Transform
        binding.spots[tile.GMNotes] = {t.posX, 0.7, t.posZ, t.rotY}
    end
    local step = math.min(1.54, 4.3 / math.ceil((#faces+1)/2))
    local right = math.ceil(#faces / 2)
    for i, face in ipairs(faces) do
        local x = i <= right and 3.2 + (i-1)*step or -3.2 - (i-right)*step
        local hint = "Turn or type to count these troops. Flip to clear."
        if mode == "advanced" then
            hint = "Turn or type for troops. Flip to support one more by hand. Flip the spice to return to automatic support."
        end
        register(i, face.name .. (face.side == "back" and " (back)" or ""), prints[i], x, hint)
    end
    if mode == "advanced" or mode == "gf92" then
        local hint = mode == "gf92" and "Turn to choose a bonus the dial can reach. Flip to spend zero." or
            "Turn to allocate spice for maximum strength. Flip to clear manual support."
        register(0, "Spice support", spice.front, -3.2, hint)
    end
end

function Forces.prepare(kits)
    local bindings = {}
    for _, kit in ipairs(kits) do bindings[seats[kit.seat]] = kit.dials end
    return bindings
end

function Forces.identify(object)
    local owner, i = (object.getGMNotes() or ""):match("^dz:dial:(%a+):(%d+)$")
    return owner, tonumber(i)
end

function Forces.home(object, play)
    local owner = (Forces.identify(object))
    local binding = owner and play.dials and play.dials[owner]
    if not binding then return false end
    local spot = binding.spots[object.getGMNotes()]
    if spot then
        object.setRotationSmooth({0,spot[4],0},false,true)
        object.setPositionSmooth({spot[1],spot[2],spot[3]},false,false)
    end
    return true
end

local function copy(from, n)
    local result = {}
    for i = 1,n do result[i] = from and from[i] or 0 end
    return result
end

function Forces.edit(binding, dial, index, number, step, flip)
    local faces, mode = binding.faces, binding.mode
    local counts = copy(dial.counts, #faces)
    local support = dial.manual and copy(dial.supported, #faces) or nil
    local spend = dial.spice or 0
    if index == 0 then
        support = nil
        if flip then
            if mode == "gf92" then spend = 0 end
        elseif number then
            spend = number
        else
            local choices = Dialing.choices(mode, faces, counts)
            local current = 1
            for i, value in ipairs(choices) do if value <= spend then current = i end end
            if #choices == 0 then return nil, "Choose fewer troops." end
            spend = choices[math.max(1, math.min(#choices, current + step))]
        end
    elseif not faces[index] then
        return nil, "That face cannot fight."
    elseif flip and mode == "advanced" then
        support = copy(dial.supported, #faces)
        support[index] = (support[index]+1) % (counts[index]+1)
    else
        counts[index] = flip and 0 or number or math.max(0, counts[index] + step)
        if support then support[index] = math.min(support[index], counts[index]) end
    end
    local result, reason = Dialing.calculate(mode, faces, counts, spend, support, index ~= 0)
    if not result then return nil, reason end
    -- In Play a strength adjustment belongs to the plan, even when its
    -- troop count or spice allocation changes. A bare dial has no modifier.
    local adjustment = dial.strength and (dial.value - dial.strength) or 0
    result.counts, result.manual, result.value = counts, support ~= nil, result.strength + adjustment
    return result
end

function Forces.summary(binding, dial)
    local labels = {names[binding.mode] .. "   /   Strength " .. dial.value}
    if dial.counts then
        for i, n in ipairs(dial.counts) do
            if n > 0 then
                local text = n .. " " .. binding.faces[i].name:gsub("[%[%]<>]", "")
                if dial.supported then text = text .. " (" .. dial.supported[i] .. " supported)" end
                labels[#labels+1] = text
            end
        end
        if binding.mode ~= "basic" then labels[#labels+1] = dial.spice .. " spice" end
        if dial.bonus > 0 then labels[#labels+1] = "+" .. dial.bonus .. " bonus" end
        if dial.manual then labels[#labels+1] = "Manual support" end
        if dial.value ~= dial.strength then labels[#labels+1] = "Adjusted from " .. dial.strength end
    end
    return table.concat(labels,"   /   ")
end

-- Keep the printed values on the pieces, private to the seat that owns them.
function Forces.show(owner, dial)
    for _, piece in ipairs(getObjects()) do
        local color, i = Forces.identify(piece)
        if color == owner and i then
            local value = ""
            if dial and dial.counts then
                value = tostring(i == 0 and dial.spice or dial.counts[i])
                if i > 0 and dial.supported then value = value .. " / " .. dial.supported[i] end
            end
            piece.UI.setXml(value == "" and "" or string.format(
                '<Text position="0 125 -10" rotation="0 0 180" visibility="%s" width="360" height="100" fontSize="66" fontStyle="Bold" color="#FFEBB9" outline="#12232B" outlineSize="4 4" raycastTarget="false">%s</Text>',
                owner, value))
        end
    end
end

return Forces
