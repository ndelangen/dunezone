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
        local group = {tokens = {}, tech = isTech, back = back, keys = {}, radius = 0}
        draws[key] = group
        if not isTech then draws[#draws + 1] = group end
    end
    if isTech then
        tech(token, member.asset)
        token.HideWhenFaceDown = false
        if token.CustomImage then token.CustomImage.CustomTile.Stackable = false end
    else
        Pieces.boardToken(token, member.asset.data and member.asset.data.physicalSize)
        local group = draws[key]
        local backKey = member.asset.data and member.asset.data.backKey
        if backKey then group.keys[backKey] = true end
        group.radius = math.max(group.radius, token.Transform.scaleX)
        token.Nickname = "Discovery token"
        token.Transform.rotZ = 180
        token.Sticky = true
    end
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

-- These are the emblems on the published discovery backs. An unknown
-- back keeps its own artwork, including any homebrew lettering.
local symbols = {
    ["/vector/emblem/fremen.svg"] = {"Hiereg tokens", "/obj/emblem/fremen.obj", 0.49},
    ["/vector/emblem/guild.svg"] = {"Smuggler tokens", "/obj/emblem/guild.obj", 0.53}
}

local function drawCase(group, index)
    local role = group.tech and "tech" or "discovery:" .. index
    local tokens = group.tokens
    for _, token in ipairs(tokens) do token.GMNotes = "dz:" .. role end
    for i = #tokens, 2, -1 do
        local j = math.random(i)
        tokens[i], tokens[j] = tokens[j], tokens[i]
    end
    local name, path, size = "Discovery tokens", nil, 0.5
    if group.tech then
        name, path, size = "Tech tokens", "/obj/decal/sun-gear.obj", 0.47
    elseif group.symbol then
        name, path, size = table.unpack(group.symbol)
    end
    local case = Medal.case("draw", path, size, tokens, group.back)
    case.Nickname, case.GMNotes, case.Bag.Order = name, "dz:draw:" .. role, 2
    case.Description = group.tech and "Drag to draw a random tech token."
        or "Drag to draw face down. Return the token to the case with its matching back."
    return case
end

-- Centre the available draws along the outer edge of the deck case.
-- Extra homebrew backs share the strip in smaller, concentric rows.
local function place(plan, group, index, slot, count)
    local case = drawCase(group, index)
    local t = case.Transform
    local angle = Vats.decksAngle + (slot - (count - 1) / 2) * Vats.drawStep
    local radius = Vats.drawRadius
    if count > 3 then
        local rows = math.floor(math.sqrt(count / 3) + 0.5)
        local columns = math.ceil(count / rows)
        local row = math.floor(slot / columns)
        local length = math.min(columns, count - row * columns)
        local width = 3 * Vats.drawStep / columns
        local height = 2 * (Vats.outer - Vats.drawRadius) / rows
        angle = Vats.decksAngle + (slot % columns - (length-1)/2) * width
        radius = Vats.drawRadius + (row - (rows-1)/2) * height
        local scale = 0.90 * math.min(1 / rows, 3 / columns)
        t.scaleX, t.scaleZ = scale, scale
    end
    t.posX, t.posY, t.posZ, t.rotY = Vats.pose(angle, radius)
    plan[#plan + 1] = case
end

function Discoveries.plan(plan, shared)
    local draws = shared.draws
    if not draws then return end
    local count = #draws + (draws.tech and 1 or 0)
    -- Let the two discovery sets appear on either side of the sun gear.
    local techSlot = count == 3 and 1 or 0
    if draws.tech then place(plan, draws.tech, 0, techSlot, count) end
    local cases = {}
    for i, group in ipairs(draws) do
        -- Two backs can share an emblem. Never guess which pile the card means.
        for key in pairs(group.keys) do
            if cases[key] ~= nil then cases[key] = false
            else cases[key] = {tag = "dz:draw:discovery:" .. i, radius = group.radius} end
        end
    end
    for i, group in ipairs(draws) do
        local key = (next(group.keys))
        if cases[key] and not next(group.keys, key) then group.symbol = symbols[key] end
        local slot = i - 1
        if draws.tech and slot >= techSlot then slot = slot + 1 end
        place(plan, group, i, slot, count)
    end
    if next(cases) then return cases end
end

-- Count the draws a card needs before touching the board. The lookup survives
-- a save and contains only the back, never a choice of face from the case.
function Discoveries.reserve(play, key, reserved)
    local stock = play.discoveryCases and play.discoveryCases[key]
    if not stock then return end
    local needed = (reserved[stock.tag] or 0) + 1
    local case = nil
    for _, piece in ipairs(getObjects()) do
        if piece.getGMNotes() == stock.tag then
            if case or piece.getPosition().y < 0 or piece.getQuantity() < needed then return end
            case = piece
        end
    end
    reserved[stock.tag] = needed
    return case, stock.radius
end

function Discoveries.draw(case, position)
    return case.takeObject({position = position, rotation = {0, 180, 180}, smooth = false})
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

function Discoveries.defer(play, tag, docked)
    if tag == "dz:draw:tech" then return not docked end
    return not play.discoveriesShown and discovery(tag)
end

-- A case rises only after the previous piece has docked. Loose discoveries
-- from older saves keep their original positions and orientation.
local function rise(case)
    local p = case.getPosition()
    local destination = {p.x, p.y, p.z}
    case.setPosition({p.x, p.y - 0.08, p.z})
    Motion.arc(case, destination, 0, 0.38, 0)
end

function Discoveries.start(play, docked, animate)
    play.discoveriesShown = play.discoveriesShown or reachedSpice(play)
    -- Older saves lowered queued discoveries before they spawned. The
    -- staging record now owns that offset and needs the actual destination.
    for _, data in ipairs(play.queue or {}) do
        if discovery(data.GMNotes) and data.Transform.posY < 0 then
            data.Transform.posY = data.Transform.posY + 5
        end
    end
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes()
        if tag == "dz:draw:tech" or discovery(tag) then
            if Discoveries.defer(play, tag, docked) then
                Motion.stow(piece)
            else
                Motion.unstow(piece, true, animate and tag:match("^dz:draw:") and rise)
            end
        end
    end
end

function Discoveries.phase(play)
    if not play.discoveriesShown and reachedSpice(play) then Discoveries.start(play, true, true) end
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
