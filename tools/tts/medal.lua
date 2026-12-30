local Medal = {}
local collider = "/obj/medal/collider.obj"

local function part(mesh, color, pose)
    return {
        Name = "Custom_Model", Transform = pose, ColorDiffuse = color, Hands = false,
        Sticky = false, Snap = false, Grid = false, HideWhenFaceDown = false,
        CustomMesh = {
            MeshURL = Pieces.model(mesh), ColliderURL = Pieces.model(collider),
            TypeIndex = 0, MaterialIndex = 3, Convex = true, CastShadows = true,
            CustomShader = {SpecularIntensity = 0.055, SpecularSharpness = 3, FresnelStrength = 0}
        }
    }
end

local function blank(diameter, color)
    local radius = diameter / 2
    return part("/obj/medal/face.obj", Pieces.tint(color), {
        rotX = 0, rotY = 0, rotZ = 0, scaleX = radius, scaleY = 1, scaleZ = radius
    })
end

-- TTS mirrors OBJ X. Centre the original 100-unit canvas, keeping the
-- offsets of asymmetric artwork such as the left and right stars.
local function relief(path, ink, radius, height, thickness)
    local emblem = part(path, Pieces.tint(ink), {
        posX = -radius, posY = height, posZ = -radius, rotX = 0, rotY = 180, rotZ = 0,
        scaleX = radius / 50, scaleY = thickness, scaleZ = radius / 50
    })
    emblem.Tooltip = false
    return emblem
end

function Medal.control(symbolPath, diameter, color, ink)
    local base = blank(diameter, color)
    local path = (symbolPath:gsub("^/vector/", "/obj/"):gsub("%.svg$", ".obj"))
    base.ChildObjects = {relief(path, ink, 0.62, 0.114, 0.0034)}
    return base
end

-- An invisible, shallow collider keeps the normal turn and flip gestures.
-- Only the flat symbol shows on the drafting surface.
function Medal.mark(symbolPath, diameter, ink)
    local base = Medal.control(symbolPath, diameter, "#000000", ink)
    base.ColorDiffuse.a = 0
    base.Transform.scaleY = .22
    base.CustomMesh.CastShadows = false
    local symbol = base.ChildObjects[1]
    symbol.CustomMesh.CastShadows = false
    symbol.CustomMesh.CustomShader.SpecularIntensity = 0
    return base
end

-- The tray texture paints both the bed and its bevel. A neutral tint keeps
-- the rim the same colour as the rest of the Tanks.
Medal.segmentTint = Pieces.tint("#FFFFFF")

local function segment(profile, path, radius, back)
    local token = part("/obj/vats/" .. profile .. ".obj", Medal.segmentTint, {
        rotX = 0, rotY = 0, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1
    })
    local mesh = token.CustomMesh
    mesh.ColliderURL = Pieces.model("/obj/vats/" .. profile .. "-collider.obj")
    mesh.DiffuseURL = "https://dune.zone/obj/wells/tray.png" .. mediaVersion
    mesh.CustomShader.SpecularIntensity = 0
    local mark
    if path then
        mark = relief(path, rimTints.brass, radius, 0.006, 0.002)
    else
        -- Homebrew backs without a matching vector keep their published print.
        mark = part("/obj/cases/reserve.obj", Medal.segmentTint, {
            posX=0, posY=0.009, posZ=0, rotX=0, rotY=0, rotZ=0,
            scaleX=radius, scaleY=0.010, scaleZ=radius
        })
        mark.CustomMesh.DiffuseURL = back
        mark.Tooltip = false
    end
    mark.DragSelectable = false
    local art = mark.CustomMesh
    art.ColliderURL = Pieces.model("/obj/copperplate/collider.obj")
    art.Convex, art.TypeIndex, art.CastShadows = false, 4, false
    art.CustomShader.SpecularIntensity, art.CustomShader.SpecularSharpness = 0, 2
    token.ChildObjects = {mark}
    return token
end

function Medal.revival()
    return segment("revival", "/obj/icon/revival_standalone.obj", 1.046)
end

function Medal.drawSlot(path, radius)
    local tile = segment("draw", path, radius)
    tile.Locked, tile.DragSelectable, tile.Tooltip = true, false, false
    tile.CustomMesh.CastShadows = false
    tile.ChildObjects[1].ColorDiffuse = Pieces.tint(rimTints.bevel)
    return tile
end

function Medal.case(profile, path, radius, contents, back)
    local tile = segment(profile, path, radius, back)
    tile.Name, tile.Locked, tile.DragSelectable = "Custom_Model_Bag", true, false
    tile.CustomMesh.TypeIndex, tile.CustomMesh.CastShadows = 6, false
    tile.ContainedObjects, tile.Bag = contents, {Order = 1}
    return tile
end

-- The plate's local axes follow its seat. Its level top is 0.125 units
-- above the origin, regardless of the scale used for this table.
function Medal.snap(plate, tag, yaw)
    local points = {}
    for _, point in ipairs(plate.getSnapPoints() or {}) do
        local tags = point.tags or {}
        local old = #tags == 1 and tags[1]:lower() or ""
        if old ~= "dz:snap:spice" and not old:match("^dz:payment:") and not old:match("^dz:snap:alliance:") then
            points[#points+1] = point
        end
    end
    points[#points+1] = {tags={tag}, position={0, 0.125, 0}, rotation={0, yaw, 0}, rotation_snap=true}
    plate.setSnapPoints(points)
end

function Medal.reserve(troop, diameter)
    local radius = diameter / 2
    local plate = part("/obj/medal/reserve.obj", Pieces.tint(wellTints.bed), {
        rotX = 0, rotY = 0, rotZ = 0, scaleX = radius, scaleY = 0.32, scaleZ = radius
    })
    plate.CustomMesh.CustomShader.SpecularIntensity = 0
    plate.CustomMesh.CastShadows = false
    plate.ChildObjects = {}
    local function inset(layer)
        -- Only the flat bed supports the stack. The trim and artwork are inert.
        layer.CustomMesh.ColliderURL = Pieces.model("/obj/copperplate/collider.obj")
        layer.CustomMesh.CustomShader.SpecularIntensity = 0
        layer.CustomMesh.CastShadows = false
        layer.Tooltip = false
        plate.ChildObjects[#plate.ChildObjects + 1] = layer
    end
    inset(part("/obj/medal/reserve-inlay.obj", Pieces.tint(wellTints.inlay), {
        posX = 0, posY = 0, posZ = 0, rotX = 0, rotY = 0, rotZ = 0,
        scaleX = 0.01, scaleY = 0.01, scaleZ = 0.01
    }))
    local vector = type(troop.vector) == "string" and troop.vector:match("^/obj/[%a_]+/[%w_%-]+%.obj$")
    if not vector then return plate end

    -- Preserve Troop.tsx's 73% figure and the modifier's offset on one canvas.
    local canvas = 0.79
    inset(relief(vector, wellTints.ink, canvas * 0.73, 0.01, 0.0034))
    local star = type(troop.star) == "string" and troop.star:match("^/obj/troop_modifier/([%w_%-]+%.obj)$")
    if not star then return plate end
    local hue = type(troop.hue) == "string" and troop.hue:match("^#%x%x%x%x%x%x$") or "#f6f4cc"
    local fill = Pieces.tint(hue)
    local outline = fill.r*0.21 + fill.g*0.72 + fill.b*0.07 < 0.45 and "#f6f4cc" or "#110f0b"
    inset(relief("/obj/outline/troop_modifier-" .. star, outline, canvas, 0.065, 0.001))
    inset(relief(troop.star, hue, canvas, 0.077, 0.003))
    return plate
end

function Medal.crest(row, diameter, selected)
    local name = row.name .. " / " .. (row.variantName or "Original")
    local data = Pieces.tile(name, row.token, nil, diameter, false, row.color)
    data.CustomImage.CustomTile.Thickness = 0.25
    data.HideWhenFaceDown = false
    if selected then
        data.AttachedVectorLines = {Pieces.trim(1.014, 0.134, 0.085, Pieces.tint("#F5C47C"))}
    end
    return data
end

return Medal
