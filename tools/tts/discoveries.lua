local Discoveries = {}

-- A tech token is the size of a leader. The gear mesh wears one print on
-- both sides. A homebrew token with two prints keeps its reversible tile.
local function tech(token, asset)
    local t, image = token.Transform, token.CustomImage
    local size = asset.data and asset.data.physicalSize or 1
    t.scaleX, t.scaleZ = 0.975 * size, 0.975 * size
    token.Description = asset.data and asset.data.about
    if image.ImageURL ~= image.ImageSecondaryURL then return end
    local mesh = Pieces.model("/obj/cases/tech.obj")
    t.rotY = 0
    token.Name, token.CustomImage = "Custom_Model", nil
    token.CustomMesh = {
        MeshURL = mesh, ColliderURL = mesh, DiffuseURL = image.ImageURL,
        Convex = true, TypeIndex = 0, MaterialIndex = 3, CastShadows = true,
        CustomShader = {SpecularIntensity = 0, SpecularSharpness = 0, FresnelStrength = 0}
    }
end

local function add(shared, token, member)
    local isTech = member.asset.type == "token-tech"
    -- Play identifies a Discovery pile by its published back. The cache
    -- version belongs on the artwork, but two versions still name one pile.
    local back = token.CustomImage.ImageSecondaryURL
    local key = isTech and "tech" or back:gsub("%?.*$", "")
    shared.draws = shared.draws or {}
    local draws = shared.draws
    if not draws[key] then
        local group = {tokens = {}, tech = isTech, back = back}
        draws[key] = group
        if not isTech then draws[#draws + 1] = group end
    end
    -- TTS replaces a face-down custom tile with a question mark if this
    -- flag is set. Use the actual published back and a neutral name instead.
    token.HideWhenFaceDown = false
    if isTech then
        tech(token, member.asset)
    else
        token.Nickname = "Discovery token"
        token.Transform.rotZ = 180
        token.Hands, token.Sticky = false, true
        token.CustomImage.CustomTile.Thickness = 0.08
    end
    if token.CustomImage then token.CustomImage.CustomTile.Stackable = false end
    table.insert(draws[key].tokens, token)
end

-- Pieces.asset has already validated each member and expanded its count.
-- Only plain discs from the Discovery slot become hidden tokens. A mixed
-- bundle's other pieces keep their own case and its first remaining print.
function Discoveries.collect(shared, piece, supply, slot)
    local bundle = supply.asset.type == "bundle"
    if not bundle and piece.Name ~= "Custom_Tile" then return false end
    local rest, index = {}, 0
    for _, member in ipairs(bundle and supply.members or {supply}) do
        local kind = member.asset.type
        local draw = kind == "token-tech" or (slot == "discovery" and kind == "token-disc")
        for _ = 1, bundle and member.count or 1 do
            index = index + 1
            local token = bundle and piece.ContainedObjects[index] or piece
            if draw then add(shared, token, member)
            else rest[#rest + 1] = token end
        end
    end
    if #rest == index then return false end
    if #rest > 0 then
        local case = Pieces.bag(piece.Nickname, rest)
        case.GMNotes, case.supplySlot = piece.GMNotes, slot
        shared[#shared + 1] = case
    end
    return true
end

local function drawCase(group, index)
    local role = group.tech and "tech" or "discovery:" .. index
    local tokens = group.tokens
    for _, token in ipairs(tokens) do token.GMNotes = "dz:" .. role end
    for i = #tokens, 2, -1 do
        local j = math.random(i)
        tokens[i], tokens[j] = tokens[j], tokens[i]
    end
    local case = Pieces.bag(group.tech and "Tech tokens" or "Discovery tokens", tokens)
    case.GMNotes, case.Bag.Order = "dz:draw:" .. role, 2
    case.Locked, case.DragSelectable = true, false
    case.Description = group.tech and "Drag to draw a random tech token."
        or "Drag to draw face down. Return the token to the case with its matching back."
    case.CustomMesh.CustomShader = {SpecularIntensity = 0, SpecularSharpness = 0, FresnelStrength = 0}
    case.AttachedVectorLines = {Pieces.trim(0.90, 0.508, 0.034, Pieces.tint(wellTints.inlay))}
    if group.tech then
        case.CustomMesh.DiffuseURL = nil
        case.ColorDiffuse = Pieces.tint(wellTints.bed)
        local stamp = Medal.control("/vector/generic/tech.svg", 1, wellTints.bed, wellTints.ink).ChildObjects[1]
        stamp.Transform.posY, stamp.Transform.scaleY = 0.47, 0.008
        stamp.CustomMesh.ColliderURL = Pieces.model("/obj/copperplate/collider.obj")
        stamp.CustomMesh.CustomShader = case.CustomMesh.CustomShader
        case.ChildObjects = {stamp}
    else
        case.CustomMesh.DiffuseURL = group.back
    end
    return case
end

local function place(plan, group, index, radius, angle, pitch)
    local case = drawCase(group, index)
    local t = case.Transform
    t.scaleX, t.scaleY, t.scaleZ = pitch * 0.45, 0.36, pitch * 0.45
    t.posX, t.posY, t.posZ = radius * math.cos(angle), 0.51 + t.scaleY / 2, -radius * math.sin(angle)
    plan[#plan + 1] = case
end

-- Reserve the same spot for Tech in every ruleset. Standard Discovery
-- backs sit between Tech and the storm deck. Extra backs wrap around Tech.
function Discoveries.plan(plan, shared)
    local draws = shared.draws
    if not draws then return end
    local rim, spacing = 20.25, 2.14
    local center = math.rad(19) + 2 * spacing / rim
    if draws.tech then place(plan, draws.tech, 0, rim, center, spacing) end
    if #draws == 0 then return end
    local perSide = math.max(2, math.ceil(math.sqrt(#draws / 2)))
    local columns = 2 * perSide
    local rows = math.ceil(#draws / columns)
    -- For several rows, use the whole gap between the crests and the seats.
    local middle = rows == 1 and rim or 19.8
    local pitch = math.min(spacing, 3.8 / rows, 3.3 / (perSide - 0.5))
    for i, group in ipairs(draws) do
        local radius = middle + pitch * ((rows - 1) / 2 - math.floor((i - 1) / columns))
        local column = (i - 1) % columns - perSide
        local offset = (column + 0.5) * pitch + (column < 0 and -spacing or spacing) / 2
        place(plan, group, i, radius, center + offset / radius, pitch)
    end
end

local function discovery(tag)
    return tag and (tag:match("^dz:draw:discovery:%d+$") or tag:match("^dz:discovery:%d+$"))
end

local function reachedSpice(play)
    local setup = play.opening
    if setup and setup.steps and setup.steps[setup.index] then return false end
    for i, phase in ipairs(play.phases or {}) do
        if phase.id == "spice-blow" and not phase.before then
            return (play.phaseStep or 0) >= i - 1
        end
    end
    -- Tables without a Spice Blow phase can draw as soon as setup ends.
    return true
end

function Discoveries.defer(play, tag)
    return not play.discoveriesShown and discovery(tag)
end

-- The first Spice Blow opens both cases for the rest of the game. Keep
-- that choice when the players turn the phase marker back.
function Discoveries.start(play)
    play.discoveriesShown = play.discoveriesShown or reachedSpice(play)
    for _, data in ipairs(play.queue or {}) do
        if discovery(data.GMNotes) then
            local t = data.Transform
            if play.discoveriesShown and t.posY < 0 then t.posY = t.posY + 5
            elseif not play.discoveriesShown and t.posY >= 0 then t.posY = t.posY - 5 end
        end
    end
    for _, piece in ipairs(getObjects()) do
        if discovery(piece.getGMNotes()) then
            if play.discoveriesShown then Motion.unstow(piece, true)
            else Motion.stow(piece) end
        end
    end
end

function Discoveries.phase(play)
    if not play.discoveriesShown and reachedSpice(play) then Discoveries.start(play) end
end

local function orient(object, role)
    object.setRotation({0, object.getRotation().y, role == "tech" and 0 or 180})
end

function Discoveries.accept(container, object)
    local role = container.getGMNotes():match("^dz:draw:(.+)$")
    if not role then return true end
    if object.getGMNotes() ~= "dz:" .. role then return false end
    -- TTS saves this angle inside the case, then restores it after the
    -- leave event. Turn returned discoveries over before storage.
    orient(object, role)
    return true
end

function Discoveries.leave(container, object)
    local role = container.getGMNotes():match("^dz:draw:(.+)$")
    if not role or object.getGMNotes() ~= "dz:" .. role then return end
    orient(object, role)
    -- A scripted take can override the saved angle while the tile spawns.
    Wait.frames(function()
        if not object.isDestroyed() then orient(object, role) end
    end, 1)
end

return Discoveries
