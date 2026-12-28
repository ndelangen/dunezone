local Terrain = {}
local pending = {}

-- Models from media/vector share a 100-unit square and an origin at its corner.
local function mount(base, decal, key, outline)
    if pending[key] then return end
    pending[key] = true
    local size = decal.size + (outline and 0.079 or 0)
    local a = math.rad(decal.rotation)
    local x = decal.center[1] - size * (math.cos(a) + math.sin(a)) / 2
    local z = decal.center[2] - size * (math.cos(a) - math.sin(a)) / 2
    local function fit(piece)
        pending[key] = nil
        if not base or base.isDestroyed() then return piece.destruct() end
        local p = base.getPosition()
        piece.setPosition({p.x + x, p.y + (outline and 0.051 or 0.059), p.z + z})
        base.addAttachment(piece)
    end
    local piece = spawnObjectData({data = {
        Name = "Custom_Model", GMNotes = key, Locked = true, Hands = false, Tooltip = false,
        Sticky = false, DragSelectable = false,
        ColorDiffuse = Pieces.tint(outline and "#FFFED8" or "#1A0B00"),
        -- Recess the decal collider so troops rest on the terrain.
        CustomMesh = {MeshURL = Pieces.model(decal.model), TypeIndex = 4,
            ColliderURL = Pieces.model("/obj/copperplate/collider.obj"),
            MaterialIndex = 3, Convex = false, CastShadows = false},
        Transform = {posX = 0, posY = -2, posZ = 0, rotX = 0, rotY = 180 + decal.rotation, rotZ = 0,
            scaleX = size / 100, scaleY = outline and 0.0008 or 0.0014, scaleZ = size / 100}
    }, callback_function = fit})
    piece.interactable = false
end

local function color(hex)
    if #hex == 4 then hex = hex:gsub("%x", "%0%0") end
    return Pieces.tint(hex)
end

function Terrain.paint(object, play)
    local index = tonumber((object.getGMNotes() or ""):match("^dz:terrain:(%d+)$"))
    if not index then return end
    object.tooltip = play.hideNames == true
    local face = play.details and play.details[index]
    if not face then return end
    local lines = {}
    local function stroke(paths, ink, width, height)
        if width <= 0 then return end
        for _, path in ipairs(paths) do
            local points, prev = {}, nil
            for _, p in ipairs(path) do
                if not prev or prev[1] ~= p[1] or prev[2] ~= p[2] then
                    points[#points + 1] = {p[1], height, p[2]}
                    prev = p
                end
            end
            if #points > 1 then
                lines[#lines + 1] = {points = points, color = color(ink), thickness = width}
            end
        end
    end
    -- The mesh top is at 0.05. Keep the three layers coplanar with the territory.
    if face.band then stroke(face.band.tracks, face.band.color, 0.34, 0.053) end
    if face.inset then stroke(face.inset.tracks, face.inset.color, face.inset.width, 0.056) end
    stroke(face.boundaries, "#150A04", face.width, 0.059)
    object.setVectorLines(lines)

    if #face.decals == 0 then return end
    local attached = {}
    for _, piece in ipairs(object.getAttachments() or {}) do
        if piece.gm_notes then attached[piece.gm_notes] = true end
    end
    for i, decal in ipairs(face.decals) do
        local key = "dz:decal:" .. index .. ":" .. i
        if decal.outline and not attached[key .. ":rim"] then mount(object, decal, key .. ":rim", true) end
        if not attached[key] then mount(object, decal, key, false) end
    end
end

return Terrain
