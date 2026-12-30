local Forces = {}

local names = {basic = "Basic", advanced = "Advanced", gf92 = "GF9 2.0", kiss = "KISS"}

local function faceName(face)
    -- Locale-dependent character classes can strip a byte from an accented name.
    local name = face.name:gsub("[%[%]<>]", ""):gsub("[%z\001-\031\127]", " "):gsub(" +", " "):match("^ *(.-) *$")
    if name == "" then name = "Troops" end
    return name .. (face.side == "back" and " (back)" or "")
end

local function adjustable(binding, face)
    return binding.mode == "advanced" and binding.canSupport ~= false
        and (face.supportCost ~= 0 or face.strength ~= face.supportedStrength)
end

local function description(binding, i)
    local mode = names[binding.mode] .. "   /   "
    if i == 0 then
        local hint = binding.mode == "gf92" and "Flip to spend zero." or "Flip for automatic support."
        return mode .. "Click or press E to spend more. Q spends less. Type a cost to set it. " .. hint
    end
    local hint = mode .. "Click or press E to add one. Q removes one. Type a troop count to set it. "
    if not adjustable(binding, binding.faces[i]) then return hint .. "Flip to clear." end
    return hint .. "Flip to support one more. " .. (binding.spiceDisc ~= false
        and "Flip the spice dial for automatic support." or "Clear all troops for automatic support.")
end

-- Each column is one fixture. Its sockets sit directly under the actual
-- troop and spice tiles so the printed faces stay usable at every seat.
local function mount(owner, column, rows, width)
    local root = "https://dune.zone/obj/wheel/mount-" .. rows
    local function layer(suffix, ink)
        return {
            Name = "Custom_Model", Locked = true, Hands = false, Tooltip = false,
            DragSelectable = false, Sticky = false, Snap = false, Grid = false,
            ColorDiffuse = Pieces.tint(ink),
            Transform = {rotX = 0, rotY = 0, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1},
            CustomMesh = {
                MeshURL = root .. suffix .. ".obj" .. mediaVersion,
                ColliderURL = root .. "-collider.obj" .. mediaVersion, Convex = true,
                TypeIndex = 0, MaterialIndex = 3, CastShadows = false,
                CustomShader = {SpecularIntensity = 0.13, SpecularSharpness = 3, FresnelStrength = 0}
            }
        }
    end
    local base = layer("", "#24232A")
    base.GMNotes = "dz:mount:" .. owner .. ":" .. column
    base.ChildObjects = {layer("-brass", "#B4935C")}
    base.Transform.scaleX, base.Transform.scaleY, base.Transform.scaleZ = width, width, width
    return base
end

-- Fill down from the top, then start a new column to the left. The last
-- column stays centred on the wheel, including when it holds just one tile.
function Forces.position(index, count, seatCount)
    local columns = math.ceil(count / 3)
    local column, row = math.floor((index - 1) / 3), (index - 1) % 3
    local rows = math.min(3, count - column * 3)
    local width = math.min(.60, 2.8 / columns)
    local x = Tabletop.wheelX(seatCount) - 2.20 - (.75 + column * 1.67) * width
    local z = Tabletop.wheelZ + ((rows - 1) / 2 - row) * 1.46 * width
    return x, z, width
end

-- These little copies of the actual troop faces belong to the wheel. The troops
-- on the map stay where the players put them until they resolve their battle.
function Forces.plan(plan, kit, place, mode, spice, printed)
    local seat, data = kit.seat, kit.definition.data
    local owner, faces, prints = seats[seat], {}, {}
    mode = mode or "advanced"
    local canSupport, spiceDisc = false, false
    for _, group in ipairs(printed) do
        local troop = data.troops[group.index]
        for _, face in ipairs(troop.faces or {}) do
            local art = group.art[face.side]
            if art then
                -- A printed front and back spend the same supply, even if their names differ.
                faces[#faces+1] = {
                    troop = group.index, limit = troop.count, name = face.name, side = face.side,
                    strength = face.strength, supportedStrength = face.supportedStrength, supportCost = face.supportCost
                }
                table.insert(prints, art)
                if mode == "advanced" and face.supportedStrength ~= face.strength then canSupport = true end
                if (face.supportCost or 1) > 0 and
                    (mode == "gf92" or mode == "advanced" and face.supportedStrength > face.strength) then
                    spiceDisc = true
                end
            end
        end
    end
    if #faces == 0 then
        kit.dials = nil
        return
    end
    local binding = {mode = mode, faces = faces, spots = {}, canSupport = canSupport, spiceDisc = spiceDisc}
    kit.dials = binding
    local count = #faces + (spiceDisc and 1 or 0)
    local function register(i, title, art)
        local index = i == 0 and count or i
        local x, z, width = Forces.position(index, count, #seats)
        if (index-1) % 3 == 0 then
            local base = mount(owner, math.ceil(index/3), math.min(count-index+1, 3), width)
            place(plan, base, x, Tabletop.wheelZ, seat - 1)
        end
        local tile = Pieces.tile(title, art, nil, width, false, i == 0 and gameColors.spiceStack or data.themeColor)
        tile.Transform.scaleY = width
        tile.GMNotes = "dz:dial:" .. owner .. ":" .. i
        tile.Hands, tile.Snap, tile.Grid, tile.HideWhenFaceDown = false, false, false, false
        tile.Description = description(binding, i)
        place(plan, tile, x, z, seat - 1)
        local t = tile.Transform
        binding.spots[tile.GMNotes] = {t.posX, 0.7, t.posZ, t.rotY}
    end
    for i, face in ipairs(faces) do
        register(i, faceName(face), prints[i])
    end
    if spiceDisc then
        register(0, "Spice support", spice.front)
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

-- Older tables have loose dials with drag instructions. Restyle them in place.
function Forces.bind(object, play)
    local owner, i = Forces.identify(object)
    local binding = owner and play.dials and play.dials[owner]
    if not binding or (i ~= 0 and not binding.faces[i]) then return end
    object.setDescription(description(binding, i))
    object.setVectorLines({})
end

function Forces.home(object, play)
    local owner = (Forces.identify(object))
    local binding = owner and play.dials and play.dials[owner]
    if not binding then return false end
    local spot = binding.spots[object.getGMNotes()]
    if spot then
        Motion.home(object, {spot[1], spot[2], spot[3]}, {0, spot[4], 0})
    end
    return true
end

local function copy(from, n)
    local result = {}
    for i = 1,n do result[i] = from and from[i] or 0 end
    return result
end

local function availableTroops(faces, counts, index)
    local face = faces[index]
    if not face.limit then return end -- Old saves predate the troop limits.
    for i, other in ipairs(faces) do
        if i ~= index and other.troop == face.troop then return face.limit - counts[i] end
    end
    return face.limit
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
    elseif flip and adjustable(binding, faces[index]) then
        support = copy(dial.supported, #faces)
        support[index] = (support[index]+1) % (counts[index]+1)
    else
        counts[index] = flip and 0 or number or math.max(0, counts[index] + step)
        local limit = availableTroops(faces, counts, index)
        if limit and counts[index] > limit then
            local shared = limit < faces[index].limit and " Both faces share the same troops." or ""
            return nil, "You can dial up to " .. limit .. " on this face." .. shared
                .. " For exceptions, turn the wheel or type a strength on it."
        end
        if support then support[index] = math.min(support[index], counts[index]) end
    end
    if support and binding.spiceDisc == false then
        local empty = true
        for _, n in ipairs(counts) do if n > 0 then empty = false break end end
        if empty then support = nil end
    end
    local result, reason = Dialing.calculate(mode, faces, counts, spend, support, index ~= 0)
    if not result then return nil, reason end
    -- In Play a strength adjustment belongs to the plan, even when its
    -- troop count or spice allocation changes. A bare dial has no modifier.
    local adjustment = dial.strength and (dial.value - dial.strength) or 0
    result.counts, result.manual, result.value = counts, support ~= nil, result.strength + adjustment
    return result
end

function Forces.support(binding, dial, index)
    if not dial.supported then return end
    local face = binding and binding.faces[index]
    if face and not adjustable(binding, face) then return end
    return dial.supported[index]
end

function Forces.strength(n)
    if math.abs(n) % 1 ~= .5 then return tostring(n) end
    local whole = math.floor(math.abs(n))
    return (n < 0 and "-" or "") .. (whole > 0 and whole or "") .. "½"
end

function Forces.summary(binding, dial)
    local labels = {names[binding.mode] .. "   /   Strength " .. Forces.strength(dial.value)}
    if dial.counts then
        for i, n in ipairs(dial.counts) do
            if n > 0 then
                local text = n .. " " .. faceName(binding.faces[i])
                local support = Forces.support(binding, dial, i)
                if support then text = text .. " (" .. support .. " supported)" end
                labels[#labels+1] = text
            end
        end
        if binding.mode ~= "basic" then labels[#labels+1] = dial.spice .. " spice" end
        if dial.bonus > 0 then labels[#labels+1] = "+" .. dial.bonus .. " bonus" end
        if dial.manual then labels[#labels+1] = "Manual support" end
        if dial.value ~= dial.strength then labels[#labels+1] = "Adjusted from " .. Forces.strength(dial.strength) end
    end
    return table.concat(labels,"   /   ")
end

return Forces
