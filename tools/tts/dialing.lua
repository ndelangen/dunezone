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

local function flatDial(faces, counts)
    local strength, any, free = 0, false, true
    for i, face in ipairs(faces) do
        local n = counts[i] or 0
        if n > 0 then
            any = true
            free = free and supportCost(face) == 0
            strength = strength + n * face.supportedStrength
        end
    end
    return strength, any and free
end

local function kissSpice(faces, counts)
    local costs = {}
    for i, face in ipairs(faces) do
        costs[i] = {cost = supportCost(face), n = counts[i] or 0}
    end
    table.sort(costs, function(a, b) return a.cost > b.cost end)
    local free, spice = dialRules.kissFree, 0
    for _, row in ipairs(costs) do
        local waived = math.min(row.n, free)
        free = free - waived
        spice = spice + (row.n - waived) * row.cost
    end
    return spice
end

-- Match Play's binary batches and keep its first allocation on a tie. A batch
-- reads the previous states so even a zero-cost troop can be used only once.
local function allocations(faces, counts, limit)
    local states = {[0] = {gain = 0}}
    local size = 1
    for i, face in ipairs(faces) do
        local remaining, batch = counts[i] or 0, 1
        while remaining > 0 do
            local n = math.min(remaining, batch)
            remaining, batch = remaining - n, batch * 2
            local cost = n * supportCost(face)
            local gain = n * (face.supportedStrength - face.strength)
            local updates = {}
            for spent, previous in pairs(states) do
                local total = spent + cost
                if total <= limit and (not states[total] or previous.gain + gain > states[total].gain) then
                    if not states[total] then size = size + 1 end
                    if size > 100000 then return nil, "Choose fewer troops for this battle." end
                    updates[total] = {gain = previous.gain + gain, previous = previous, face = i, n = n}
                end
            end
            for spent, state in pairs(updates) do states[spent] = state end
        end
    end
    return states
end

local function advanced(faces, counts, spice, support, allowLower)
    local supported = {}
    for i in ipairs(faces) do supported[i] = 0 end
    if support then
        if not validCounts(faces, support) then return nil, "Choose whole numbers of troops to support." end
        for i in ipairs(faces) do
            supported[i] = support[i] or 0
            if supported[i] > (counts[i] or 0) then return nil, "Only dialed troops can receive support." end
        end
    else
        local states, err = allocations(faces, counts, spice)
        if not states then return nil, err end
        if not states[spice] then
            if not allowLower then return nil, "That exact amount of spice cannot support these troops." end
            spice = 0
            for spent in pairs(states) do spice = math.max(spice, spent) end
        end
        local state = states[spice]
        while state.previous do
            supported[state.face] = supported[state.face] + state.n
            state = state.previous
        end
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
    local dial, free = flatDial(faces, counts)
    local spent, bonus = 0, 0
    if mode == "gf92" then
        for _, tier in ipairs(dialRules.tiers) do
            if dial >= tier.spice and (free or spice >= tier.spice) then
                spent, bonus = free and 0 or tier.spice, tier.bonus
            end
        end
        if spice ~= spent and not allowLower then return nil, "Choose a spice bonus this dial can reach." end
    elseif mode == "kiss" then
        if dial > dialRules.kissCap then return nil, "The dial stops at " .. dialRules.kissCap .. "." end
        spent = kissSpice(faces, counts)
    elseif mode ~= "basic" then
        return nil, "Unknown battle dialing rule."
    end
    if not count(spent) then return nil, "The spice cost is too large." end
    if not finite(dial + bonus) then return nil, "The declared strength is too large." end
    return {strength = dial + bonus, spice = spent, bonus = bonus}
end

-- Only Advanced and GF9 2.0 let the player choose an amount of spice.
function Dialing.choices(mode, faces, counts)
    if not valid(faces, counts) then return {} end
    local choices = {0}
    if mode == "gf92" then
        local dial, free = flatDial(faces, counts)
        for _, tier in ipairs(dialRules.tiers) do
            if not free and dial >= tier.spice then choices[#choices + 1] = tier.spice end
        end
    elseif not mode or mode == "advanced" then
        local states = allocations(faces, counts, 500)
        if not states then return {} end
        for spent = 1, 500 do
            if states[spent] then choices[#choices + 1] = spent end
        end
    end
    return choices
end

return Dialing
