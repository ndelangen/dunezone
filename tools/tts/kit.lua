local function face(rows, key, id)
    for _, row in ipairs(rows or {}) do
        if row[key] == id then return row end
    end
    return {}
end

local function reserves(definition, warn, seat, place)
    local printed, total = {}, 0
    for index, troop in ipairs(definition.data.troops) do
        local art = face(definition.troops, "troopId", troop.troopId)
        if troop.count > 0 then
            if not art.front or (troop.hasBack and not art.back) then
                warn("Missing troop artwork for " .. troop.name)
            elseif total + troop.count > 500 then
                warn("Skipped " .. troop.name .. " because this seat would exceed 500 troops.")
            else
                total = total + troop.count
                printed[#printed + 1] = {index = index, art = art}
            end
        end
    end
    Planets.place(definition.data, printed, seat, place)
    local color = definition.data.themeColor
    for _, group in ipairs(printed) do
        local troop, art = definition.data.troops[group.index], group.art
        local key = seat .. ":" .. group.index
        local hint = "Type a number to set troops aside on the left. Drop them on your faction token to send them home."
        if group.plate then
            local plate = Medal.reserve(troop, group.plate)
            plate.GMNotes, plate.Nickname = "dz:reserve:" .. key, troop.name .. " reserves"
            plate.Locked, plate.DragSelectable, plate.Description = true, false, hint
            place(plate, group.x, group.z)
        end
        local pile = Pieces.tile(troop.name, art.front, art.back, group.width, true, color)
        if troop.count > 1 then pile.Name, pile.Number = "Custom_Tile_Stack", troop.count end
        if group.planet and group.planet ~= "" then hint = group.planet .. "\n" .. hint end
        pile.GMNotes, pile.Description = "dz:troop:" .. key, hint
        pile.Hands, pile.Snap, pile.Grid, pile.HideWhenFaceDown = false, false, false, false
        place(pile, group.x, group.z)
    end
    return printed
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
    local printed = reserves(definition, warn, seat, place)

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
