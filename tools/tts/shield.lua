local Shield = {}
local shieldRoot = api

function Shield.plan(plan, kit, place)
    local def = kit.definition
    local id = kit.variant.id
    if not def.token or not id:match("^[a-z0-9]+$") or #id ~= 32 then return end
    local model = shieldRoot .. "shield.obj" .. mediaVersion
    local front = shieldRoot .. "shields/" .. id .. ".png"
    if shieldRoot == api then
        -- TTS caches by URL. The shield depends on the name and portrait as well as the token.
        local revision = def.shieldRevision
        if type(revision) ~= "string" or #revision ~= 64 or not revision:match("^[0-9a-f]+$") then return end
        front = front .. "?v=" .. revision
    end
    local leader = def.data.hero
    local shield = {
        Name = "Custom_Model", GMNotes = "dz:shield:" .. kit.seat,
        Nickname = kit.variant.name .. " / " .. kit.variant.variantName,
        Description = (leader and leader.name .. "\n" or "") .. (def.data.rules.startText or ""),
        IgnoreFoW = true, Hands = false, Snap = false, Grid = false, Locked = true, Sticky = false, DragSelectable = false,
        Transform = {rotX = 0, rotY = 0, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1},
        CustomMesh = {
            MeshURL = model, DiffuseURL = front, ColliderURL = model,
            MaterialIndex = 3, TypeIndex = 4, CastShadows = true, Convex = false,
            CustomShader = {SpecularIntensity = 0.06, SpecularSharpness = 3, FresnelStrength = 0}
        }
    }
    place(plan, shield, 0, 5.75, kit.seat - 1)
end

return Shield
