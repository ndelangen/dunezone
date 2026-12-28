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
        Nickname = kit.variant.name .. " / " .. (kit.variant.variantName or "Original"),
        Description = "Drop your faction token here for your sheet or your Rules book for this step.\n"
            .. (leader and leader.name .. "\n" or "") .. (def.data.rules.startText or ""),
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

function Shield.read(play, seat, token, color)
    if not play.order then return end
    local scale = Tabletop.scale(play.count)
    local p, center = token.getPosition(), Tabletop.station(play.count, seat, 0, 5.15)
    if (p.x - center.x)^2 + (p.z - center.z)^2 > (2.05 * scale)^2 then return end
    local row = nil
    for _, entry in ipairs(play.order) do
        if entry.seat == seat then row = entry break end
    end
    if not row then return end
    local tag = "dz:shield:" .. seat
    for _, piece in ipairs(getObjects()) do
        if piece.getGMNotes() == tag then
            -- Older saves carry the variant ID only in the shield texture.
            if not row.id then
                local mesh = piece.getData().CustomMesh
                row.id = mesh and (mesh.DiffuseURL or ""):match("/shields/([a-z0-9]+)%.png")
            end
            local key = "shield:" .. seat
            if not Sheets.close(key) then
                -- Rest the sheet inside the folded wings, clear of the leader row.
                local at = Tabletop.station(play.count, seat, 0, 4.17)
                Sheets.show(key, row, color, {
                    at = {at.x, 0.51 + 1.99 * scale, at.z}, scale = 0.925 * scale,
                    yaw = 180 - (seat - 1) * 360 / play.count, pitch = 76
                })
            end
            return true
        end
    end
end

return Shield
