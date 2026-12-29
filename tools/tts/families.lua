local Families = {}

-- Older editions and independently published copies can have different IDs.
-- Keep these aliases local to the table. Artwork alone never identifies a house.
local aliases = {
    ["house atreides"] = "atreides",
    ["house richese"] = "richese",
    ["bene tleilaxu"] = "tleilaxu",
    ["thaydean ixians"] = "ixians",
    ["ginaz swordmasters"] = "ginaz",
    ["spice smugglers"] = "smugglers",
    ["combine honnete ober advancer mercantiles"] = "choam",
    ["emperor choam"] = "emperor",
}

local function nameOf(row)
    local name = row.name:lower():gsub("[%s%p]+", " "):match("^%s*(.-)%s*$")
    name = name:gsub(" unfinished$", ""):gsub(" in progress$", ""):gsub(" herring edition$", "")
    return aliases[name] or name
end

local function preferred(a,b)
    if a.linked ~= b.linked then return a.linked end
    if a.name ~= b.name then return a.name < b.name end
    return a.slug < b.slug
end

function Families.catalogue(rows, saved)
    local choices, groups, lookup = {}, {}, {}
    for _, choice in ipairs(saved and saved.draft or {}) do choices[choice.id] = choice end

    -- Link by both recorded family and display name. Resolve all links first
    -- so a late alias joins earlier rows regardless of catalogue order.
    local parent = {}
    local function root(key)
        while parent[key] do key = parent[key] end
        return key
    end
    for _, row in ipairs(rows) do
        if row.published and row.token then
            local name = nameOf(row)
            if name ~= "" then
                local id, other = root(row.familyId or row.id), root("name:" .. name)
                if id ~= other then parent[other] = id end
            end
        end
    end
    local families = {}
    for _, row in ipairs(rows) do
        if row.published and row.token then
            local id = root(row.familyId or row.id)
            local family = groups[id]
            if not family then
                family = {rows = {}, index = 1, linked = false}
                groups[id] = family
                families[#families+1] = family
            end
            if row.linked then family.linked = true end
            family.rows[#family.rows+1] = row
        end
    end
    for _, family in ipairs(families) do
        table.sort(family.rows, preferred)
        local restored
        for i, row in ipairs(family.rows) do
            -- A pre-grouping save can contain both an enabled and a disabled
            -- copy. Keep the pick, favouring the ruleset when both were chosen.
            local choice = choices[row.id]
            if choice and (not restored or (choice.enabled and not restored.enabled)) then
                restored, family.index = choice, i
            end
            lookup[row.slug] = {family = family, index = i}
        end
        -- Linking controls visibility and the preferred variant. Only players make picks.
        family.enabled = restored and restored.enabled or false
    end
    table.sort(families, function(a,b) return preferred(a.rows[1], b.rows[1]) end)
    return families, lookup
end

return Families
