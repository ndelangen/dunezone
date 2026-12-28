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

local function attach(wheel, dial, data, tag, x, size)
    local scale = wheel.getScale().x
    local radius = size * scale / 2
    local id = wheel.getGUID()
    local function fit(tile)
        if wheel.isDestroyed() or mounted[id] ~= dial then return tile.destruct() end
        local point = wheel.positionToWorld({-x/100, -0.177, 0.70})
        tile.setPosition(point)
        tile.setRotation({0, wheel.getRotation().y + 180, 0})
        wheel.addAttachment(tile)
    end
    spawnObjectData({data = {
        Name = "Custom_Tile", GMNotes = tag, Locked = true, Hands = false, Tooltip = false,
        Sticky = false, Snap = false, Grid = false, DragSelectable = false,
        ColorDiffuse = data.ColorDiffuse, CustomImage = data.CustomImage,
        Transform = {posX = 0, posY = -2, posZ = 0, rotX = 0, rotY = 180, rotZ = 0,
            scaleX = radius, scaleY = 0.42 * scale, scaleZ = radius}
    }, callback_function = fit})
end

local function mount(wheel, owner, dial, groups, step)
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
            local x = (2*i - #groups - 1) * step / 2 - 27
            local size = dial.supported and 0.46 or 0.52
            if face.CustomImage then attach(wheel, dial, face, tag, x, size) end
        end
    end
end

function Readout.print(wheel, owner, dial, binding, text)
    local groups, total = {}, 0
    for i, count in ipairs(dial.counts or {}) do
        if count > 0 then groups[#groups + 1], total = i, total + count end
    end
    -- Very large homebrew plans keep the full breakdown in the wheel tooltip.
    if #groups > 3 then return text(0, 51, total .. " troops", 76) end
    if #groups == 0 then return "" end
    local step = #groups < 3 and 142 or 105
    mount(wheel, owner, dial, groups, step)
    local lines = {}
    for i, index in ipairs(groups) do
        local x = (2*i - #groups - 1) * step / 2 + 28
        local count = tostring(dial.counts[index])
        local support = Forces.support(binding, dial, index)
        lines[#lines+1] = text(x, 70, count, #count > 2 and 59 or 88)
        if support then
            lines[#lines+1] = text(x - 28, 35, support .. " supported", #groups == 3 and 33 or 37)
        end
    end
    return table.concat(lines)
end

return Readout
