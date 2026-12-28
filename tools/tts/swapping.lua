local Swapping = {}
local gold, pale, jade = "#EDB96D", "#FFEBC4", "#76DED0"
local ring = 11.55
local objects, active, redraft = {}, nil, false
local occupants = {}
local comparisons = {}

local function position(seat, radius, height, side)
    local a = (seat - 1) * 2 * math.pi / #seats
    return {radius * math.sin(a) + (side or 0) * math.cos(a), height,
        -radius * math.cos(a) + (side or 0) * math.sin(a)}
end

local function yaw(seat)
    return -(seat - 1) * 360 / #seats
end

local function short(name, limit)
    name = name:gsub("[%[%]<>]", ""):gsub("%s+", " ")
    if #name <= limit then return name end
    return name:sub(1, limit - 1):gsub("[\194-\244][\128-\191]*$", "") .. "…"
end

local function canAct(color, seat)
    local holder = Player[seats[seat]]
    if holder and holder.seated then return seats[seat] == color end
    return Player[color] and Player[color].host
end

local function held(object)
    return object.held_by_color and object.held_by_color ~= ""
end

function Swapping.held()
    for _, item in pairs(objects) do
        if not item.object.isDestroyed() and held(item.object) then return true end
    end
    return false
end

local function home(item)
    local object = item.object
    if not object.isDestroyed() and not held(object) then
        object.setRotationSmooth({0, item.yaw, 0}, false, true)
        object.setPositionSmooth(item.p, false, false)
    end
end

local function put(key, data, p, rotation, from)
    local t = data.Transform
    local start = from or p
    t.posX, t.posY, t.posZ, t.rotY = start[1], start[2], start[3], rotation or 0
    data.GMNotes = "dz:swap:" .. key
    data.Hands, data.Sticky, data.Snap, data.Grid = false, false, false, false
    data.DragSelectable = false
    local item = {p = p, yaw = t.rotY}
    objects[key] = item
    item.object = spawnObjectData({data = data, callback_function = function()
        if objects[key] == item and from then home(item) end
    end})
    if data.Locked then item.object.interactable = false end
    return item
end

local function remove(key)
    local item = objects[key]
    objects[key] = nil
    if item and not item.object.isDestroyed() then item.object.destruct() end
end

local function label(key, text, p, size, color, angle)
    put(key, {
        Name = "3DText", Locked = true, Tooltip = false,
        Text = {Text = text, colorstate = Pieces.tint(color), fontSize = size},
        Transform = {rotX = 90, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
    }, p, angle)
end

local function write(key, text)
    local item = objects[key]
    if item and not item.object.isDestroyed() then item.object.TextTool.setValue(text) end
end

function Swapping.message(text)
    write("status", text)
end

local function disc(key, color, width, p, title, symbol)
    local item = put(key, {
        Name = "backgammon_piece_white", Nickname = title or "", ColorDiffuse = Pieces.tint(color),
        Locked = not title, Tooltip = title ~= nil,
        Transform = {rotX = 0, rotZ = 0, scaleX = width / 0.915, scaleY = title and 1.25 or 0.47,
            scaleZ = width / 0.919}
    }, p)
    if symbol then
        Wait.frames(function()
            if objects[key] == item then
                Pieces.relief(item.object, symbol, width * 0.73, 0.144, Pieces.tint("#312010"))
            end
        end, 2)
    end
end

local function token(pick, diameter, name, description)
    local tile = Pieces.tile(name, pick.token, nil, diameter, false, pick.color)
    tile.CustomImage.CustomTile.Thickness = 0.21
    tile.HideWhenFaceDown, tile.Description = false, description
    return tile
end

local function showCrest(s, i, from)
    local pick = s.picks[i]
    local name = pick.name .. " / " .. (pick.variantName or "Original")
    local crest = token(pick, 4.1, name, "Turn to read your sheet. Drop an offer here to compare. Drop your crest on another to trade. Flip when ready.")
    remove("crest:" .. i)
    put("crest:" .. i, crest, position(i, Tabletop.radius(#seats), 0.75), 180 + yaw(i), from).seat = i
    local target = token(pick, 3.12, name, "")
    target.Locked, target.Tooltip = true, false
    remove("target:" .. i)
    put("target:" .. i, target, position(i, ring, 1.01), 180 + yaw(i))
    write("name:" .. i, short(pick.name, 18) .. "   /   " .. short(pick.variantName or "Original", 14))
end

local function closeSheets(seat)
    comparisons[seat] = nil
    local other = Sheets.close("swap:" .. seat .. ":other")
    return Sheets.close("swap:" .. seat .. ":own") or other
end

local function readingHint(s, seat)
    local prefix = "swap:" .. seat
    local other = comparisons[seat]
    local note = objects["state:" .. seat].note
    local hint = "Turn your crest to read the sheet"
    if other and Sheets.reading(prefix .. ":other") then
        local pick = s.picks[other.origin]
        note = seats[other.origin] .. " offers " .. short(pick.name, 15) .. "   /   " .. short(pick.variantName or "Original", 14)
        hint = "Turn your crest to close the sheets"
    elseif Sheets.reading(prefix .. ":own") then
        hint = "Turn your crest to close the sheet"
    else
        for _, offer in ipairs(s.offers) do
            if offer.target == seat then hint = "Drop an offer on your crest to compare" break end
        end
    end
    write("read:" .. seat, hint)
    write("state:" .. seat, note)
end

local function read(s, seat, color, offer)
    local prefix = "swap:" .. seat
    local function hint() readingHint(s, seat) end
    if not offer and closeSheets(seat) then return hint() end
    local scale = Tabletop.scale(#seats)
    local function page(side, pick, x)
        local p = position(seat, Tabletop.radius(#seats), 0.56, x * scale)
        Sheets.show(prefix .. side, pick, color, {at = p, yaw = 180 + yaw(seat), scale = scale * 1.24}, hint)
    end
    page(":own", s.picks[seat], -5.04)
    if offer then
        comparisons[seat] = offer
        page(":other", s.picks[offer.origin], 5.04)
    end
    hint()
end

-- Start in the public strip. Further rows clear the brass edge and grow
-- towards the middle. At sixteen seats all fifteen offers still fit.
local function offerSpot(seat, index, count)
    local scale = Tabletop.scale(#seats)
    local columns = math.min(count, 5)
    local row = math.floor((index - 1) / columns)
    local n = math.min(columns, count - row * columns)
    local side = ((index - 1) % columns - (n - 1) / 2) * 2.1 * scale
    local depth = row == 0 and 8.44 or 10.77 + (row - 1) * 2.1
    return position(seat, Tabletop.radius(#seats) - depth * scale, 0.65, side), 1.68 * scale
end

local function showOffers(s, target, incoming)
    local hint = "reply:" .. target
    local scale, radius = Tabletop.scale(#seats), Tabletop.radius(#seats)
    local depth = #incoming > 0 and 6.46 or 7.52
    objects["read:" .. target].object.setPosition(position(target, radius - depth * scale, 0.56))
    if #incoming > 0 then
        if not objects[hint] then
            label(hint, "Flip to accept   /   Turn to decline", position(target, radius - 7.23 * scale, 0.56),
                math.floor(30 * scale), gold, yaw(target))
        end
    else
        remove(hint)
    end
    for i, offer in ipairs(incoming) do
        local key = "offer:" .. offer.origin .. ":" .. target
        local p, width = offerSpot(target, i, #incoming)
        local old = objects[key]
        if old and old.width == width then
            old.p = p
            home(old)
        else
            remove(key)
            local pick = s.picks[offer.origin]
            local name = seats[offer.origin] .. " offers " .. pick.name .. " / " .. (pick.variantName or "Original")
            local tile = token(pick, width, name, "Drop on your crest to compare the sheets. Flip to accept. Turn to decline or withdraw.")
            local item = put(key, tile, p, 180 + yaw(target), position(offer.origin, ring, 2.8))
            item.offer, item.width = offer, width
        end
    end
end

local function refresh(s)
    redraft = false
    local ready, incoming, outgoing = 0, {}, {}
    for i = 1, #seats do incoming[i] = {} end
    for _, offer in ipairs(s.offers) do
        table.insert(incoming[offer.target], offer)
        outgoing[offer.origin] = outgoing[offer.origin] or {}
        table.insert(outgoing[offer.origin], offer.target)
    end
    for i, name in ipairs(seats) do
        local pick = s.picks[i]
        local count = #incoming[i]
        showOffers(s, i, incoming[i])
        if pick.ready then ready = ready + 1 end
        local accent = pick.ready and jade or (count > 0 and gold or "#89653D")
        objects["rim:" .. i].object.setColorTint(Pieces.tint(accent))
        objects["base:" .. i].object.setColorTint(Pieces.tint(accent))
        write("seat:" .. i, name .. (pick.ready and "   /   Ready" or ""))
        local sent = outgoing[i] and #outgoing[i] or 0
        local note = "Open to trade"
        if count == 1 and sent == 0 then
            local source = incoming[i][1].origin
            note = seats[source] .. " offers " .. short(s.picks[source].name, 16)
        elseif sent == 1 and count == 0 then
            note = "Offered to " .. seats[outgoing[i][1]]
        elseif count + sent > 0 then
            note = count .. " received   /   " .. sent .. " sent"
        end
        objects["state:" .. i].note = pick.ready and "Ready" or note
        readingHint(s, i)
        write("targetName:" .. i, short(pick.name, #seats > 11 and 10 or 15))
    end
    local prompt = ready == #seats and "Host, flip the sun to begin" or ready .. " of " .. #seats .. " ready"
    Swapping.message(prompt)
end

-- An outstanding offer is for two particular variants. A trade invalidates all offers involving either seat.
local function expire(s, predicate)
    for i = #s.offers, 1, -1 do
        local offer = s.offers[i]
        if predicate(offer) then
            if comparisons[offer.target] == offer then closeSheets(offer.target) end
            table.remove(s.offers, i)
            remove("offer:" .. offer.origin .. ":" .. offer.target)
        end
    end
end

-- Saves only distinguish guest seats from seats the host can play. Steam
-- identities stay here for the lifetime of this deal.
function Swapping.guest(i)
    local holder = Player[seats[i]]
    if holder and holder.seated and not holder.host then return true end
end

local function occupant(name)
    local holder = Player[name]
    if not holder or not holder.seated then return false end
    local id = holder.steam_id
    if id and id ~= "" and id ~= "0" and id ~= 0 then return id end
    return true
end

local function checkSeats(s, color, savedGuests)
    local changed = {}
    for i, name in ipairs(seats) do
        local current = occupant(name)
        -- With no ID, a color selection is our evidence of a replacement.
        if (savedGuests and (savedGuests[i] or Swapping.guest(i)))
            or (occupants[i] ~= nil and occupants[i] ~= current)
            or (name == color and current == true) then
            changed[i], s.picks[i].ready = true, false
        end
        occupants[i] = current
    end
    if not next(changed) then return end
    for seat in pairs(changed) do closeSheets(seat) end
    expire(s, function(offer) return changed[offer.origin] or changed[offer.target] end)
    s.busy = false
    return true
end

function Swapping.check(s, color)
    if active == s and checkSeats(s, color) then refresh(s) end
end

local function valid(s, offer)
    local a, b = s.picks[offer.origin], s.picks[offer.target]
    return a and b and a ~= b and not a.ready and not b.ready and a.id == offer.fromId and b.id == offer.toId
end

local function accept(s, offer)
    if not valid(s, offer) then return end
    local a, b = offer.origin, offer.target
    if held(objects["crest:" .. a].object) or held(objects["crest:" .. b].object) then
        return Swapping.message("Set both crests down first.")
    end
    expire(s, function(other)
        return other.origin == a or other.origin == b or other.target == a or other.target == b
    end)
    closeSheets(a)
    closeSheets(b)
    s.picks[a], s.picks[b] = s.picks[b], s.picks[a]
    local radius = Tabletop.radius(#seats)
    showCrest(s, a, position(b, radius, 2.2, 1.3))
    showCrest(s, b, position(a, radius, 3.2, 1.3))
    refresh(s)
end

local function propose(s, a, b)
    if s.picks[a].ready then return Swapping.message("Flip your crest to reopen trading.") end
    if s.picks[b].ready then return Swapping.message(seats[b] .. " is ready.") end
    for _, offer in ipairs(s.offers) do
        if offer.origin == b and offer.target == a then return accept(s, offer) end
        if offer.origin == a and offer.target == b then
            expire(s, function(other) return other == offer end)
            return refresh(s)
        end
    end
    table.insert(s.offers, {origin = a, target = b, fromId = s.picks[a].id, toId = s.picks[b].id})
    refresh(s)
end

local function locate(object)
    local key = (object.getGMNotes() or ""):match("^dz:swap:(.+)$")
    local item = objects[key]
    if item and item.object.getGUID() == object.getGUID() then return item, key end
end

function Swapping.drop(s, color, object)
    local item, key = locate(object)
    if not item then return end
    Swapping.check(s)
    if objects[key] ~= item then return end
    local p = object.getPosition()
    home(item)
    if not s.busy and item.offer and canAct(color, item.offer.target) and valid(s, item.offer) then
        local seat = item.offer.target
        local q = position(seat, Tabletop.radius(#seats), 0)
        if (p.x - q[1])^2 + (p.z - q[3])^2 <= 2.45^2 then
            read(s, seat, color, item.offer)
        end
        return
    end
    if s.busy or not item.seat or not canAct(color, item.seat) then return end
    for i = 1, #seats do
        for _, r in ipairs({ring, Tabletop.radius(#seats)}) do
            local q = position(i, r, 0)
            local limit = r == ring and 2.18 or 3.2
            if (p.x - q[1])^2 + (p.z - q[3])^2 < limit^2 then
                if i ~= item.seat then propose(s, item.seat, i) end
                return
            end
        end
    end
end

function Swapping.rotate(s, object, spin, flip, color, oldSpin, oldFlip)
    local item, key = locate(object)
    if not item then return end
    Swapping.check(s)
    if objects[key] ~= item then return end
    Wait.frames(function() if objects[key] == item then home(item) end end, 16)
    if s.busy then return end
    local seat, offer = item.seat, item.offer
    if offer then
        if flip ~= oldFlip and canAct(color, offer.target) then return accept(s, offer) end
        if spin ~= oldSpin and flip == oldFlip and (canAct(color, offer.origin) or canAct(color, offer.target)) then
            expire(s, function(other) return other == offer end)
            refresh(s)
        end
        return
    end
    if flip == oldFlip then
        if seat and spin ~= oldSpin and canAct(color, seat) then read(s, seat, color) end
        return
    end
    if seat and canAct(color, seat) then
        s.picks[seat].ready = not s.picks[seat].ready
        expire(s, function(other) return other.origin == seat or other.target == seat end)
        refresh(s)
    elseif Player[color].host and (key == "start" or key == "redraft") then
        if Swapping.held() then return Swapping.message("Set all crests down first.") end
        if key == "redraft" then
            if redraft then return "redraft" end
            redraft = true
            return Swapping.message("Flip Redraft again to undo the deal.")
        end
        redraft = false
        for _, pick in ipairs(s.picks) do
            if not pick.ready then return Swapping.message("Flip your crest when ready.") end
        end
        return "start"
    end
end

function Swapping.clear()
    active, objects, occupants, comparisons = nil, {}, {}, {}
    Sheets.clear()
    for _, object in ipairs(getObjects()) do
        if (object.getGMNotes() or ""):match("^dz:swap:") then object.destruct() end
    end
end

function Swapping.create(s, restoring, savedGuests)
    local previous = active == s and occupants or {}
    Swapping.clear()
    active, occupants, s.offers = s, previous, s.offers or {}
    checkSeats(s, nil, savedGuests)
    expire(s, function(offer) return not valid(s, offer) end)
    disc("bezel", "#BF8649", 29.7, {0, 0.56, 0})
    disc("felt", "#1D3A47", 29.28, {0, 0.67, 0})
    disc("inlay", "#112831", 16.3, {0, 0.78, 0})
    label("guide", "Drop in the ring for help.", {16.51, 0.55, -6.68}, 26, jade)
    label("title", "Faction trades", {0, 0.9, 4.6}, 62, gold)
    label("how", "Drop your crest on another to offer a trade.", {0, 0.9, 3.18}, 30, pale)
    label("reply", "Flip an offer to accept. Rotate it to decline.", {0, 0.9, 2.32}, 30, pale)
    disc("start", "#FFD178", 2.65, {0, 1.01, 0}, "Flip the sun to begin", "/vector/generic/angular-sunburst.svg")
    disc("redraft", "#72C3B9", 1.64, {-4, 1.01, 0}, "Redraft", "/vector/icon/hand.svg")
    label("back", "Redraft", {-4, 0.9, -1.32}, 28, jade)
    label("begin", "Begin", {0, 0.9, -1.91}, 30, gold)
    label("help", "Flip your crest when ready.", {0, 0.9, -3.27}, 35, pale)
    label("status", "", {0, 0.9, -4.55}, 39, jade)
    local radius = Tabletop.radius(#seats)
    for i in ipairs(seats) do
        local angle = yaw(i)
        disc("base:" .. i, gold, 4.56, position(i, radius, 0.55))
        disc("rim:" .. i, gold, 3.45, position(i, ring, 0.78))
        label("targetName:" .. i, "", position(i, 9.18, 0.81), #seats > 11 and 27 or 35, pale, angle)
        label("seat:" .. i, "", position(i, 13.66, 0.94), 35, gold, angle)
        local scale = Tabletop.scale(#seats)
        -- The crest keeps its full diameter even at the narrowest seat.
        local title = math.max(2.99, 3.32 * scale)
        label("name:" .. i, "", position(i, radius - title, 0.56), math.floor(38 * scale), pale, angle)
        label("state:" .. i, "", position(i, radius - 4.76 * scale, 0.56), math.floor(32 * scale), jade, angle)
        label("read:" .. i, "", position(i, radius - 7.52 * scale, 0.56), math.floor(32 * scale), pale, angle)
        showCrest(s, i, not restoring and position(i, ring, 2.2))
    end
    refresh(s)
end

function Swapping.destroy(s, object)
    local item, key = locate(object)
    if not item or active ~= s then return end
    -- A deleted crest must not strand its player. Rebuild once after the destruction callbacks settle.
    local previous = objects
    objects[key] = nil
    Wait.frames(function()
        if active == s and objects == previous then Swapping.create(s, true) end
    end, 1)
end

return Swapping
