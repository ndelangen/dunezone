local function face(rows, key, id)
    for _, row in ipairs(rows or {}) do
        if row[key] == id then return row end
    end
    return {}
end

local function reserves(definition, warn, seat)
    local bags, printed, total = {}, {}, 0
    for index, troop in ipairs(definition.data.troops) do
        local art = face(definition.troops, "troopId", troop.troopId)
        if troop.count > 0 then
            if not art.front or (troop.hasBack and not art.back) then
                warn("Missing troop artwork for " .. troop.name)
            elseif total + troop.count > 500 then
                warn("Skipped " .. troop.name .. " because this seat would exceed 500 troops.")
            else
                total = total + troop.count
                local contents = {}
                for i = 1, troop.count do
                    contents[i] = Pieces.tile(troop.name, art.front, art.back, 1, true, definition.data.themeColor)
                    contents[i].GMNotes = "dz:troop:" .. seat .. ":" .. index
                end
                local reserve = Pieces.bag(troop.name, contents, definition.data.themeColor)
                reserve.GMNotes = "dz:reserve:" .. seat .. ":" .. index
                reserve.Description = "Type the size of the stack you want beside this case. A lone troop there counts toward the total. Drop troops on your faction token to put them back."
                bags[#bags + 1] = reserve
                -- The wheel uses the same artwork and supply, including lone troops without a case.
                printed[#printed + 1] = {index = index, art = art}
            end
        end
    end
    return bags, printed
end

local function leaders(definition, warn, seat)
    local tiles, cards = {}, {}
    for _, leader in ipairs(definition.data.leaders) do
        local front = face(definition.leaders, "memberId", leader.memberId).front
        if front and definition.token then
            local tile = Pieces.tile(leader.name, front, definition.token, 1.95, false, definition.data.themeColor)
            tile.GMNotes = "dz:leader:" .. seat
            tiles[#tiles + 1] = tile
        else
            warn("Missing leader artwork for " .. leader.name)
        end
        local traitor = face(definition.traitors, "memberId", leader.memberId).front
        if traitor and definition.cardbacks.traitor then
            cards[#cards + 1] = {front = traitor, back = definition.cardbacks.traitor}
        else
            warn("Missing traitor artwork for " .. leader.name)
        end
    end
    return tiles, cards
end

return function(definition, variant, extras, spice, seat)
    local objects, warnings = {}, {}
    local function warn(message) warnings[#warnings + 1] = message end
    local function place(object, x, z)
        objects[#objects + 1] = {object = object, x = x, z = z}
    end

    local data = definition.data
    local name = variant.name .. " / " .. variant.variantName
    local bags, printed = reserves(definition, warn, seat)
    if #bags > 3 then
        local case = Pieces.bag("Reserves", bags, data.themeColor, definition.token)
        case.GMNotes = "dz:reserves:" .. seat
        place(case, -6.1, 7.6)
    else
        -- Show one actual troop beside its bag. A lone troop needs no bag.
        for i, bag in ipairs(bags) do
            local x = -6.1 + (i - 1) * 2.9
            local sample = table.remove(bag.ContainedObjects)
            if #bag.ContainedObjects > 0 then place(bag, x, 7.6) end
            place(sample, x - 1.4, 7.6)
        end
    end

    local tiles, cards = leaders(definition, warn, seat)
    if #tiles > 7 then
        local more = {}
        while #tiles > 7 do more[#more + 1] = table.remove(tiles) end
        place(Pieces.bag("More leaders", more, data.themeColor), -7.06, -0.46)
    end
    -- The wheel sits behind the first five leaders. Extras sit to its right.
    local count = math.min(5, #tiles)
    local step = 2
    for i, tile in ipairs(tiles) do
        local radius = 0.9
        tile.Transform.scaleX, tile.Transform.scaleZ = radius, radius
        if i <= count then
            place(tile, (i - (count + 1) / 2) * step, 3.48)
        else
            place(tile, (i - 4) * step, -0.46)
        end
    end
    if #cards > 0 then
        local deck = Pieces.deck("Traitors", cards)
        deck.GMNotes = "dz:traitors"
        deck.Transform.rotZ = 180
        place(deck, -5.04, -1.07)
    end
    Alliance.place(place, seat, definition, warn)

    Payments.place(place, seat, name, definition, spice, warn)
    if #extras > 0 then place(Pieces.bag("Extras", extras, data.themeColor, definition.token), -6.15, 2.77) end
    return objects, warnings, printed
end
