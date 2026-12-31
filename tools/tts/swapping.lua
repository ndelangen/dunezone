local Swapping = {}
local gold, pale = "#CEAF72", "#EAE0BD"
local instruction, status = Lettering.instruction, Lettering.status
local jade = status.ink
local sun = "/vector/generic/sun.svg"
local ring = 11.55
local objects, active, redraft = {}, nil, false
local occupants, departed = {}, {}
local comparisons = {}
local dealing, repair, warning, advance
local rulers = {}
local tradeControls = {"title", "back", "start", "startTitle", "redraft"}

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
    -- Dark glass still shows pieces if they sit directly under the play area.
    if options.concealed then t.posX, t.posY, t.posZ = table.unpack(Motion.below) end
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
    if key:match("^crest:") or key:match("^offer:") then item.object.measure_movement = true end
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

-- Give the first two offers almost as much space as the public crest.
-- With all fifteen offers on one mat, use three rows of five.
local function offerSlot(index, count)
    local diameter = count <= 2 and 3.08 or count <= 4 and 2.32 or 1.72
    local pitch = diameter + 0.4
    local row = math.floor((index - 1) / 5)
    local columns = math.min(count - row * 5, 5)
    local side = ((index - 1) % 5 - (columns - 1) / 2) * pitch
    return side, 7.92 + diameter / 2 + row * pitch, diameter
end

local function drawLines()
    local layer = objects.lines
    if not layer or layer.object.isDestroyed() then return end
    local lines = {}
    for i, line in ipairs(layer.routes or {}) do lines[i] = line end
    for _, ruler in pairs(rulers) do
        if ruler.path then lines[#lines+1] = ruler.path end
    end
    layer.object.setVectorLines(lines)
end

local function cancelLines(a, b)
    if not next(rulers) then return end
    if a then
        rulers[a] = nil
        if b then rulers[b] = nil end
    end
    if not a or not next(rulers) then rulers = {} end
    drawLines()
end

-- One pair of brass lines per revealed seat. Stop before the nearest
-- offer or caption so no line cuts across a piece, even on a full table.
local function routes(incoming, outgoing)
    local lines, scale = {}, Tabletop.scale(#seats)
    for i, color in ipairs(seats) do
        if objects["rim:" .. i].revealed then
            local count = incoming and #incoming[i] or 0
            local depth = 5.57
            if count > 0 then
                local _, row, diameter = offerSlot(count, count)
                depth = row + diameter / 2 + 0.36
            end
            local function stroke(side, width, ink)
                local a = position(i, ring + 2.75, 1.024, side)
                local b = position(i, Tabletop.radius(#seats) - depth * scale, 1.024, side)
                lines[#lines+1] = {points = {a, b}, color = ink, thickness = width}
            end
            if count > 0 or (outgoing and outgoing[i]) then
                local tint = stringColorToRGB(color)
                stroke(0, 0.22, {0.13 + tint.r * 0.58, 0.13 + tint.g * 0.58, 0.13 + tint.b * 0.58})
            end
            for _, side in ipairs({-0.16, 0.16}) do stroke(side, 0.06, {0.47, 0.38, 0.24}) end
        end
    end
    objects.lines.routes = lines
    drawLines()
end

local function identify(pick, i)
    local name = pick.name .. " / " .. (pick.variantName or "Original")
    Inlay.set(i, pick)
    objects["rim:" .. i].revealed = true
    if dealing then routes() end
    objects["crest:" .. i].object.setName(name)
    objects["target:" .. i].object.setName(name)
    write("name:" .. i, short(pick.name, 18) .. "   /   " .. short(pick.variantName or "Original", 14))
    write("targetName:" .. i, short(pick.name, #seats > 11 and 10 or 15))
end

local function showCrest(s, i, claim)
    local pick = s.picks[i]
    local crest = Medal.crest(pick, 4.1, false)
    local target = Medal.crest(pick, 3.12, false)
    crest.Description = "Drop your crest on another crest to offer a trade, or on an incoming offer to accept. Turn to read your sheet. Flip when ready." ..
        "\nFor a direct swap, bind Trade line to Tab in Game Keys. Start on opposite crests and hold Tab over the other crest for 0.6 seconds."
    if dealing then crest.Nickname, target.Nickname = "", "" end
    put("crest:" .. i, crest, position(i, Tabletop.radius(#seats), 0.75), 180 + yaw(i),
        {concealed = dealing, claim = claim, id = pick.id}).seat = i
    target.Locked, target.Tooltip = true, false
    put("target:" .. i, target, position(i, ring, 0.73), 180 + yaw(i), {concealed = dealing})
    if dealing then
        control("seal:" .. i, sun, 3.12, "#142732", Motion.below, nil, 180 + yaw(i))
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
    if repair then return end
    local prefix = "swap:" .. seat
    local other = comparisons[seat]
    local status = objects["state:" .. seat]
    local note = status.note
    local hint = status.incoming and "Drop your crest on an offer to accept" or ""
    if other and Sheets.reading(prefix .. ":other") then
        local pick = s.picks[other.origin]
        note = seats[other.origin] .. " offers " .. short(pick.name, 15) .. "   /   " .. short(pick.variantName or "Original", 14)
        hint = "Turn your crest to close both sheets"
    elseif Sheets.reading(prefix .. ":own") then
        note = "Turn your crest to close the sheet"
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

local function showOffers(s, target, incoming)
    local hint = "reply:" .. target
    local scale, radius = Tabletop.scale(#seats), Tabletop.radius(#seats)
    if #incoming > 0 then
        if not objects[hint] then
            label(hint, "F to accept   /   Q or E to decline", position(target, radius - 7.16 * scale, 0.56),
                math.floor(instruction.size * scale), instruction.ink, yaw(target))
        end
    else
        remove(hint)
    end
    for i, offer in ipairs(incoming) do
        local key = "offer:" .. offer.origin .. ":" .. target
        local side, depth, diameter = offerSlot(i, #incoming)
        local p = position(target, radius - depth * scale, 0.65, side * scale)
        local width = diameter * scale
        local pick = s.picks[offer.origin]
        local name = seats[offer.origin] .. " offers " .. pick.name .. " / " .. (pick.variantName or "Original")
        local old = objects[key]
        if old then
            old.object.setName(name)
            if old.width ~= width then
                old.width = width
                old.object.setScale({width / 2, 1, width / 2})
            end
            if old.p[1] ~= p[1] or old.p[3] ~= p[3] then
                old.p = p
                home(old)
            end
        else
            local tile = Medal.crest(pick, width, false)
            tile.Nickname = name
            tile.Description = "Press F or drop the receiving crest here to accept. Drop this offer on the crest to compare sheets. Turn to decline or withdraw."
            local item = put(key, tile, p, 180 + yaw(target), {from = position(offer.origin, ring, 2.8)})
            item.offer, item.width = offer, width
        end
    end
end

local function waiting(s)
    local missing = {}
    for i, pick in ipairs(s.picks) do
        if not pick.ready then missing[#missing + 1] = i end
    end
    return missing
end

local function showWaiting(s, missing)
    local first = missing[1]
    local name = short(s.picks[first].name, 16) .. " (" .. seats[first] .. ")"
    write("help", (#seats - #missing) .. " of " .. #seats .. " ready")
    Swapping.message("Waiting for " .. name .. (#missing > 1 and "  +" .. (#missing - 1) or ""))
end

local function pauseTrading()
    if objects.start.rotation then return end
    for _, key in ipairs(tradeControls) do
        local item = objects[key]
        item.rotation = item.object.getRotation()
        Motion.park(item.object)
    end
    for i in ipairs(seats) do objects["crest:" .. i].object.tooltip = false end
    for _, key in ipairs({"how", "reply", "help", "status"}) do write(key, "") end
end

local function refresh(s)
    if repair then return end
    -- A replacement crest can arrive while setup is still fetching the board.
    if s.busy then return pauseTrading() end
    if objects.start.rotation then
        SetupProgress.clear()
        for _, key in ipairs(tradeControls) do
            local item = objects[key]
            Motion.unpark(item.object, item.p, item.rotation)
            item.rotation = nil
        end
        for i in ipairs(seats) do objects["crest:" .. i].object.tooltip = true end
        Flat.enable(objects.start.object)
        Flat.enable(objects.redraft.object)
    end
    redraft, warning = false, nil
    local incoming, outgoing = {}, {}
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
        objects["state:" .. i].incoming = count > 0
        readingHint(s, i)
    end
    routes(incoming, outgoing)
    local missing = waiting(s)
    if #missing == 0 then
        write("how", "")
        write("reply", "")
        write("help", "Flip your crest to reopen trades.")
        Swapping.message("All factions ready")
    else
        advance = nil
        write("how", "Drop your crest on another to offer a trade.")
        write("reply", #s.offers > 0 and "Flip an offer to accept. Turn to decline." or "Turn your crest to read your sheet.")
        if #missing == 1 then
            showWaiting(s, missing)
        else
            write("help", "Flip a crest when ready.")
            Swapping.message((#seats - #missing) .. " of " .. #seats .. " ready")
        end
    end
end

function Swapping.loading(enabled)
    if not active or repair then return end
    if enabled then pauseTrading() else refresh(active) end
end

-- A timed-out color change can still land. Let the table keep the current
-- seats deliberately before any private cards are assigned to those colors.
local function confirmColors()
    local move = Seating.pending()
    if not move then return true end
    if warning then
        if not warning.allowed then return false end
        warning = nil
        return true
    end
    local from = move.from
    local prompt = {move = move}
    warning = prompt
    write("help", "TTS is switching " .. move.from .. " to " .. move.to .. ".")
    Swapping.message("Waiting for TTS")
    Wait.time(function()
        if warning ~= prompt then return end
        prompt.allowed = true
        write("reply", "If TTS moves you later, return to " .. from .. ".")
        Swapping.message("Click Start again to keep " .. from)
    end, 2)
    return false
end

local function seatPlayers(s)
    Seating.assign(s.picks, function()
        if active ~= s then return end
        if repair then return Swapping.create(s, true) end
        Swapping.check(s)
        if dealing then
            dealing = nil
            for i in ipairs(seats) do release(objects["crest:" .. i].object) end
        end
        refresh(s)
    end)
    if Seating.busy() and not s.busy then
        pauseTrading()
        SetupProgress.stage("Assigning seat colors")
    end
end

-- Turn each chosen print over in its draft slot, gather the sunbursts
-- at the centre and deal from the top. Only the faces move. The saved
-- assignments already exist, including any pick outside the visible tray.
local function gather(stage, i, origin)
    local face, seal = stage["target:" .. i].object, stage["seal:" .. i].object
    local p = origin and origin.p or {0, 1, 0}
    local level = 1.12 + 0.29 * (#seats - i)
    local lag = (i - 1) / (#seats - 1)
    local showing = origin ~= nil
    if showing then
        face.setScale({origin.radius, 1, origin.radius})
        face.setPosition(p)
        face.setRotation({0, 180, 0})
    end
    Motion.run(0.13 * lag, 0.67, function(t, linear)
        if dealing ~= stage then return false end
        local flip = math.min(1, linear * 1.75)
        if showing then
            -- A large search result and a small tray token must both
            -- match the reverse by the instant they turn edge-on.
            local radius = 1.56 + (origin.radius - 1.56) * math.max(0, 1 - 2*flip)
            face.setScale({radius, 1, radius})
            if flip >= 0.5 then
                showing = false
                face.setPosition(Motion.below)
            end
        end
        local piece = showing and face or seal
        local angle = t * 1.3
        local c, d = (1-t) * math.cos(angle), (1-t) * math.sin(angle)
        local lift = 2.45 * math.sin(math.pi * math.min(1, linear * 1.28))
        piece.setPosition({p[1]*c + p[3]*d, p[2] + (level-p[2])*t + lift, p[3]*c - p[1]*d})
        piece.setRotation({0, 180 + 90*t, 180 * (showing and flip or flip-1)})
    end)
    Motion.run(0.86 + lag * 0.31, 0.47, function(t, linear)
        if dealing ~= stage then return false end
        local arc = math.sin(math.pi * linear)
        local y = level + (0.73 - level) * t + arc * 1.42
        seal.setPosition(position(i, ring * t, y, -arc * 1.57))
        seal.setRotation({0, 270 + ((yaw(i)+90) % 360 - 180)*t, 7*arc})
    end)
end

local function reveal(s, origins)
    local stage, remaining = objects, #seats
    local interval = math.min(0.35, 2.14 / (#seats - 1))
    local radius = Tabletop.radius(#seats)
    pauseTrading()
    SetupProgress.stage("Dealing factions", 0, #seats)
    local function landed()
        if dealing ~= stage then return end
        remaining = remaining - 1
        SetupProgress.stage("Dealing factions", #seats - remaining, #seats)
        if remaining > 0 then return end
        Wait.frames(function()
            if dealing == stage then seatPlayers(s) end
        end, 2)
    end
    for i in ipairs(seats) do
        gather(stage, i, origins[s.picks[i].id])
        local key = "seal:" .. i
        local target, crest = stage["target:" .. i], stage["crest:" .. i]
        local function travel(t, linear)
            if dealing ~= stage then return false end
            local arc = linear < 1 and math.sin(math.pi * linear) or 0
            local r = ring + (radius - ring) * t
            crest.object.setPosition(position(i, r, 0.73 + 0.02 * t + 3.1 * arc, 1.2 * arc))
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
        Motion.run(1.38 + (i - 1) * interval, 0.6, turn, function()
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

local function checkSeats(s, savedGuests)
    local changed = {}
    for i, name in ipairs(seats) do
        local current = Seating.occupant(name)
        -- Hotseat can announce the same color again when control changes.
        if (savedGuests and (savedGuests[i] or Swapping.guest(i)))
            or (occupants[i] ~= nil and occupants[i] ~= current) then
            changed[i], s.picks[i].ready = true, false
        end
        occupants[i] = current
    end
    if not next(changed) then return end
    cancelLines()
    for seat in pairs(changed) do closeSheets(seat) end
    expire(s, function(offer) return changed[offer.origin] or changed[offer.target] end)
    s.busy = false
    return true
end

function Swapping.check(s, color, disconnected)
    -- A disconnect can precede the roster update, including during a trade.
    -- Remember the departure until the next check, even for an anonymous seat.
    if disconnected then
        for i, name in ipairs(seats) do
            if name == color then occupants[i] = departed end
        end
    end
    if color then cancelLines() end
    local reseated = Seating.observe(color)
    if Seating.busy() or active ~= s then return end
    -- A late switch keeps the same player but invalidates a setup that
    -- already assigned decks, screens and private hands to the old color.
    if reseated then
        s.busy = false
        cancelLines()
    end
    local resolved = warning and warning.move ~= Seating.pending()
    if (checkSeats(s) or reseated or resolved) and not dealing then refresh(s) end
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
    cancelLines(a, b)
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

local function proposal(s, a, b)
    return {origin = a, target = b, fromId = s.picks[a].id, toId = s.picks[b].id}
end

local function propose(s, a, b)
    if s.picks[a].ready then return Swapping.message("Flip your crest to reopen trading.") end
    if s.picks[b].ready then return Swapping.message(seats[b] .. " is ready.") end
    for _, offer in ipairs(s.offers) do
        if offer.origin == a and offer.target == b then
            expire(s, function(other) return other == offer end)
            return refresh(s)
        end
    end
    table.insert(s.offers, proposal(s, a, b))
    refresh(s)
end

-- A sender's crest identifies the trade even if another token covers it.
-- Away from the crests, only accept an unambiguous hit on a small offer.
local function incomingAt(s, seat, p, target)
    if target then
        local item = objects["offer:" .. target .. ":" .. seat]
        return item and item.offer
    end
    local match
    for _, offer in ipairs(s.offers) do
        if offer.target == seat then
            local item = objects["offer:" .. offer.origin .. ":" .. seat]
            if item and not item.object.isDestroyed() and not held(item.object) and not item.object.getLock() then
                local q = item.object.getPosition()
                if (p.x - q.x)^2 + (p.z - q.z)^2 <= (item.width / 2)^2 then
                    if match then return end
                    match = offer
                end
            end
        end
    end
    return match
end

local function locate(object)
    if repair then return end
    local key = (object.getGMNotes() or ""):match("^dz:swap:(.+)$")
    local item = objects[key]
    if item and item.object.getGUID() == object.getGUID() then return item, key end
end

local function droppedOn(p, exact)
    for i = 1, #seats do
        for _, prefix in ipairs({"target:", "crest:"}) do
            local item = objects[prefix .. i]
            local q = item and item.p
            local limit = prefix == "target:" and (exact and 1.56 or 2.18) or (exact and 2.05 or 3.2)
            if q and (p.x - q[1])^2 + (p.z - q[3])^2 < limit^2 then return i, q, limit end
        end
    end
end

-- TTS exposes both ends of a Game Key press, but no native ruler event.
-- Poll only while a seated player is holding Trade line over the table.
local function canMeasure(s, i)
    local item = objects["crest:" .. i]
    return not s.picks[i].ready and item and not item.object.isDestroyed()
        and not held(item.object) and not item.object.getLock()
end

local function aim(ruler, p, now)
    local target, q, radius = droppedOn(p, true)
    if target ~= ruler.target then ruler.target, ruler.since = target, now end
    local x, z = q and q[1] or p.x, q and q[3] or p.z
    if x == ruler.x and z == ruler.z then return false end
    ruler.x, ruler.z = x, z
    local a = ruler.start
    local dx, dz = x - a[1], z - a[3]
    local distance = math.sqrt(dx*dx + dz*dz)
    ruler.path = nil
    if distance > ruler.radius + (radius or 0) then
        -- Opposing strokes sit side by side and stop at the edge of each crest.
        local function point(d)
            return {a[1] + (d*dx - 0.1*dz)/distance, 1.53, a[3] + (d*dz + 0.1*dx)/distance}
        end
        ruler.path = {points={point(ruler.radius), point(distance - (radius or 0))},
            color=ruler.color, thickness=0.13}
    end
    return true
end

local function measure(s, batch)
    if rulers ~= batch or not next(batch) then return end
    if active ~= s or s.busy or Seating.busy() or dealing then return cancelLines() end
    Swapping.check(s)
    if rulers ~= batch then return end
    local now, changed = Time.time, false
    for i, ruler in pairs(batch) do
        local player = Player[ruler.player]
        if not player or not player.seated or not canMeasure(s, i) or now - ruler.started > 12 then
            batch[i], changed = nil, true
        else
            changed = aim(ruler, player.getPointerPosition(), now) or changed
        end
    end
    -- Sample both pointers before testing a pair. Passing over another
    -- player's crest, or releasing a line, never leaves an offer behind.
    for a, ruler in pairs(batch) do
        local b = ruler.target
        local other = b and b ~= a and batch[b]
        if other and other.target == a and now - math.max(ruler.since, other.since) >= 0.6 then
            accept(s, proposal(s, a, b))
            if Seating.busy() then return cancelLines() end
            break
        end
    end
    if changed then drawLines() end
    if next(batch) then Wait.frames(function() measure(s, batch) end, 3) end
end

local function tradeLine(color, hovered, p, released)
    -- A pointer draws one line. The two endpoints identify the trade.
    for seat, ruler in pairs(rulers) do
        if ruler.player == color then
            if released then cancelLines(seat) end
            return
        end
    end
    local s = active
    if released or not s or dealing or repair or s.busy or Seating.busy() or not p then return end
    Swapping.check(s)
    local i, q, radius = droppedOn(p, true)
    if not i or rulers[i] or not canMeasure(s, i) then return end
    if hovered then
        local _, key = locate(hovered)
        if key and key ~= "crest:" .. i and key ~= "target:" .. i
            and key ~= "rim:" .. i and key ~= "base:" .. i then return end
    end
    local start = not next(rulers)
    rulers[i] = {player=color, start=q, radius=radius, color=stringColorToRGB(color), started=Time.time}
    if start then measure(s, rulers) end
end

function Swapping.bind()
    if addHotkey then addHotkey("Trade line", tradeLine, true) end
end

function Swapping.drop(s, color, object)
    if dealing then return end
    local item, key = locate(object)
    if not item or object.getLock() then return end
    if Seating.busy() then return home(item) end
    Swapping.check(s)
    if objects[key] ~= item then return end
    local p, original = object.getPosition(), item.object
    if not s.busy and item.offer and valid(s, item.offer) then
        local seat = item.offer.target
        local q = position(seat, Tabletop.radius(#seats), 0)
        if (p.x - q[1])^2 + (p.z - q[3])^2 <= 2.45^2 then
            read(s, seat, color, item.offer)
        end
    elseif not s.busy and item.seat then
        local target = (droppedOn(p))
        local offer = incomingAt(s, item.seat, p, target)
        if offer then accept(s, offer)
        elseif target and target ~= item.seat then propose(s, item.seat, target) end
    end
    -- A reciprocal offer already sent the crest to its new seat.
    if item.object == original then home(item) end
end

function Swapping.press(s, object)
    if active ~= s or dealing or s.busy or Seating.busy() or not object or object.isDestroyed() then return end
    local _, key = locate(object)
    if key ~= "start" and key ~= "redraft" then return end
    Swapping.check(s)
    if Swapping.held() then return Swapping.message("Set all crests down first.") end
    advance = nil
    if key == "redraft" then
        if redraft then return "redraft" end
        if warning then refresh(s) end
        redraft = true
        return Swapping.message("Click Redraft again to undo the deal.")
    end
    redraft = false
    local missing = waiting(s)
    if #missing > 0 then return showWaiting(s, missing) end
    if confirmColors() then return "start" end
end

function Swapping.rotate(s, object, spin, flip, color, oldSpin, oldFlip)
    if dealing then return end
    local item, key = locate(object)
    if (key == "start" or key == "redraft") and flip ~= oldFlip then return Swapping.press(s, object) end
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
        if flip ~= oldFlip then return accept(s, offer) end
        if spin ~= oldSpin then
            expire(s, function(other) return other == offer end)
            refresh(s)
        end
        return
    end
    if flip == oldFlip then
        if seat and spin ~= oldSpin then read(s, seat, color) end
        return
    end
    if seat then
        s.picks[seat].ready = not s.picks[seat].ready
        cancelLines(seat)
        expire(s, function(other) return other.origin == seat or other.target == seat end)
        refresh(s)
        if s.picks[seat].ready and #waiting(s) == 0 then return "ready" end
    end
end

-- Arm once on the final flip. A new deal, reopened crest, seat change or
-- manual action cancels this attempt. A failed build waits for a retry.
function Swapping.whenReady(s, start)
    local ticket = {}
    advance = ticket
    local function check()
        if advance ~= ticket or active ~= s or s.busy or dealing then return end
        if repair or Swapping.held() then return Wait.time(check, .2) end
        if Swapping.press(s, objects.start.object) == "start" then start() end
    end
    Wait.time(check, 1.2)
end

function Swapping.clear(keepInlays, sameDeal)
    if not sameDeal then advance = nil end
    if active and not active.busy then SetupProgress.clear() end
    rulers, warning = {}, nil
    active, objects, occupants, comparisons, dealing, repair = nil, {}, {}, {}, nil, nil
    if not sameDeal then Seating.cancel() end
    if not keepInlays then Inlay.clear() end
    Sheets.clear()
    for _, object in ipairs(getObjects()) do
        if (object.getGMNotes() or ""):match("^dz:swap:") then object.destruct() end
    end
end

function Swapping.create(s, restoring, savedGuests, draw)
    -- Repairing a physical crest can't cancel a color change already sent to TTS.
    local sameDeal = active == s
    local previous = sameDeal and occupants or {}
    Swapping.clear(false, sameDeal)
    active, occupants, s.offers = s, previous, s.offers or {}
    if not restoring then dealing = objects end
    if checkSeats(s, savedGuests) and sameDeal then SetupProgress.clear() end
    expire(s, function(offer) return not valid(s, offer) end)
    put("lines", Lettering.support(0, 0), {0, -0.5, 0})
    label("title", "Faction trades", {0, 0.55, 4.6}, Lettering.heading.size, Lettering.heading.ink)
    label("how", "", {0, 0.55, 3.21}, instruction.size, instruction.ink)
    label("reply", "", {0, 0.55, 2.21}, instruction.size, instruction.ink)
    local function action(key, title, caption, x)
        local tile = put(key, Flat.shape(x, 0, 4.12, key=="start"), {x, Flat.y, 0})
        if not dealing and not s.busy then Flat.enable(tile.object) end
        local data = Flat.caption(caption, x, 0)
        put(title, data, {x, data.Transform.posY, data.Transform.posZ})
    end
    action("redraft", "back", "Redraft", -2.26)
    action("start", "startTitle", "Start", 2.26)
    label("help", "", {0, 0.55, -3.27}, instruction.size, instruction.ink)
    label("status", "", {0, 0.55, -4.55}, status.size, status.ink)
    local radius = Tabletop.radius(#seats)
    for i in ipairs(seats) do
        local angle = yaw(i)
        disc("base:" .. i, dealing and "#233C45" or gold, 4.56, position(i, radius, 0.55))
        disc("rim:" .. i, dealing and "#302921" or gold, 3.45, position(i, ring, 0.55))
        label("targetName:" .. i, "", position(i, 9.18, 0.81), #seats > 11 and 27 or 35, pale, angle)
        label("seat:" .. i, "", position(i, 13.66, 0.94), 35, gold, angle)
        local scale = Tabletop.scale(#seats)
        -- The crest keeps its full diameter even at the narrowest seat.
        local title = math.max(2.99, 3.32 * scale)
        label("name:" .. i, "", position(i, radius - title, 0.56), math.floor(38 * scale), pale, angle)
        label("state:" .. i, "", position(i, radius - 4.76 * scale, 0.56), math.floor(status.size * scale), status.ink, angle)
        label("read:" .. i, "", position(i, radius - 6.12 * scale, 0.56), math.floor(instruction.size * scale), instruction.ink, angle)
        showCrest(s, i, draw and draw.claim)
    end
    if dealing then reveal(s, draw.origins) else
        -- A save can predate preferred colors or interrupt a seat change.
        -- Resolve it after the hand zones and the original occupants exist.
        refresh(s)
        seatPlayers(s)
    end
end

function Swapping.destroy(s, object)
    local item, key = locate(object)
    if not item or active ~= s then return end
    cancelLines()
    -- A deleted crest must not strand its player. Rebuild once after the destruction callbacks settle.
    local previous = objects
    dealing, repair = nil, true
    objects[key] = nil
    if Seating.busy() then return end
    Wait.frames(function()
        if active == s and objects == previous then Swapping.create(s, true) end
    end, 1)
end

return Swapping
