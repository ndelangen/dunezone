local Dialing = {}

local function finite(n)
    return type(n) == "number" and math.abs(n) < math.huge
end

local function count(n)
    return finite(n) and n >= 0 and n <= 9007199254740991 and n == math.floor(n)
end

local function supportCost(face)
    if face.supportCost == nil then return 1 end
    return face.supportCost
end

local function validCounts(faces, quantities)
    if type(quantities) ~= "table" then return false end
    for i, n in pairs(quantities) do
        if not faces[i] or not count(n) then return false end
    end
    return true
end

local function valid(faces, counts)
    if type(faces) ~= "table" or not validCounts(faces, counts) then return false end
    for _, face in ipairs(faces) do
        if not finite(face.strength) or not finite(face.supportedStrength) or not count(supportCost(face)) then
            return false
        end
    end
    return true
end

-- Play identifies each printed face separately. A sparse wheel count means zero troops.
local function declaration(faces, counts)
    local troops, types = {}, {}
    for i, face in ipairs(faces) do
        local id = tostring(i)
        troops[i] = {faceId = id, undialed = counts[i] or 0, dialed = 0}
        types[i] = {id = id, supportedStrength = face.supportedStrength, supportCost = supportCost(face)}
    end
    return troops, types
end

local function allocations(faces, counts, limit)
    local groups = {}
    for i, face in ipairs(faces) do
        groups[i] = {count = counts[i] or 0, strength = face.strength,
            supportedStrength = face.supportedStrength, supportCost = supportCost(face)}
    end
    return dialRules.supportAllocations(groups, limit)
end

local function advanced(faces, counts, spice, support, allowLower)
    local supported = {}
    if support then
        if not validCounts(faces, support) then return nil, "Choose whole numbers of troops to support." end
        for i in ipairs(faces) do
            supported[i] = support[i] or 0
            if supported[i] > (counts[i] or 0) then return nil, "Only dialed troops can receive support." end
        end
    else
        local states = allocations(faces, counts, spice)
        if not states then return nil, "Choose fewer troops for this battle." end
        if not states.bySpice[spice] then
            if not allowLower then return nil, "That exact amount of spice cannot support these troops." end
            spice = states.highest
        end
        supported = dialRules.supportedTroops(states.bySpice[spice], #faces)
    end
    local strength, spent = 0, 0
    for i, face in ipairs(faces) do
        local n = supported[i]
        strength = strength + ((counts[i] or 0) - n) * face.strength + n * face.supportedStrength
        spent = spent + n * supportCost(face)
    end
    if not count(spent) then return nil, "The spice cost is too large." end
    if not finite(strength) then return nil, "The declared strength is too large." end
    return {strength = strength, spice = spent, bonus = 0, supported = supported}
end

function Dialing.calculate(mode, faces, counts, spice, support, allowLower)
    if spice == nil then spice = 0 end
    if not valid(faces, counts) or not count(spice) then return nil, "Check the troop and spice counts." end
    if not mode or mode == "advanced" then return advanced(faces, counts, spice, support, allowLower) end
    local troops, types = declaration(faces, counts)
    local dial = dialRules.flatStrength(troops, types)
    if dial == nil then return nil, "The troop strength is unavailable." end
    local spent, bonus = 0, 0
    if mode == "gf92" then
        local free = dialRules.dialsFree(troops, types)
        for _, choice in ipairs(dialRules.spiceStrengthChoices(dial, free)) do
            if choice <= spice then spent = choice end
        end
        if spice ~= spent and not allowLower then return nil, "Choose a spice bonus this dial can reach." end
        bonus = dialRules.spiceStrength(dial, spent, free)
    elseif mode == "kiss" then
        if dial > dialRules.KISS_DIAL_CAP then return nil, "The dial stops at " .. dialRules.KISS_DIAL_CAP .. "." end
        spent = dialRules.kissSpice(troops, types)
    elseif mode ~= "basic" then
        return nil, "Unknown battle dialing rule."
    end
    if not count(spent) then return nil, "The spice cost is too large." end
    local strength = dial + bonus
    if not finite(strength) then return nil, "The declared strength is too large." end
    return {strength = strength, spice = spent, bonus = bonus}
end

-- Only Advanced and GF9 2.0 let the player choose an amount of spice.
function Dialing.choices(mode, faces, counts)
    if not valid(faces, counts) then return {} end
    local choices = {0}
    if mode == "gf92" then
        local troops, types = declaration(faces, counts)
        local dial = dialRules.flatStrength(troops, types)
        if dial == nil or not finite(dial) then return {} end
        return dialRules.spiceStrengthChoices(dial, dialRules.dialsFree(troops, types))
    elseif not mode or mode == "advanced" then
        local states = allocations(faces, counts, 500)
        if not states then return {} end
        for spent = 1, 500 do
            if states.bySpice[spent] then choices[#choices + 1] = spent end
        end
    end
    return choices
end

return Dialing
