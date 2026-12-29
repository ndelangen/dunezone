local Planets = {}
local planetRoot = "https://dune.zone"
local depth = Tabletop.reserveDepth

local function world(entry, seat, index, width, length)
    local planet = entry.planet
    return {
        Name = "Custom_Model", GMNotes = "dz:planet:" .. seat .. ":" .. index,
        Nickname = planet.name, Description = planet.description,
        Locked = true, Hands = false, Tooltip = false, DragSelectable = false,
        Grid = false, Snap = false, Sticky = false, ColorDiffuse = Pieces.tint("#EEEEEE"),
        Transform = {rotX = 0, rotY = 180, rotZ = 0, scaleX = width / 100, scaleY = 0.0012, scaleZ = length / 100},
        CustomMesh = {
            MeshURL = Pieces.model("/obj/planet/world.obj"),
            DiffuseURL = planetRoot .. entry.art.path,
            ColliderURL = Pieces.model("/obj/planet/support.obj"),
            MaterialIndex = 3, TypeIndex = 4, CastShadows = false, Convex = false,
            CustomShader = {SpecularIntensity = 0, SpecularSharpness = 2, FresnelStrength = 0}
        }
    }
end

local function wells(printed)
    local pitch = math.min(1.68, 5.2 / math.max(1, #printed))
    for i, group in ipairs(printed) do
        group.x, group.z = (i - (#printed + 1) / 2) * pitch, depth
        group.plate = math.min(1.34, pitch * 0.93)
        group.width = math.min(1, pitch * 0.75)
    end
end

-- Each world owns its stacks. Keep the last row centred if the author
-- assigns several kinds to a single world.
local function arrange(groups, planet, x, width, length)
    local n = #groups
    if n == 0 then return end
    local columns = math.min(n, math.ceil(math.sqrt(n * width / length)))
    local rows = math.ceil(n / columns)
    -- Bound the outermost tile, including its radius, by the elliptical
    -- support. A rectangular grid alone lets the corners slip off the rim.
    local corner = math.sqrt(((columns - 1) / width)^2 + ((rows - 1) / length)^2)
    local pitch = math.min(1.19, 0.90 / (corner + 0.87 / math.min(width, length)))
    for i, group in ipairs(groups) do
        local row = math.floor((i - 1) / columns)
        local count = math.min(columns, n - row * columns)
        group.x = x + (i - row * columns - (count + 1) / 2) * pitch
        group.z = depth + ((rows - 1) / 2 - row) * pitch
        group.width = math.min(1, pitch * 0.87)
        group.planet = planet.name
    end
end

function Planets.place(data, printed, seat, place)
    local worlds, named, span = {}, {}, 0
    for _, planet in ipairs(data.planets or {}) do
        -- Keep a legacy world's name and position even when its art lives
        -- outside Dune Zone. Use the same default as the faction editor.
        local art = planetArt[planet.image] or defaultPlanetArt
        local entry = {planet = planet, art = art, groups = {}}
        worlds[#worlds + 1] = entry
        span = span + art.aspect
        if planet.name and planet.name ~= "" and not named[planet.name] then named[planet.name] = entry end
    end
    if #worlds == 0 then return wells(printed) end
    for _, group in ipairs(printed) do
        local troop = data.troops[group.index]
        local home = named[troop.planet] or worlds[1]
        home.groups[#home.groups + 1] = group
    end
    -- Align the discs, leaving room for the rings in wide illustrations.
    -- Keep clear of the shield behind them and the payment area on the right.
    local gap = math.min(0.16, 0.4 / #worlds)
    local gaps = gap * (#worlds - 1)
    local length = math.min(3.28, (5.2 - gaps) / span)
    local left = -(span * length + gaps) / 2
    for i, entry in ipairs(worlds) do
        local planet = entry.planet
        local width = length * entry.art.aspect
        local x = left + width / 2
        place(world(entry, seat, i, width, length), x, depth)
        arrange(entry.groups, planet, x, width, length)
        left = left + width + gap
    end
end

return Planets
