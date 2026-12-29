local Alliance = {}
local markers, rows, reserves = {}, {}, {}
local returns, flights, docks = {}, {}, {}
local brass, mint = Pieces.tint("#F3C57C"), Pieces.tint("#78D1CA")
-- Facing the shield from the board, negative X is on the right.
local cardX, cardZ, foot = -5.4, Tabletop.reserveDepth, 0.54
local depth, labelDepth = 7.6, 9.27
local instructions = "Drop on a faction crest to offer an alliance. Bring two alliance stands together to become allies."

local function well(seat)
    local data = Medal.reserve({vector="/obj/icon/alliance.obj"}, 1.34)
    data.GMNotes = "dz:alliancePlate:" .. seat
    data.Locked, data.DragSelectable, data.Tooltip = true, false, false
    return data
end

-- The plate and the foot each extend 0.125 units from their centre.
function Alliance.standHeight(scale)
    return 0.51 + 0.125 * (0.32 + foot) * scale
end

-- As in Dreamrules, the base and the native card move together. The
-- published front faces the table and the back faces the shield.
local function stand(card, token, name)
    -- At scale 0.9 the card is 2.75623 inches tall. Seat it just inside the groove.
    card.Transform = {
        posX=0, posY=0.117 + (2.75623 / 2 - 0.017) / foot, posZ=0, rotX=90, rotY=0, rotZ=0,
        scaleX=0.9/foot, scaleY=0.082, scaleZ=0.9/foot
    }
    card.Hands, card.HideWhenFaceDown = false, false
    return {
        Name="Custom_Model", Nickname=name .. " alliance", ChildObjects={card},
        Hands=false, Sticky=false, Snap=false, Grid=false, HideWhenFaceDown=false,
        Transform={rotX=0, rotY=0, rotZ=0, scaleX=foot, scaleY=foot, scaleZ=foot},
        ColorDiffuse=Pieces.tint("#FFFFFF"),
        CustomMesh={
            MeshURL=Pieces.model("/obj/medal/face.obj"), ColliderURL=Pieces.model("/obj/medal/collider.obj"),
            DiffuseURL=token and Pieces.image(token), MaterialIndex=3, TypeIndex=5, Convex=true, CastShadows=true,
            CustomShader={SpecularIntensity=0.055, SpecularSharpness=3, FresnelStrength=0}
        }
    }
end

-- A faction with no published alliance face can still negotiate with its crest.
function Alliance.place(place, seat, definition, warn)
    local name = definition.data.name or seats[seat]
    local card
    if definition.alliance and definition.cardbacks.alliance then
        local face = Pieces.deck("Alliance", {{front = definition.alliance, back = definition.cardbacks.alliance}})
        card = stand(face, definition.token, name)
    else
        local token = definition.token
        if not token then return warn("Missing alliance card and crest for " .. name) end
        card = Pieces.tile(name .. " alliance", token, nil, 1.34, false, definition.data.themeColor)
        card.Hands, card.HideWhenFaceDown, card.Transform.rotY = false, false, 0
        place({
            Name = "3DText", GMNotes = "dz:offerLabel:" .. seat, Locked = true, Tooltip = false, DragSelectable = false,
            Text = {Text = "Alliance", fontSize = 23, colorstate = brass},
            Transform = {rotX = 90, rotY = 180, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
        }, cardX - 1.48, cardZ)
        warn(name .. " has no published alliance card. Use the crest marked Alliance.")
    end
    card.GMNotes = "dz:alliance:" .. seat
    card.Description = instructions
    place(well(seat), cardX, cardZ)
    place(card, cardX, cardZ)
end

local function held(object)
    return object.held_by_color and object.held_by_color ~= ""
end

local function name(seat)
    local title = rows[seat].name:gsub("[%[%]<>%c]", "")
    return title .. " (" .. seats[seat] .. ")"
end

local function yaw(play, seat)
    return -(seat - 1) * 360 / play.count
end

-- Leave the stand and shipment row clear. Larger groups continue on
-- the far side of the planets, just beyond the spice wells.
local function besideReserves(index, count)
    if count <= 2 then
        local x = -6.05 + ((count + 1) / 2 - index) * 2.6
        return x, labelDepth, 1.34, x + 1.23
    end
    local first = math.min(count, math.max(4, math.ceil(count / 2)))
    if index <= first then
        local pitch = math.min(1.44, 5.3 / first)
        return -5.45 + ((first + 1) / 2 - index) * pitch, labelDepth, pitch - 0.1
    end
    local pitch = math.min(0.83, 4.52 / (count - first))
    return 3.25 + (index - first - 1) * pitch, 9.45, pitch - 0.08
end

local function slot(seat, index, count)
    local reserve = reserves[seat]
    if reserve and reserve.centered then return besideReserves(index, count) end
    -- Older saves keep their original plates on the left.
    local kinds = reserve and #(reserve.troops or {}) or 0
    local left = kinds >= 3 and 0.48 or kinds == 2 and -2.12 or -5.02
    local right = 1.46
    local pitch = math.min(2.04, (right - left) / count)
    if pitch >= 1.52 or (kinds >= 3 and count == 1) then
        local x = (left + right) / 2 + (index - (count + 1) / 2) * pitch
        return x, depth, math.min(1.7, pitch - 0.11), x
    end
    if index <= 9 then return 0.96 - (index - 1) * 1.03, 8.93, 0.86 end
    return 0.96 - (index - 10) * 0.89, 6.43, 0.73
end

local function home(item)
    local piece = item.object
    if piece.isDestroyed() or held(piece) then return end
    Motion.home(piece, item.home, {0, 180 + item.angle, 0})
end

local function remove(item)
    if item.object and not item.object.isDestroyed() then item.object.destruct() end
    if item.label and not item.label.isDestroyed() then item.label.destruct() end
end

function Alliance.open(play)
    local s = play.opening
    return not (s and s.steps and s.steps[s.index or 1])
end

local function place(play, item, i, count)
    local seat, ally = item.seat, item.ally
    local row = rows[item.other]
    local across, z, width, captionX = slot(seat, i, count)
    local scale = Tabletop.scale(play.count)
    local p = Tabletop.station(play.count, seat, across, z)
    local angle = yaw(play, seat)
    local tag = ally and ("dz:pact:ally:" .. item.pair.id .. ":" .. seat) or "dz:pact:offer:" .. item.pair.id
    item.angle, item.home = angle, {p.x, 0.62, p.z}
    local old = markers[tag]
    if old and old.object and not old.object.isDestroyed() then
        item.object, item.label = old.object, old.label
        local size = width * scale / 2
        if math.abs(item.object.getScale().x - size) > 0.001 then item.object.setScale({size, 1, size}) end
        if Alliance.open(play) and (not old.home or old.home[1] ~= p.x or old.home[3] ~= p.z) then home(item) end
    else
        if old then remove(old) end
        local title = ally and "Ally" or "Alliance offer"
        local tile = Pieces.tile(title .. "   /   " .. name(item.other), row.token, nil, width * scale, false, row.color)
        tile.GMNotes, tile.Hands, tile.Sticky, tile.HideWhenFaceDown = tag, false, false, false
        tile.DragSelectable, tile.Snap, tile.Grid = false, false, false
        tile.Description = ally and "Move this crest onto the map to leave the alliance."
            or seats[seat] .. " can flip to accept. Either faction can turn it to cancel."
        tile.CustomImage.CustomTile.Thickness = 0.17
        local t = tile.Transform
        t.posX, t.posY, t.posZ, t.rotY = p.x, 0.62, p.z, 180 + angle
        tile.AttachedVectorLines = {Pieces.trim(0.93, 0.176, 0.055, ally and mint or brass)}
        item.object = spawnObjectData({data = tile})
        item.object.highlightOn(ally and mint or brass, 1.5)
    end
    if captionX then
        local q = Tabletop.station(play.count, seat, captionX, labelDepth)
        if item.label and not item.label.isDestroyed() then
            item.label.setPosition({q.x, Motion.stowed(item.label) and item.label.getPosition().y or 0.54, q.z})
        else
            item.label = spawnObjectData({data = {
                Name = "3DText", GMNotes = "dz:relation:" .. tag, Locked = true, Tooltip = false, DragSelectable = false,
                Text = {Text = ally and "Ally" or "Offer", fontSize = 23, colorstate = ally and mint or brass},
                Transform = {posX=q.x, posY=0.54, posZ=q.z, rotX=90, rotY=angle, rotZ=0,
                    scaleX=scale, scaleY=scale, scaleZ=scale}
            }})
        end
        item.label.interactable = false
    elseif item.label and not item.label.isDestroyed() then
        item.label.destruct()
        item.label = nil
    end
    markers[tag] = item
end

-- Accepted crests come first. Offers keep their arrival order, even after
-- either participant accepts a different proposal.
local function show(play)
    local state, incoming = play.alliances, {}
    local function add(pair, seat, other, ally)
        local list = incoming[seat] or {}
        incoming[seat] = list
        list[#list+1] = {seat=seat, other=other, pair=pair, ally=ally}
    end
    for _, pair in ipairs(state.pairs) do
        add(pair, pair.from, pair.to, true)
        add(pair, pair.to, pair.from, true)
    end
    for _, pair in ipairs(state.offers) do add(pair, pair.to, pair.from, false) end
    local keep = {}
    for _, list in pairs(incoming) do
        for i, item in ipairs(list) do
            place(play, item, i, #list)
            keep[item] = true
        end
    end
    for tag, item in pairs(markers) do
        if not keep[item] then remove(item) markers[tag] = nil end
    end
end

-- Match loose cards from older saves by the faction ID on the published
-- face, even when the owner has handed the card to another player.
local function restoreCard(object)
    if object.type ~= "Card" then return end
    local data = object.getData()
    if not data.CardID or not data.CustomDeck then return end
    local key = math.floor(data.CardID / 100)
    local sheet = data.CustomDeck[tostring(key)] or data.CustomDeck[key]
    local id = sheet and (sheet.FaceURL or ""):match("/alliance%-cards/([%w_%-]+)/card%.png")
    if not id then return end
    local owner
    for seat, row in pairs(rows) do
        if id == (row.token or ""):match("/faction%-tokens/([%w_%-]+)/") then
            if owner then return end
            owner = seat
        end
    end
    if owner then
        object.setGMNotes("dz:alliance:" .. owner)
        object.setDescription(instructions)
    end
end

function Alliance.start(play)
    markers, rows, reserves, returns, flights, docks = {}, {}, {}, {}, {}, {}
    if not play.order then return end
    for _, row in ipairs(play.order) do rows[row.seat] = row end
    for _, row in ipairs(play.tanks or {}) do reserves[row.seat] = row end
    for _, object in ipairs(getObjects()) do
        local tag = object.getGMNotes() or ""
        if not play.alliances and tag == "" then restoreCard(object) end
        -- Reuse saved crests and captions. Their order in getObjects is arbitrary.
        local caption = tag:match("^dz:relation:(dz:pact:.*)$")
        if caption or tag:match("^dz:pact:") then
            local key, field = caption or tag, caption and "label" or "object"
            local item = markers[key] or {}
            if item[field] then object.destruct() else item[field] = object end
            markers[key] = item
        end
    end
    play.alliances = play.alliances or {offers={}, pairs={}, serial=0}
    returns = play.alliances.returning or {}
    show(play)
end

local function stopWatching(piece)
    local id = piece.getGUID()
    if not flights[id] then return end
    flights[id] = nil
    piece.unregisterCollisions()
end

local function floating(piece, hover)
    piece.use_gravity = not hover
    if piece.getComponentsInChildren then
        for _, collider in ipairs(piece.getComponentsInChildren("Collider")) do
            collider.set("isTrigger", hover)
        end
    end
end

local function returnStand(play, seat, piece)
    returns[piece.getGMNotes()] = nil
    stopWatching(piece)
    floating(piece, false)
    -- Flat cards from older saves keep their original landing spot.
    local old = piece.type == "Card" or not (reserves[seat] and reserves[seat].centered)
    local q = Tabletop.station(play.count, seat, old and 7.05 or cardX, old and depth or cardZ)
    local y = (old or not piece.getData().CustomMesh) and 0.74 or Alliance.standHeight(Tabletop.scale(play.count))
    local heading = (old and 180 or 0) + yaw(play, seat)
    local p, r = piece.getPosition(), piece.getRotation()
    local function aligned(angle) return math.abs((angle+180)%360-180) < 1 end
    if not Motion.busy(piece) and (p.x-q.x)^2 + (p.z-q.z)^2 < 0.04^2 and math.abs(p.y-y) < 0.04
        and aligned(r.x or 0) and aligned(r.y-heading) and aligned(r.z) then return end
    Motion.home(piece, {q.x, y, q.z}, {0, heading, 0})
end

-- The original tag stays with the stand. Each plate accepts the stand
-- that belongs there now, including after a pair changes or separates.
local function destinations(state)
    local partners, offers = {}, {}
    for _, pair in ipairs(state.pairs) do
        partners[pair.from], partners[pair.to] = pair.to, pair.from
    end
    for _, pair in ipairs(state.offers) do
        if pair.hover then offers[pair.from] = pair.to end
    end
    return partners, offers
end

local function hoverStand(play, piece, target, crest)
    if not crest then return end
    local p = crest.getPosition()
    if play.ring and play.ring[target] then
        local spot = (Ring.snap(play.ring[target]))
        p = {x=spot[1], z=spot[3]}
    end
    returns[piece.getGMNotes()] = nil
    stopWatching(piece)
    floating(piece, true)
    local function settle()
        if piece.isDestroyed() or held(piece) then return end
        floating(piece, true)
    end
    Motion.home(piece, {p.x, ringTop + 1.08, p.z}, {0, 180 + yaw(play, target), 0}, settle)
end

-- Only move stands whose assignment changed. Unrelated pieces can be in
-- a player's hand or partway through the ordinary ten-second return.
local function arrange(play, focus, moved)
    if not play.alliances or not Alliance.open(play) or play.queue then return end
    local partners, offers = destinations(play.alliances)
    if moved and not next(offers) then return end
    local pieces, nextDocks = {}, {}
    for _, piece in ipairs(getObjects()) do pieces[piece.getGMNotes() or ""] = piece end
    for seat in pairs(rows) do
        local piece = pieces["dz:alliance:" .. seat]
        local plate = pieces["dz:alliancePlate:" .. seat]
        local old, partner, target = docks[seat] or {}, partners[seat], offers[seat]
        nextDocks[seat] = {partner=partner, target=target}
        if plate and (not docks[seat] or old.partner ~= partner) then
            Medal.snap(plate, "dz:snap:alliance:" .. (partner or seat), 0)
        end
        if piece and not held(piece) and (focus == seat or old.partner ~= partner
            or old.target ~= target or (target and moved)) then
            if target then hoverStand(play, piece, target, pieces["dz:faction:" .. target])
            else returnStand(play, partner or seat, piece) end
        end
    end
    docks = nextDocks
end

function Alliance.reorder(play)
    arrange(play, nil, true)
end

local function later(play, seat, piece)
    if piece.type == "Card" or not (reserves[seat] and reserves[seat].centered) then return end
    local key, ticket = piece.getGMNotes(), {}
    returns[key] = ticket
    play.alliances.returning = returns
    Wait.time(function()
        if returns[key] ~= ticket then return end
        returns[key] = nil
        if piece.isDestroyed() or held(piece) or piece.getLock() or Motion.busy(piece) or not Alliance.open(play) then return end
        arrange(play, seat)
    end, 10)
end

function Alliance.pick(piece)
    returns[piece.getGMNotes()] = nil
    if piece.getGMNotes():match("^dz:alliance:%d+$") then
        stopWatching(piece)
        if piece.use_gravity == false then floating(piece, false) end
    end
end

-- Wait until all the opening pieces have landed. An old shipment may
-- still occupy the new well, and a player may have moved their stand.
function Alliance.restoreWells(play, pieces, place)
    local byTag = {}
    for _, piece in ipairs(pieces) do byTag[piece.getGMNotes() or ""] = piece end
    local scale = Tabletop.scale(play.count)
    local function clear(seat, piece)
        local target = Tabletop.station(play.count, seat, cardX, cardZ)
        for _, other in ipairs(pieces) do
            local p = other.getPosition()
            if other ~= piece and (p.x-target.x)^2 + (p.z-target.z)^2 < (1.22*scale)^2 then return false end
        end
        return true
    end
    local function align(seat, object, x, height)
        if not object or held(object) then return end
        local old = Tabletop.station(play.count, seat, x, 6.75)
        local p = object.getPosition()
        if (p.x-old.x)^2 + (p.z-old.z)^2 > 0.05^2 then return end
        local q = Tabletop.station(play.count, seat, x, cardZ)
        object.setPosition({q.x, height, q.z})
    end
    for seat, row in pairs(reserves) do
        local piece = byTag["dz:alliance:" .. seat]
        local plate = byTag["dz:alliancePlate:" .. seat]
        if row.centered and piece and piece.type ~= "Card" and not plate and clear(seat, piece) then
            align(seat, piece, cardX, piece.getData().CustomMesh and Alliance.standHeight(scale) or 0.74)
            align(seat, byTag["dz:offerLabel:" .. seat], cardX - 1.48, 0.51)
            local plan = {}
            place(plan, well(seat), cardX, cardZ, seat-1)
            plate = spawnObjectData({data=plan[1]})
            plate.interactable = false
        end
        if piece then piece.setDescription(instructions) end
        if plate and piece and piece.type ~= "Card" then
            local tag = "dz:snap:alliance:" .. seat
            if not piece.hasTag(tag) then piece.addTag(tag) end
            piece.use_snap_points = true
            -- Restore a pending return without disturbing older hand-placed stands.
            if returns[piece.getGMNotes()] then later(play, seat, piece) end
        end
    end
    arrange(play)
end

local function includes(pair, seat)
    return pair.from == seat or pair.to == seat
end

local function leave(state, seat)
    for i, pair in ipairs(state.pairs) do
        if includes(pair, seat) then table.remove(state.pairs, i) return end
    end
end

local function unite(play, pair)
    local state = play.alliances
    for i, offer in ipairs(state.offers) do
        if offer.id == pair.id then table.remove(state.offers, i) break end
    end
    -- Other offers remain answerable by their gold crests, but the two
    -- physical cards now belong on their partners' plates.
    for _, offer in ipairs(state.offers) do
        if includes(pair, offer.from) then offer.hover = nil end
    end
    leave(state, pair.from)
    leave(state, pair.to)
    pair.hover = nil
    state.pairs[#state.pairs+1] = pair
    show(play)
    arrange(play)
    printToAll(name(pair.from) .. " and " .. name(pair.to) .. " are allies.")
end

function Alliance.offer(play, from, to, color)
    local state = play.alliances
    if not Alliance.open(play) then return Tabletop.notify("Wait for the opening storm to finish before offering an alliance.", color) end
    if play.queue or not state or not rows[from] or not rows[to] or not rows[from].token or not rows[to].token then return end
    if from == to or not Tabletop.canAct(from, color) then return end
    for _, pair in ipairs(state.pairs) do
        if includes(pair, from) and includes(pair, to) then return printToColor("You are already allies.", color) end
    end
    for _, pair in ipairs(state.offers) do
        if pair.from == from and pair.to == to then return printToColor("Your offer still stands.", color) end
        if pair.from == to and pair.to == from then return printToColor("Flip their offer to accept it.", color) end
    end
    -- A single stand can hover in only one place. Keep older proposals
    -- available at the shield without stacking stands on the same crest.
    for _, offer in ipairs(state.offers) do
        if offer.from == from or offer.to == to then offer.hover = nil end
    end
    state.serial = state.serial + 1
    state.offers[#state.offers+1] = {from=from, to=to, id=state.serial, hover=true}
    show(play)
    arrange(play, from)
    printToAll(name(from) .. " offers an alliance to " .. name(to) .. ". Bring the stands together or flip the gold crest to accept.")
    return true
end

local function standSeat(piece)
    return tonumber(piece.getGMNotes():match("^dz:alliance:(%d+)$"))
end

local function meet(play, piece, other, below)
    local from, to = standSeat(piece), standSeat(other)
    if not from or not to or from == to or not rows[from] or not rows[to] then return end
    if held(other) or Motion.busy(other) or Tabletop.privateZone(other) or Tabletop.privateZone(piece) then return end
    local state = play.alliances
    for _, pair in ipairs(state.pairs) do
        if includes(pair, from) and includes(pair, to) then
            arrange(play, from)
            return true
        end
    end
    for _, pair in ipairs(state.offers) do
        if includes(pair, from) and includes(pair, to) then
            unite(play, pair)
            return true
        end
    end
    -- A low drop on the crest underneath another offer goes to the crest.
    if below then return end
    state.serial = state.serial + 1
    unite(play, {from=from, to=to, id=state.serial})
    return true
end

-- A dropped stand may touch the other base a moment after the drop.
-- Ignore collisions caused by a scripted return or a bump much later.
local function watchDrop(piece)
    if not piece.registerCollisions then return end
    local id, ticket = piece.getGUID(), {}
    flights[id] = ticket
    piece.registerCollisions(false)
    Wait.time(function()
        if flights[id] ~= ticket then return end
        if piece.isDestroyed() then flights[id] = nil else stopWatching(piece) end
    end, 1)
end

function Alliance.contact(play, piece, other)
    if not other or not flights[piece.getGUID()] or not standSeat(other) then return end
    if not play.alliances or play.queue or not Alliance.open(play) or held(piece) or Motion.busy(piece) then return end
    meet(play, piece, other)
end

local function identify(object)
    local item = markers[object.getGMNotes()]
    if item and not item.object.isDestroyed() and item.object.getGUID() == object.getGUID() then return item end
end

function Alliance.destroy(object, play)
    local tag = object.getGMNotes()
    local item = markers[tag]
    if not item or item.object.getGUID() ~= object.getGUID() then return end
    Wait.frames(function()
        -- Reflow and acceptance replace or retire the marker themselves.
        if markers[tag] == item and item.object.isDestroyed() then show(play) end
    end, 1)
end

function Alliance.drop(object, play, color)
    local item = identify(object)
    if item then
        local p = object.getPosition()
        if item.ally and Tabletop.canAct(item.seat, color) and p.x^2 + p.z^2 <= 15^2 then
            leave(play.alliances, item.seat)
            show(play)
            arrange(play)
            printToAll(name(item.seat) .. " ended the alliance with " .. name(item.other) .. ".")
        else
            home(item)
        end
        return true
    end
    local from = standSeat(object)
    if not from or not play.alliances or play.queue or not Alliance.open(play) then return end
    local p, target, contact = object.getPosition()
    local scale = Tabletop.scale(play.count)
    local ambiguous = false
    for _, piece in ipairs(getObjects()) do
        local to = tonumber(piece.getGMNotes():match("^dz:faction:(%d+)$"))
        local stand = standSeat(piece)
        if to or (stand and stand ~= from) then
            local q = piece.getPosition()
            local distance = (p.x-q.x)^2 + (p.z-q.z)^2
            if stand and distance <= (scale*.98)^2 and math.abs(p.y-q.y) <= 3*scale then
                if contact then ambiguous = true break end
                contact = piece
            elseif to and distance <= piece.getScale().x^2 then
                if held(piece) or target or Tabletop.privateZone(piece) then ambiguous = true break end
                target = to
            end
        end
    end
    if ambiguous then
        arrange(play, from)
        return true
    end
    if contact then
        local below = target and contact.use_gravity == false and p.y <= contact.getPosition().y + .3
        if meet(play, object, contact, below) then return true end
    end
    if target then
        if not Alliance.offer(play, from, target, color) then arrange(play, from) end
    else
        watchDrop(object)
        later(play, from, object)
    end
    return true
end

function Alliance.rotate(object, flip, oldFlip, play, color)
    local item = identify(object)
    if not item then return end
    local state, pair = play.alliances, item.pair
    local accept = flip ~= oldFlip
    local recipient = Tabletop.canAct(pair.to, color)
    if not item.ally and not held(object) and not Tabletop.privateZone(object)
        and (recipient or (not accept and Tabletop.canAct(pair.from, color))) then
        for i, open in ipairs(state.offers) do
            if open.id == pair.id then
                if accept then unite(play, pair) break end
                table.remove(state.offers, i)
                if recipient and seats[pair.from] ~= color then
                    printToAll(name(pair.to) .. " declined the offer from " .. name(pair.from) .. ".")
                else
                    printToAll(name(pair.from) .. " withdrew the offer to " .. name(pair.to) .. ".")
                end
                show(play)
                arrange(play)
                break
            end
        end
    else
        Wait.frames(function()
            if object.isDestroyed() then return end
            local current = identify(object)
            if current then home(current) end
        end, 16)
    end
    return true
end

return Alliance
