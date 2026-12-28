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

function Medal.control(symbolPath, diameter, color, ink)
    local path = (symbolPath:gsub("^/vector/", "/obj/"):gsub("%.svg$", ".obj"))
    local radius = diameter / 2
    local base = part("/obj/medal/face.obj", Pieces.tint(color), {
        rotX = 0, rotY = 0, rotZ = 0, scaleX = radius, scaleY = 1, scaleZ = radius
    })
    -- Child coordinates are local to the two-inch blank. TTS mirrors OBJ X.
    -- The emblem's 100-unit square fits inside the groove even at its corners.
    -- Its tiny collider sits inside the blank so the relief cannot catch a neighbour.
    local emblem = part(path, Pieces.tint(ink), {
        posX = -0.62, posY = 0.114, posZ = -0.62, rotX = 0, rotY = 180, rotZ = 0,
        scaleX = 0.0124, scaleY = 0.0034, scaleZ = 0.0124
    })
    emblem.Tooltip = false
    base.ChildObjects = {emblem}
    return base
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
