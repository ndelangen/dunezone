local Inlay = {}
local current = {}

-- Keep dark crests legible on charcoal and bright ones quieter than the pieces.
local function felt(hex)
    local ink = Pieces.tint(hex)
    local gain = 0.14 / math.max(0.17, ink.r, ink.g, ink.b)
    return {r = 0.108 + gain * ink.r, g = 0.114 + gain * ink.g, b = 0.127 + gain * ink.b, a = 1}
end

local function emblem(row)
    local path = row and row.emblemObj
    if type(path) ~= "string" then return end
    local group = path:match("^/obj/(%a+)/[%w_%-]+%.obj$")
    if group == "emblem" or group == "generic" then return path end
end

function Inlay.prepare(kits)
    local marks = {}
    for _, kit in ipairs(kits) do
        local path = emblem(kit.definition) or emblem(kit.variant)
        if path then
            marks[#marks + 1] = {
                seat = kit.seat, emblemObj = path, color = kit.definition.data.themeColor or kit.variant.color,
            }
        end
    end
    return marks
end

function Inlay.model(row, size)
    local path = emblem(row)
    if not path then return end
    return {
        Name = "Custom_Model", Locked = true, DragSelectable = false,
        Hands = false, Snap = false, Sticky = false, Grid = false, Tooltip = false,
        ColorDiffuse = felt(row.color),
        CustomMesh = {
            MeshURL = Pieces.model(path), ColliderURL = Pieces.model("/obj/copperplate/collider.obj"),
            Convex = false, MaterialIndex = 3, TypeIndex = 4, CastShadows = false,
            CustomShader = {SpecularIntensity = 0, SpecularSharpness = 2, FresnelStrength = 0},
        },
        Transform = {
            posX = -size/2, posY = 0, posZ = -size/2, rotX = 0, rotY = 180, rotZ = 0,
            scaleX = size/100, scaleY = 0.0018, scaleZ = size/100,
        },
    }
end

function Inlay.set(seat, row)
    local count = #seats
    local path = seats[seat] and emblem(row)
    local tag = path and ("dz:inlay:" .. seat .. ":" .. count .. ":" .. path .. sceneryVersion)
    local old = current[seat]
    if old and not old.isDestroyed() then
        if old.getGMNotes() == tag then
            old.interactable = false
            old.setColorTint(felt(row.color))
            return
        end
        old.destruct()
    end
    current[seat] = nil
    if not path then return end

    -- Dune Zone exports a ten-unit relief with the origin at the lower left.
    -- Its face sits between the felt at 0.5 and the privacy zone at 0.51.
    local size = 7.6
    local origin = Tabletop.station(count, seat, -size / 2, -size / 2)
    local data = Inlay.model(row, size * Tabletop.scale(count))
    local t = data.Transform
    data.GMNotes = tag
    t.posX, t.posY, t.posZ = origin.x, 0.49, origin.z
    t.rotY = (180 - (seat - 1) * 360 / count) % 360
    local mark = spawnObjectData({data=data})
    mark.interactable = false
    current[seat] = mark
end

-- A saved game may contain some or all of the marks. Reuse an exact match.
local function collect(keep)
    current = {}
    for _, object in ipairs(getObjects()) do
        local seat = tonumber(object.getGMNotes():match("^dz:inlay:(%d+):"))
        if seat then
            if keep[seat] and not current[seat] then current[seat] = object
            else object.destruct() end
        end
    end
end

function Inlay.clear()
    collect({})
end

function Inlay.start(play)
    local keep = {}
    for _, row in ipairs(play.inlays or {}) do keep[row.seat] = row end
    collect(keep)
    for seat, row in pairs(keep) do Inlay.set(seat, row) end
end

return Inlay
