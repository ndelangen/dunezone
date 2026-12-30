local Discoveries = {}

-- A tech token is the size of a leader. The gear mesh wears one print on
-- both sides. A homebrew token with two prints keeps its reversible tile.
local function tech(token, member)
    local asset = member.asset
    local t, image = token.Transform, token.CustomImage
    local size = asset.data and asset.data.physicalSize or 1
    t.scaleX, t.scaleZ = 0.975 * size, 0.975 * size
    token.Description = asset.data and asset.data.about
    if Pieces.printUrl(member.front) ~= Pieces.printUrl(member.back) then return end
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
    local key = isTech and "tech" or Pieces.printUrl(member.back):gsub("%?.*$", "")
    shared.draws = shared.draws or {}
    local draws = shared.draws
    if not draws[key] then
        local group = {tokens = {}, tech = isTech, back = back, keys = {}, radius = 0}
        draws[key] = group
        if not isTech then draws[#draws + 1] = group end
    end
    if isTech then
        tech(token, member)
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
local slots = {
    {"Hiereg tokens", "/obj/emblem/fremen.obj", 0.49},
    {"Tech tokens", "/obj/decal/sun-gear.obj", 0.47},
    {"Smuggler tokens", "/obj/emblem/guild.obj", 0.53}
}
local symbols = {["/vector/emblem/fremen.svg"]=slots[1], ["/vector/emblem/guild.svg"]=slots[3]}

local function drawCase(group, index)
    local role = group.tech and "tech" or "discovery:" .. index
    local tokens = group.tokens
    for _, token in ipairs(tokens) do token.GMNotes = "dz:" .. role end
    for i = #tokens, 2, -1 do
        local j = math.random(i)
        tokens[i], tokens[j] = tokens[j], tokens[i]
    end
    local name, path, size = "Discovery tokens", nil, 0.5
    if group.tech or group.symbol then name, path, size = table.unpack(group.tech and slots[2] or group.symbol) end
    local case = Medal.case("draw", path, size, tokens, group.back)
    case.Nickname, case.GMNotes, case.Bag.Order = name, "dz:draw:" .. role, 2
    case.Description = group.tech and "Drag to draw a random tech token."
        or "Drag to draw face down. Return the token to the case with its matching back."
    return case
end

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
    if draws.tech then place(plan, draws.tech, 0, 0, count) end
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
        place(plan, group, i, draws.tech and i or i-1, count)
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

local function tokenCase(tag)
    return tag == "dz:draw:tech" or (tag and tag:match("^dz:draw:discovery:%d+$"))
end

local function looseDiscovery(tag)
    return tag and tag:match("^dz:discovery:%d+$")
end

-- Older tables laid out loose discoveries for the first Spice Blow.
-- Mark player draws so reloading setup leaves those tokens in place.
local drawn = "dz:discovery:drawn"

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
    if tokenCase(tag) then return not docked end
    return not play.discoveriesShown and looseDiscovery(tag)
end

-- All token cases rise together when the deck case docks.
local function rise(case)
    local p = case.getPosition()
    local destination = {p.x, p.y, p.z}
    case.setPosition({p.x, p.y - 0.08, p.z})
    Motion.arc(case, destination, 0, 0.38, 0)
end

-- Older saves centred just the supplied cases. Fit their actual contents
-- into the same row as new games, without adding empty bags to search.
local function arrange(play, cases, plates, animate)
    -- Four or more homebrew cases already fill the strip in smaller rows.
    if #cases > #slots then return end
    local row, other = {}, {}
    for _, piece in ipairs(cases) do
        local tag = piece.getGMNotes()
        local slot = tag == "dz:draw:tech" and 2 or nil
        for key, stock in pairs(play.discoveryCases or {}) do
            if stock and stock.tag == tag and symbols[key] then
                slot = symbols[key] == slots[1] and 1 or 3
                break
            end
        end
        if not slot then
            for i, spec in ipairs(slots) do
                if piece.getName() == spec[1] then slot = i break end
            end
        end
        -- Early saves used a round bag wider than the current tray.
        local mesh = piece.getData().CustomMesh
        if mesh and Files.matches(mesh.MeshURL, "/obj/cases/reserve.obj") then
            local scale = piece.getScale()
            if scale.x > 0.72 then piece.setScale({0.72, scale.y, 0.72}) end
        end
        if slot and not row[slot] then row[slot] = piece else other[#other+1] = piece end
    end
    table.sort(other, function(a,b) return a.getGMNotes() < b.getGMNotes() end)
    for _, i in ipairs({1,3,2}) do
        if not row[i] and #other > 0 then row[i] = table.remove(other, 1) end
    end
    for i, spec in ipairs(slots) do
        local x, y, z, yaw = Vats.pose(Vats.decksAngle + (i-2) * Vats.drawStep, Vats.drawRadius)
        local piece = row[i]
        if piece then
            if plates[i] then plates[i].destruct() end
            local p = piece.getPosition()
            if (p.x-x)^2 + (p.z-z)^2 > 0.0001 then
                piece.setPosition({x, p.y, z})
                piece.setRotation({0, yaw, 0})
            end
        elseif not plates[i] then
            local data = Medal.drawSlot(spec[2], spec[3])
            data.GMNotes = "dz:draw-slot:" .. i
            local t = data.Transform
            t.posX, t.posY, t.posZ, t.rotY = x, y, z, yaw
            local plate = spawnObjectData({data=data})
            plate.interactable = false
            if animate then rise(plate) end
        end
    end
end

function Discoveries.start(play, docked, animate)
    play.discoveriesShown = play.discoveriesShown or reachedSpice(play)
    -- Older saves lowered queued discoveries before they spawned. The
    -- staging record now owns that offset and needs the actual destination.
    for _, data in ipairs(play.queue or {}) do
        if (tokenCase(data.GMNotes) or looseDiscovery(data.GMNotes)) and data.Transform.posY < 0 then
            data.Transform.posY = data.Transform.posY + 5
        end
    end
    local cases, plates, rising = {}, {}, {}
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes()
        local case = tokenCase(tag)
        local slot = tonumber((tag or ""):match("^dz:draw%-slot:(%d+)$"))
        if slot then
            piece.interactable = false
            plates[slot] = piece
        elseif case or (looseDiscovery(tag) and piece.memo ~= drawn) then
            if Discoveries.defer(play, tag, docked) then
                Motion.stow(piece)
            else
                if case then
                    cases[#cases+1] = piece
                    if animate and Motion.stowed(piece) then rising[#rising+1] = piece end
                end
                Motion.unstow(piece, true)
            end
        end
    end
    if docked and not play.queue then arrange(play, cases, plates, animate) end
    for _, piece in ipairs(rising) do rise(piece) end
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
    if role ~= "tech" and (object.memo or "") == "" then object.memo = drawn end
    orient(object, role)
    -- A scripted take can override the saved angle while the tile spawns.
    Wait.frames(function()
        if not object.isDestroyed() then orient(object, role) end
    end, 1)
end

return Discoveries
