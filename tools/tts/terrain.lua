local Terrain = {}
local pending = {}
local sweep = {}

-- A fresh deal starts at the pole and works clockwise. Queued models wait
-- beneath the table. The save keeps their destinations, never a timer.
function Terrain.plan(board, skin)
    local parts = Pieces.landscape(board, skin)
    if not Time or not Time.time or not board.details then return parts end
    sweep = {details = board.details}
    local order = {}
    for i, piece in ipairs(parts) do
        local t, face = piece.Transform, board.details[i]
        local angle = math.atan2(t.posX, t.posZ) % (2 * math.pi)
        if board.territories[i].type == "polar" then angle = -1 end
        order[i] = {piece = piece, face = face, angle = angle}
        face.landing = {x = t.posX, y = t.posY, z = t.posZ, tint = piece.ColorDiffuse or Pieces.tint("#FFFFFF")}
        t.posY = 0.25
    end
    table.sort(order, function(a, b) return a.angle < b.angle end)
    for rank, item in ipairs(order) do
        parts[rank] = item.piece
        local fraction = (rank - 1) / math.max(1, #parts - 1)
        item.face.landing.fraction = fraction
        sweep[item.face] = {at = 0.92 * fraction}
    end
    return parts
end

-- Saves made before the opening track have fully seated terrain. Recover
-- destinations from the covered models, including any homebrew colours.
local function recover(play)
    local order = {}
    for _, piece in ipairs(getObjects()) do
        local index = tonumber((piece.getGMNotes() or ""):match("^dz:terrain:(%d+)$"))
        local face = index and play.details[index]
        if face then
            local p = piece.getPosition()
            local y = p.y < 0 and p.y + (p.y < -3 and 5 or 1) or p.y
            local ink = piece.getData().ColorDiffuse or Pieces.tint("#FFFFFF")
            local angle = math.atan2(p.x, p.z) % (2 * math.pi)
            if p.x*p.x + p.z*p.z < 1 then angle = -1 end
            face.landing = face.landing or {x=p.x, y=y, z=p.z, tint=ink}
            order[#order+1] = {angle=angle, landing=face.landing}
        end
    end
    table.sort(order, function(a,b) return a.angle < b.angle end)
    for i, item in ipairs(order) do item.landing.fraction = (i-1)/math.max(1,#order-1) end
end

-- All territory models are ready by troop placement. Start one six-second
-- sweep from the pole, even if the table was saved during the traitor deal.
-- Only a still-covered table calls this. A save mid-reveal settles directly.
function Terrain.reveal(play)
    if not Time or not Time.time or not play.details then return end
    if play.details[1] and not play.details[1].landing then recover(play) end
    local flights = {details = play.details, start = Time.time, duration = 1, total = 6}
    for _, face in ipairs(play.details) do
        local target = face.landing
        if target and target.fraction then
            flights[face] = {at = target.fraction * (flights.total - flights.duration)}
        end
    end
    if not flights[play.details[1]] then return end
    sweep = flights
    return flights.total
end

-- A save made mid-flight has the destination but no live sweep. Restore
-- the piece at once, including its original color for custom skins.
local function arrive(object, face, play)
    local target = face.landing
    local flight = sweep[face]
    if flight and flight.finish then return end
    local function settle()
        if not face.landing then return end
        face.landing = nil
        if flight then flight.finish = nil end
        if object.isDestroyed() then return end
        object.setInvisibleTo({})
        object.setPosition({target.x, target.y, target.z})
        object.setRotation({0, 0, 0})
        object.setColorTint(target.tint)
        Terrain.paint(object, play)
    end
    if not flight then return settle() end
    sweep.start = sweep.start or Time.time
    local elapsed = Time.time - sweep.start
    local delay = math.max(0, flight.at - elapsed)
    -- Late downloads join the sweep without extending the deal.
    local duration = math.min(sweep.duration or 0.58, (sweep.total or 1.5) - elapsed - delay)
    if duration < 0.1 then return settle() end
    flight.finish = settle
    local ink, hidden = target.tint, true
    Motion.run(delay, duration, function(t)
        if not face.landing or object.isDestroyed() then return false end
        local lift, span = 1 - t, 1 + 0.055 * (1 - t)
        object.setPosition({target.x * span, target.y + 0.87 * lift + 0.25 * math.sin(math.pi * t), target.z * span})
        object.setRotation({-0.24 * target.z * lift, 4 * lift, 0.24 * target.x * lift})
        local light = 0.45 + 0.55 * t
        object.setColorTint({ink.r * light, ink.g * light, ink.b * light})
        if hidden then object.setInvisibleTo({}) hidden = false end
    end, settle)
end

-- If the deal finishes early, troops must already have level ground.
function Terrain.finish(play)
    if not play.details or sweep.details ~= play.details then return end
    for _, face in ipairs(play.details) do
        local flight = sweep[face]
        if flight and flight.finish then flight.finish() end
    end
    sweep = {}
end

-- Keep the printed centre. Each inset edge limits the nearest side of the
-- symbol, even where a gap in the dashed stroke exposes the brown band.
local function fittedSize(face, decal)
    local hull = decal.outline and face.band and strongholdFootprints[decal.model]
    if not hull then return decal.size end
    local x, z = decal.center[1], decal.center[2]
    local margin = 0.04 + (face.inset and face.inset.width or 0.07) / 2
    local c, s = math.cos(math.rad(decal.rotation)), math.sin(math.rad(decal.rotation))
    local size = decal.size
    for _, track in ipairs(face.band.tracks) do
        for i = 2, #track do
            local a, b = track[i-1], track[i]
            local u, v = b[1] - a[1], b[2] - a[2]
            local t = math.max(0, math.min(1, ((x-a[1])*u + (z-a[2])*v) / math.max(1e-10, u*u + v*v)))
            local dx, dz = a[1] + t*u - x, a[2] + t*v - z
            local d = math.sqrt(dx*dx + dz*dz)
            -- No positive scale can clear a line through the authored centre.
            if d <= margin then return 0 end
            if d < size + margin then
                local nx, nz = (dx*c - dz*s)/d, (dx*s + dz*c)/d
                local extent = 0
                for _, p in ipairs(hull) do extent = math.max(extent, nx*p[1] + nz*p[2]) end
                if extent > 0 then size = math.min(size, (d - margin) * 100000 / extent) end
            end
        end
    end
    return size
end

-- Models from media/vector share a 100-unit square and an origin at its corner.
local function mount(base, decal, key, size, outline)
    if pending[key] then return end
    pending[key] = true
    local model = decal.model
    if outline then model = model:gsub("^/obj/([%a_]+)/", "/obj/outline/%1-") end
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
        CustomMesh = {MeshURL = Pieces.model(model), TypeIndex = 4,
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

-- Players can pick up the sample. Weld the same territory meshes to one
-- disc and use small convex colliders inside it so it can turn in the hand.
function Terrain.sample(board, skin)
    local parts = Pieces.landscape(board, skin)
    local scale, lines = 0.865 / 30, {}
    for i, part in ipairs(parts) do
        local t, mesh = part.Transform, part.CustomMesh
        part.GMNotes, part.Tooltip, part.Locked = nil, false, false
        mesh.ColliderURL = Pieces.model("/obj/cases/collider.obj")
        mesh.Convex, mesh.TypeIndex = true, 0
        t.posX, t.posZ = t.posX * scale, t.posZ * scale
        t.posY = 0.12 + (t.posY - Pieces.board.center.sand) * 0.33
        t.scaleX, t.scaleY, t.scaleZ = scale, 0.08, scale
        local face = board.details[i]
        for _, path in ipairs(face.boundaries) do
            local points = {}
            for _, p in ipairs(path) do
                points[#points+1] = {x = t.posX + p[1]*scale, y = 0.134, z = t.posZ + p[2]*scale}
            end
            if #points > 1 then
                lines[#lines+1] = {points3 = points, color = Pieces.tint("#361810"), thickness = face.width * scale}
            end
        end
    end
    local function point(p)
        return {x = (p[1] - 0.5) * 30 * scale, y = 0.129, z = (0.5 - p[2]) * 30 * scale}
    end
    for _, segment in ipairs(board.sectors) do
        lines[#lines+1] = {points3 = {point(segment[1]), point(segment[2])},
            color = Pieces.tint("#734423"), thickness = 0.0018}
    end
    return {
        Name = "backgammon_piece_white", ChildObjects = parts, AttachedVectorLines = lines,
        Nickname = board.name .. "   /   " .. (skin and skin.name or "Classic"),
        Description = "Press Q or E to switch skins. Hold Alt for a closer look.",
        AltLookAngle = {x = 0, y = 180, z = 0},
        ColorDiffuse = Pieces.tint("#B67C38"),
        Transform = {rotX = 0, rotZ = 0, scaleX = 2.21, scaleY = 1.18, scaleZ = 2.21}
    }
end

-- The beacon follows the point under its centre, as in territoryShapeAt.
-- Count crossings across all the rings so an enclosed territory stays separate.
local function contains(rings, x, z)
    local inside = false
    for _, ring in ipairs(rings) do
        local b = ring[#ring]
        for _, a in ipairs(ring) do
            if (a[2] > z) ~= (b[2] > z) and x < (b[1] - a[1]) * (z - a[2]) / (b[2] - a[2]) + a[1] then
                inside = not inside
            end
            b = a
        end
    end
    return inside
end

-- A carried beacon can cross a new face every frame. Index the locked tiles
-- once per table, and reject points outside each box before walking its rings.
local tiles = {}
local function register(piece, face, index)
    local p = face.landing or piece.getPosition()
    local tile = {piece = piece, x = p.x, z = p.z,
        left = math.huge, right = -math.huge, bottom = math.huge, top = -math.huge}
    for _, ring in ipairs(face.boundaries) do
        for _, v in ipairs(ring) do
            tile.left, tile.right = math.min(tile.left, v[1]), math.max(tile.right, v[1])
            tile.bottom, tile.top = math.min(tile.bottom, v[2]), math.max(tile.top, v[2])
        end
    end
    tiles[index] = tile
end

local function indexBoard(play)
    if tiles.play == play then return end
    tiles = {play = play}
    for _, piece in ipairs(getObjects()) do
        local i = tonumber((piece.getGMNotes() or ""):match("^dz:terrain:(%d+)$"))
        if i and play.details[i] then register(piece, play.details[i], i) end
    end
end

function Terrain.battleAt(play, p)
    if not p or not play.details or not play.labels then return end
    indexBoard(play)
    for i, face in ipairs(play.details) do
        local tile = tiles[i]
        if tile and play.labels[i] then
            local x, z = p.x - tile.x, p.z - tile.z
            if x >= tile.left and x <= tile.right and z >= tile.bottom and z <= tile.top
                and contains(face.boundaries, x, z) and not tile.piece.isDestroyed() then
                return {index = i, name = play.labels[i].name}
            end
        end
    end
end

-- Match the web table's single outside stroke (TerritoryTints.rimGeometries).
-- Its 3.98-unit map radius spans 242.5 drawing units on the 30-inch board.
local radius = 30 * 242.5 / 487.06
local rimWidth, rimGap = 0.032 * radius / 3.98, 0.004 * radius / 3.98
local battleRed = Pieces.tint("#C92A2A")

local function corner(point, normal, other, offset)
    local x, z = normal[1], normal[2]
    if other then
        x, z = x + other[1], z + other[2]
        -- Limit the miter to four line widths at a sharp bend.
        local length = math.sqrt(x*x + z*z)
        if length > 0 then offset = offset / (length * math.max(0.25, length / 2)) end
    end
    return {point[1] + x * offset, point[2] + z * offset}
end

local function battleRim(tile, face)
    if tile.rim then return tile.rim end
    local paths = {}
    local function onRim(x, z)
        return (tile.x + x)^2 + (tile.z + z)^2 > (radius * 0.998)^2
    end
    for _, ring in ipairs(face.boundaries) do
        local edges, first, offset = {}, 1, 0
        local a = ring[#ring]
        for _, b in ipairs(ring) do
            local dx, dz = b[1] - a[1], b[2] - a[2]
            local length = math.sqrt(dx*dx + dz*dz)
            if length > 0 then
                local edge = {a = a, b = b}
                edges[#edges + 1] = edge
                local x, z = a[1] + dx/2, a[2] + dz/2
                if onRim(a[1], a[2]) and onRim(b[1], b[2]) and onRim(x, z) then
                    first = #edges + 1
                else
                    local nx, nz = -dz / length, dx / length
                    edge.normal = {nx, nz}
                    -- Probe the first side. Holes and reversed paths point the other way.
                    if offset == 0 then
                        local inward = contains(face.boundaries, x + nx * 0.00006, z + nz * 0.00006)
                        offset = (inward and -1 or 1) * (rimGap + rimWidth / 2)
                    end
                end
            end
            a = b
        end
        local path = {}
        for i = first, first + #edges - 1 do
            local edge = edges[(i - 1) % #edges + 1]
            if edge.normal then
                if #path == 0 then paths[#paths + 1] = path end
                path[#path + 1] = corner(edge.a, edge.normal, edges[(i - 2) % #edges + 1].normal, offset)
                if not edges[i % #edges + 1].normal then
                    path[#path + 1] = corner(edge.b, edge.normal, nil, offset)
                    path = {}
                end
            end
        end
        if #path > 0 then path[#path + 1] = path[1] end
    end
    tile.rim = paths
    return paths
end

local function boundaries(object, face, guide, rim)
    local lines = {}
    local function stroke(paths, ink, width, height, separate)
        if width <= 0 then return end
        for _, path in ipairs(paths) do
            local points, prev = {}, nil
            for _, p in ipairs(path) do
                if not prev or prev[1] ~= p[1] or prev[2] ~= p[2] then
                    points[#points + 1] = {p[1], height, p[2]}
                    prev = p
                end
            end
            if separate then
                -- TTS stretches a wide stroke at a miter. Round-ended
                -- segments keep the band inside the stronghold outline.
                for i = 2, #points do
                    lines[#lines + 1] = {points = {points[i-1], points[i]}, color = ink, thickness = width}
                end
            elseif #points > 1 then
                lines[#lines + 1] = {points = points, color = ink, thickness = width}
            end
        end
    end
    -- Heights here are local to the mesh, whose top is at 0.05.
    if face.band then stroke(face.band.tracks, color(face.band.color), 0.34, 0.053, true) end
    if face.inset then stroke(face.inset.tracks, color(face.inset.color), face.inset.width, 0.056) end
    if guide then
        -- Even the edge shared with Polar Sink must clear its taller mesh.
        stroke(face.boundaries, color("#150A04"), 0.205, 0.080)
        stroke(face.boundaries, guide, 0.132, 0.083)
    else
        -- A sector can follow a shared edge. Keep its dashes below the
        -- black border even on the lowest sand tiles.
        local center = face.landing or object.getPosition()
        local height = math.max(0.059, Pieces.board.sector + 0.002 - center.y)
        stroke(face.boundaries, color("#150A04"), face.width, height)
    end
    if rim then stroke(rim, battleRed, rimWidth, 0.083) end
    object.setVectorLines(lines)
end

function Terrain.battleHighlight(play, index)
    if not play.details or play.battleOutline == index then return end
    indexBoard(play)
    local previous = play.battleOutline
    local old = tiles[previous]
    if old and not old.piece.isDestroyed() then boundaries(old.piece, play.details[previous]) end
    local tile = tiles[index]
    play.battleOutline = nil
    if not tile or tile.piece.isDestroyed() then return end
    local key = tile.piece.getGMNotes()
    if play.guides and play.guides[key] then
        play.guides[key] = nil
        tile.piece.highlightOff()
    end
    play.battleOutline = index
    local face = play.details[index]
    boundaries(tile.piece, face, nil, battleRim(tile, face))
end

-- Native highlights alone are hairlines against the printed borders.
-- Reuse the board's vectors and let a later request renew the same outline.
function Terrain.guide(object, play, tint, seconds)
    local key = object.getGMNotes()
    local index = tonumber(key:match("^dz:terrain:(%d+)$"))
    if index and play.battleOutline == index then return end
    object.highlightOn(tint, seconds)
    local face = play.details and play.details[index]
    if not face or not face.boundaries then return end
    local ticket = {}
    play.guides = play.guides or {}
    play.guides[key] = ticket
    boundaries(object, face, tint)
    Wait.time(function()
        if not play.guides or play.guides[key] ~= ticket then return end
        play.guides[key] = nil
        if not object.isDestroyed() then boundaries(object, face) end
    end, seconds)
end

function Terrain.clearGuides(play)
    if not play.guides or not next(play.guides) then return end
    for _, piece in ipairs(getObjects()) do
        if play.guides[piece.getGMNotes()] then
            piece.highlightOff()
            Terrain.paint(piece, play)
        end
    end
    play.guides = nil
end

function Terrain.paint(object, play)
    local key = object.getGMNotes() or ""
    local index = tonumber(key:match("^dz:terrain:(%d+)$"))
    if not index then return end
    object.tooltip = play.hideNames == true
    local face = play.details and play.details[index]
    if not face then return end
    if tiles.play == play then register(object, face, index) end
    if play.battleOutline == index then
        indexBoard(play)
        boundaries(object, face, nil, battleRim(tiles[index], face))
    elseif play.guides and play.guides[key] then
        play.guides[key] = nil
        boundaries(object, face)
    elseif object.memo ~= "dz:ink:2" or #(object.getVectorLines() or {}) == 0 then
        boundaries(object, face)
    end
    object.memo = "dz:ink:2"
    -- Attach reliefs only after the parent has reached its final angle.
    if face.landing then return arrive(object, face, play) end
    Terrain.prepare(object, play)
end

-- Mount the reliefs while the tiles are still level and below the table.
function Terrain.prepare(object, play)
    local index = tonumber((object.getGMNotes() or ""):match("^dz:terrain:(%d+)$"))
    if not index then return end
    local face = play.details and play.details[index]
    if not face then return end
    -- Borders can already be present in a save made before the decal
    -- models finished downloading. Check their attachments separately.
    if #face.decals == 0 then return end
    local attached = {}
    for _, piece in ipairs(object.getAttachments() or {}) do
        if piece.gm_notes then attached[piece.gm_notes] = piece.index end
    end
    local obsolete = {}
    for i, decal in ipairs(face.decals) do
        local key = "dz:decal:" .. index .. ":" .. i
        local size = fittedSize(face, decal)
        local ink = size < decal.size and key .. ":fit" or key
        -- Old saves glued a larger copy behind the symbol. Retain the ink
        -- where it fits, and remove only the superseded attachments.
        if attached[key .. ":rim"] then obsolete[#obsolete+1] = attached[key .. ":rim"] end
        if ink ~= key and attached[key] then obsolete[#obsolete+1] = attached[key] end
        if size > 0 then
            if decal.outline and not attached[key .. ":stroke"] then mount(object, decal, key .. ":stroke", size, true) end
            if not attached[ink] then mount(object, decal, ink, size, false) end
        end
    end
    table.sort(obsolete)
    for i = #obsolete, 1, -1 do
        object.removeAttachment(obsolete[i]).destruct()
    end
end

return Terrain
