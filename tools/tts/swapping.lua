local Swapping = {}
local gold, pale, jade = "#CEAF72", "#EAE0BD", "#98C1BC"
local sun = "/vector/generic/sun.svg"
local ring = 11.55
local objects, active, redraft = {}, nil, false
local occupants = {}
local comparisons = {}
local dealing, repair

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
    if Seating.busy() then return true end
    for _, item in pairs(objects) do
        if not item.object.isDestroyed() and held(item.object) then return true end
    end
    return false
end

local function release(object)
    object.setLock(false)
    object.interactable = true
end

local function home(item)
    if not item.spawning then Motion.home(item.object, item.p, {0, item.yaw, 0}) end
end

local function put(key, data, p, rotation, options)
    options = options or {}
    local t = data.Transform
    local start = options.from or p
    t.posX, t.posY, t.posZ, t.rotY = start[1], start[2], start[3], rotation or 0
    if options.concealed then t.posY = -2 end
    if options.concealed or options.from then data.Locked = true end
    data.GMNotes = "dz:swap:" .. key
    data.Hands, data.Sticky, data.Snap, data.Grid = false, false, false, false
    data.DragSelectable = false
    local item = {p = p, yaw = t.rotY, spawning = options.from ~= nil}
    objects[key] = item
    if options.claim then item.object = options.claim(options.id, data) end
    item.object = item.object or spawnObjectData({data = data, callback_function = options.from and function()
        if objects[key] == item then
            item.spawning = nil
            home(item)
        end
    end})
    item.object.interactable = not data.Locked
    if options.from then Motion.stage(item.object, p) end
    return item
end

local function remove(key)
    local item = objects[key]
    objects[key] = nil
    if item and not item.object.isDestroyed() then item.object.destruct() end
end

local function label(key, text, p, size, color, angle)
    if key == "title" then
        local heading = Lettering.caption(text, 14, 0.0105, p[1], p[3])
        if heading then return put(key, heading, {p[1], heading.Transform.posY, p[3]}, angle) end
    end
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

local function disc(key, color, width, p)
    put(key, {
        Name = "backgammon_piece_white", ColorDiffuse = Pieces.tint(color), Locked = true, Tooltip = false,
        Transform = {rotX = 0, rotZ = 0, scaleX = width / 0.915, scaleY = 0.47,
            scaleZ = width / 0.919}
    }, p)
end

local function control(key, symbol, width, color, p, title, rotation)
    local data = Medal.control(symbol, width, color, title and "#312010" or gold)
    data.Nickname, data.Locked, data.Tooltip = title or "", not title or dealing ~= nil, title ~= nil
    put(key, data, p, rotation)
end

local function identify(pick, i)
    local name = pick.name .. " / " .. (pick.variantName or "Original")
    Inlay.set(i, pick)
    objects["crest:" .. i].object.setName(name)
    objects["target:" .. i].object.setName(name)
    write("name:" .. i, short(pick.name, 18) .. "   /   " .. short(pick.variantName or "Original", 14))
    write("targetName:" .. i, short(pick.name, #seats > 11 and 10 or 15))
end

local function showCrest(s, i, claim)
    local pick = s.picks[i]
    local crest = Medal.crest(pick, 4.1, false)
    local target = Medal.crest(pick, 3.12, false)
    crest.Description = "Turn to read your sheet. Drop an offer here to compare. Drop your crest on another to trade. Flip when ready."
    if dealing then crest.Nickname, target.Nickname = "", "" end
    put("crest:" .. i, crest, position(i, Tabletop.radius(#seats), 0.75), 180 + yaw(i),
        {concealed = dealing, claim = claim, id = pick.id}).seat = i
    target.Locked, target.Tooltip = true, false
    put("target:" .. i, target, position(i, ring, 0.73), 180 + yaw(i), {concealed = dealing})
    if dealing then
        control("seal:" .. i, sun, 3.12, "#142732", position(i, ring, 0.73), nil, 180 + yaw(i))
        write("seat:" .. i, seats[i])
    else
        identify(pick, i)
    end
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
        local pick = s.picks[offer.origin]
        local name = seats[offer.origin] .. " offers " .. pick.name .. " / " .. (pick.variantName or "Original")
        local old = objects[key]
        if old and old.width == width then
            old.object.setName(name)
            if old.p[1] ~= p[1] or old.p[3] ~= p[3] then
                old.p = p
                home(old)
            end
        else
            remove(key)
            local tile = Medal.crest(pick, width, false)
            tile.Nickname = name
            tile.Description = "Drop on your crest to compare the sheets. Flip to accept. Turn to decline or withdraw."
            local item = put(key, tile, p, 180 + yaw(target), {from = position(offer.origin, ring, 2.8)})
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
    end
    local prompt = ready == #seats and "Host, flip the sun to begin" or ready .. " of " .. #seats .. " ready"
    Swapping.message(prompt)
end

local function seatPlayers(s)
    Seating.assign(s.picks, function(unexpected)
        if active ~= s then return end
        if repair then return Swapping.create(s, true) end
        for color in pairs(unexpected or {}) do Swapping.check(s, color) end
        Swapping.check(s)
        if dealing then
            dealing = nil
            for i in ipairs(seats) do release(objects["crest:" .. i].object) end
            release(objects.start.object)
            release(objects.redraft.object)
        end
        refresh(s)
    end)
end

-- Stage the actual crests beneath the table so their art can load while the
-- brass sunbursts are still showing. Change faces as each disc passes edge-on.
local function reveal(s)
    local stage, remaining = objects, #seats
    local interval = math.min(0.35, 2.7 / (#seats - 1))
    local radius = Tabletop.radius(#seats)
    local function landed()
        if dealing ~= stage then return end
        remaining = remaining - 1
        if remaining > 0 then return end
        Wait.frames(function()
            if dealing == stage then seatPlayers(s) end
        end, 2)
    end
    Swapping.message("Dealing factions")
    for i in ipairs(seats) do
        local key = "seal:" .. i
        local target, crest = stage["target:" .. i], stage["crest:" .. i]
        local function travel(t, linear)
            if dealing ~= stage then return false end
            local arc = linear < 1 and math.sin(math.pi * linear) or 0
            local r = ring + (radius - ring) * t
            crest.object.setPosition(position(i, r, 1.12 - 0.37 * t + 3.1 * arc, 1.2 * arc))
            crest.object.setRotation({0, crest.yaw + 14 * arc, -9 * arc})
        end
        local function turn(t, linear)
            if dealing ~= stage then return false end
            local face, roll = stage[key], t * 180
            if t >= 0.5 then
                if face then
                    remove(key)
                    identify(s.picks[i], i)
                end
                face, roll = target, roll - 180
            end
            face.object.setPosition(position(i, ring, 0.73 + 2.1 * math.sin(math.pi * linear)))
            face.object.setRotation({0, face.yaw, roll})
        end
        Motion.run(0.5 + (i - 1) * interval, 0.6, turn, function()
            Motion.run(0, 0.66, travel, landed)
        end)
    end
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

local function checkSeats(s, color, savedGuests)
    local changed = {}
    for i, name in ipairs(seats) do
        local current = Seating.occupant(name)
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
    if Seating.busy() then return Seating.observe(color) end
    if active == s and checkSeats(s, color) and not dealing then refresh(s) end
end

local function valid(s, offer)
    local a, b = s.picks[offer.origin], s.picks[offer.target]
    return a and b and a ~= b and not a.ready and not b.ready and a.id == offer.fromId and b.id == offer.toId
end

-- Seat locations stay fixed. Move the original faction tokens.
local function exchange(prefix, a, b)
    local left, right = objects[prefix .. a], objects[prefix .. b]
    left.object, right.object = right.object, left.object
    left.object.setGMNotes("dz:swap:" .. prefix .. a)
    right.object.setGMNotes("dz:swap:" .. prefix .. b)
    home(left)
    home(right)
end

local function accept(s, offer)
    if not valid(s, offer) then return end
    local a, b = offer.origin, offer.target
    local first, second = objects["crest:" .. a].object, objects["crest:" .. b].object
    if held(first) or held(second) or first.getLock() or second.getLock() then
        return Swapping.message("Set both crests down first.")
    end
    expire(s, function(other)
        return other.origin == a or other.origin == b or other.target == a or other.target == b
    end)
    closeSheets(a)
    closeSheets(b)
    s.picks[a], s.picks[b] = s.picks[b], s.picks[a]
    exchange("crest:", a, b)
    exchange("target:", a, b)
    identify(s.picks[a], a)
    identify(s.picks[b], b)
    seatPlayers(s)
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

local function droppedOn(p)
    for i = 1, #seats do
        for _, r in ipairs({ring, Tabletop.radius(#seats)}) do
            local q = position(i, r, 0)
            local limit = r == ring and 2.18 or 3.2
            if (p.x - q[1])^2 + (p.z - q[3])^2 < limit^2 then return i end
        end
    end
end

function Swapping.drop(s, color, object)
    if dealing then return end
    local item, key = locate(object)
    if not item or object.getLock() then return end
    if Seating.busy() then return home(item) end
    Swapping.check(s)
    if objects[key] ~= item then return end
    local p, original = object.getPosition(), item.object
    if not s.busy and item.offer and canAct(color, item.offer.target) and valid(s, item.offer) then
        local seat = item.offer.target
        local q = position(seat, Tabletop.radius(#seats), 0)
        if (p.x - q[1])^2 + (p.z - q[3])^2 <= 2.45^2 then
            read(s, seat, color, item.offer)
        end
    elseif not s.busy and item.seat and canAct(color, item.seat) then
        local target = droppedOn(p)
        if target and target ~= item.seat then propose(s, item.seat, target) end
    end
    -- A reciprocal offer already sent the crest to its new seat.
    if item.object == original then home(item) end
end

function Swapping.rotate(s, object, spin, flip, color, oldSpin, oldFlip)
    if dealing then return end
    local item, key = locate(object)
    if not item or object.getLock() then return end
    Swapping.check(s)
    if objects[key] ~= item then return end
    local original = item.object
    Wait.frames(function()
        if objects[key] == item and item.object == original then home(item) end
    end, 16)
    if s.busy or Seating.busy() then return end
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

function Swapping.clear(keepInlays)
    active, objects, occupants, comparisons, dealing, repair = nil, {}, {}, {}, nil, nil
    Seating.cancel()
    if not keepInlays then Inlay.clear() end
    Sheets.clear()
    for _, object in ipairs(getObjects()) do
        if (object.getGMNotes() or ""):match("^dz:swap:") then object.destruct() end
    end
end

function Swapping.create(s, restoring, savedGuests, claim)
    local previous = active == s and occupants or {}
    Swapping.clear()
    active, occupants, s.offers = s, previous, s.offers or {}
    if not restoring then dealing = objects end
    checkSeats(s, nil, savedGuests)
    expire(s, function(offer) return not valid(s, offer) end)
    label("guide", "Drop the lamp in the ring for help.", {16.51, 0.55, -6.68}, 26, jade)
    label("title", "Faction trades", {0, 0.55, 4.6}, 62, gold)
    label("how", "Drop your crest on another to offer a trade.", {0, 0.55, 3.18}, 30, pale)
    label("reply", "Flip an offer to accept. Rotate it to decline.", {0, 0.55, 2.32}, 30, pale)
    control("start", sun, 2.65, "#B99B61", {0, 0.64, 0}, "Flip the sun to begin")
    control("redraft", "/vector/icon/hand.svg", 1.64, "#97A6A3", {-4, 0.64, 0}, "Redraft")
    label("back", "Redraft", {-4, 0.55, -1.32}, 28, jade)
    label("begin", "Begin", {0, 0.55, -1.91}, 30, gold)
    label("help", "Flip your crest when ready.", {0, 0.55, -3.27}, 35, pale)
    label("status", "", {0, 0.55, -4.55}, 39, jade)
    local radius = Tabletop.radius(#seats)
    for i in ipairs(seats) do
        local angle = yaw(i)
        disc("base:" .. i, dealing and "#233C45" or gold, 4.56, position(i, radius, 0.55))
        disc("rim:" .. i, gold, 3.45, position(i, ring, 0.55))
        label("targetName:" .. i, "", position(i, 9.18, 0.81), #seats > 11 and 27 or 35, pale, angle)
        label("seat:" .. i, "", position(i, 13.66, 0.94), 35, gold, angle)
        local scale = Tabletop.scale(#seats)
        -- The crest keeps its full diameter even at the narrowest seat.
        local title = math.max(2.99, 3.32 * scale)
        label("name:" .. i, "", position(i, radius - title, 0.56), math.floor(38 * scale), pale, angle)
        label("state:" .. i, "", position(i, radius - 4.76 * scale, 0.56), math.floor(32 * scale), jade, angle)
        label("read:" .. i, "", position(i, radius - 7.52 * scale, 0.56), math.floor(32 * scale), pale, angle)
        showCrest(s, i, claim)
    end
    if dealing then reveal(s) else
        -- A save can predate preferred colors or interrupt a seat change.
        -- Resolve it after the hand zones and the original occupants exist.
        refresh(s)
        seatPlayers(s)
    end
end

function Swapping.destroy(s, object)
    local item, key = locate(object)
    if not item or active ~= s then return end
    -- A deleted crest must not strand its player. Rebuild once after the destruction callbacks settle.
    local previous = objects
    dealing = nil
    objects[key] = nil
    if Seating.busy() then repair = true return end
    Wait.frames(function()
        if active == s and objects == previous then Swapping.create(s, true) end
    end, 1)
end

return Swapping
