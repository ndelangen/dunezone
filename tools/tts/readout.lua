local Readout = {}
local mounted = {}

-- Small copies of the committed troop faces sit in relief above the wordmark.
-- They only exist after both plans open. Reset never touches the faction crest.
function Readout.clear(wheel)
    mounted[wheel.getGUID()] = nil
    local pieces = wheel.getAttachments()
    for i = #pieces, 1, -1 do
        local part = pieces[i]
        if (part.gm_notes or ""):match("^dz:readout:") then
            local tile = wheel.removeAttachment(part.index)
            if tile then tile.destruct() end
        end
    end
end

local function attach(wheel, dial, data, tag, x, y)
    local scale = wheel.getScale().x
    local radius = 0.46 * scale / 2
    local id = wheel.getGUID()
    local function fit(tile)
        if wheel.isDestroyed() or mounted[id] ~= dial then return tile.destruct() end
        local point = wheel.positionToWorld({-x/100, -0.177, y/100})
        tile.setPosition(point)
        local turn = wheel.getRotation()
        tile.setRotation({0, turn.y + 180, 180 - turn.z})
        wheel.addAttachment(tile)
    end
    local tile = spawnObjectData({data = {
        Name = "Custom_Tile", GMNotes = tag, Locked = true, Hands = false, Tooltip = false,
        Sticky = false, Snap = false, Grid = false, DragSelectable = false,
        ColorDiffuse = data.ColorDiffuse, CustomImage = data.CustomImage,
        Transform = {posX = 0, posY = -2, posZ = 0, rotX = 0, rotY = 180, rotZ = 0,
            scaleX = radius, scaleY = 0.42 * scale, scaleZ = radius}
    }, callback_function = fit})
    if not tile.isDestroyed() then tile.interactable = false end
end

-- The web wheel uses a vertical column to the left of the leader well.
-- Four 46-unit discs fit edge to edge between the wordmark and the rim.
local function slot(i, count)
    if count == 4 then return -152, 25 - (i-1)*46 end
    return -152, (count == 3 and 23 or 0) - (i-1)*51
end

local function mount(wheel, owner, dial, groups)
    local id = wheel.getGUID()
    if mounted[id] == dial then return end
    mounted[id] = dial
    local existing, faces = {}, {}
    for _, part in ipairs(wheel.getAttachments()) do
        existing[part.gm_notes or ""] = true
    end
    for _, o in ipairs(getObjects()) do
        local color, index = Forces.identify(o)
        if color == owner then faces[index] = o end
    end
    for i, index in ipairs(groups) do
        local tag = "dz:readout:" .. owner .. ":" .. index
        if not existing[tag] and faces[index] then
            local face = faces[index].getData()
            if face.CustomImage then attach(wheel, dial, face, tag, slot(i, #groups)) end
        end
    end
end

function Readout.print(wheel, owner, dial, binding, text, preview)
    local groups, total = {}, 0
    for i, count in ipairs(dial.counts or {}) do
        if count > 0 then groups[#groups + 1], total = i, total + count end
    end
    -- Very large homebrew plans keep the full breakdown in the wheel tooltip.
    if #groups > 4 then
        local label = total .. " troops"
        return text(-97, 0, label, math.min(62, math.floor(515 / #label)))
    end
    if #groups == 0 then return "" end
    if dial.revealed then mount(wheel, owner, dial, groups) end
    local lines = {}
    for i, index in ipairs(groups) do
        local x, y = slot(i, #groups)
        if not dial.revealed then lines[#lines+1] = preview(owner, index, x, y) end
        local count = tostring(dial.counts[index])
        local support = Forces.support(binding, dial, index)
        lines[#lines+1] = text(x + 43, y, count, math.min(89, math.floor(136 / #count)))
        if support then
            local fraction = support .. "/" .. count
            local compact = #groups == 4
            lines[#lines+1] = text(-64, compact and y or y + 11, fraction, math.min(62, math.floor(225 / #fraction)))
            if not compact then lines[#lines+1] = text(-64, y - 12, "supported", 34) end
        end
    end
    return table.concat(lines)
end

return Readout
