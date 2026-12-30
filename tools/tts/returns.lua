local Returns = {}
local pending, released, collecting = {}, {}, {}
local screen = "dz:traitor:withdrawal"

local function active(play)
    local s = play and not play.queue and play.opening
    local step = s and s.steps and s.steps[s.index]
    return step and step.kind == "traitors"
end

-- Decks gain and lose their own GUID when cards merge and split.
local function cards(piece)
    if piece.type == "Card" and piece.getGMNotes() == "dz:traitors" then
        return {piece.getGUID()}
    end
    if piece.type ~= "Deck" then return end
    local ids = {}
    for _, card in ipairs(piece.getObjects()) do
        if card.gm_notes ~= "dz:traitors" then return end
        ids[#ids+1] = card.guid
    end
    if #ids > 0 then return ids end
end

-- Skills share the private withdrawal gesture. Leave them where the
-- player drops them so they never merge into the ring's traitor stack.
local function skill(piece)
    return (piece.type == "Card" or piece.type == "Deck") and Extras.isSkill(piece.getData())
end

local function handOwner(piece)
    for _, color in ipairs(available) do
        local player = Player[color]
        if player and player.getHandObjects then
            for index = 1, player.getHandCount() do
                for _, item in ipairs(player.getHandObjects(index)) do
                    if item == piece then return color end
                end
            end
        end
    end
end

local function owner(piece)
    local color = handOwner(piece)
    if color then return color end
    for _, zone in ipairs(piece.getZones()) do
        if Tabletop.isHandOrHidden(zone) then return zone.getData().FogColor or true end
    end
end

local function ringSeat(play, color)
    for seat, player in ipairs(seats) do
        if player == color and play.ring and play.ring[seat] then return seat end
    end
end

local function remember(play, piece, color)
    local seat = ringSeat(play, color)
    if not seat then return end
    pending[piece.getGUID()] = pending[piece.getGUID()] or seat
    -- TTS reapplies the pointer's own flip while carrying a card.
    -- Hide the face during that frame and turn the pointer as well.
    if piece.attachHider then piece.attachHider(screen, true) end
    piece.held_flip_index = 12
    piece.setRotation({0, piece.getRotation().y, 180})
end

function Returns.pick(play, piece, color, container)
    if not active(play) or not color or color == "" then return end
    local ids = cards(piece) or (skill(piece) and {})
    if not ids then return end
    for _, guid in ipairs(ids) do released[guid] = nil end
    local source = container and not container.isDestroyed() and container or piece
    local from = owner(source)
    if from then
        local returned = play.opening.returned
        if returned then
            for _, guid in ipairs(ids) do returned[guid] = nil end
        end
        remember(play, piece, from == true and color or from)
    end
end

function Returns.withdraw(play, zone, piece)
    if not active(play) or not Tabletop.isHandOrHidden(zone) or not (cards(piece) or skill(piece)) then return end
    local color = piece.held_by_color
    if not color or color == "" then return end
    remember(play, piece, zone.getData().FogColor or color)
end

function Returns.inTransit(piece)
    local seat = pending[piece.getGUID()]
    return seat and seats[seat]
end

-- A manual return takes two frames to settle. Don't let another faction
-- draw it in the meantime, even if TTS has already grouped the cards.
function Returns.count(piece, returned)
    if not returned and not next(released) then return 0 end
    local n = 0
    for _, guid in ipairs(cards(piece) or {}) do
        if released[guid] or (returned and returned[guid]) then n = n + 1 end
    end
    return n
end

function Returns.destroy(piece)
    pending[piece.getGUID()] = nil
end

local function loose(piece)
    return not piece.isDestroyed() and not piece.getLock()
        and (not piece.held_by_color or piece.held_by_color == "") and not owner(piece)
end

local function near(piece, x, z)
    local p = piece.getPosition()
    return (p.x-x)^2 + (p.z-z)^2 < 1.5^2
end

local function place(piece, x, y, z, heading)
    -- A dragged card can still be spinning or travelling when TTS lets go.
    piece.setVelocity({0,0,0})
    piece.setAngularVelocity({0,0,0})
    piece.setRotation({0, heading, 180})
    piece.setPosition({x, y, z})
end

local function belongs(ids, returned, seat)
    for _, guid in ipairs(ids) do
        if returned[guid] ~= seat then return false end
    end
    return true
end

-- TTS can replace either card with a deck during these frames. Find the
-- survivors by their contents and group only this seat's loose returns.
local function collect(play, seat, x, z, heading)
    local returned = play.opening.returned
    local request = {}
    collecting[seat] = request
    Wait.frames(function()
        if collecting[seat] ~= request then return end
        collecting[seat] = nil
        if not active(play) or play.opening.returned ~= returned then return end
        local piles = {}
        for _, piece in ipairs(getObjects()) do
            if not piece.isDestroyed() and (piece.type == "Card" or piece.type == "Deck") and near(piece, x, z) then
                local ids = cards(piece)
                if ids and belongs(ids, returned, seat) and loose(piece) and not Motion.busy(piece) then
                    piles[#piles+1] = piece
                end
            end
        end
        if #piles < 2 then return end
        local stack = group(piles)
        if stack and #stack == 1 then place(stack[1], x, 1.05, z, heading) end
    end, 6)
end

local function spot(slot)
    local point, heading = Ring.snap(slot)
    -- The south sector shares its radial line with the opening deck case.
    local radius = slot == 4 and 11.2 or 12.6
    return point[1]*radius/ringRadius, point[3]*radius/ringRadius, heading
end

function Returns.restore(play)
    if not active(play) or not play.opening.returned then return end
    for _, seat in pairs(play.opening.returned) do
        local slot = play.ring and play.ring[seat]
        if slot and not collecting[seat] then collect(play, seat, spot(slot)) end
    end
end

local function sector(play, piece, ids, seat)
    local x, z, heading = spot(play.ring[seat])
    local height = 1.05
    for _, other in ipairs(getObjects()) do
        local stack = other ~= piece and cards(other)
        if stack and near(other, x, z) then height = height + #stack * 0.0272 end
    end
    place(piece, x, height + (#ids-1)*0.0136, z, heading)
    collect(play, seat, x, z, heading)
end

-- Only an explicit flip in a native hand takes this shortcut. Hidden zones
-- and cards already being dragged keep the normal pickup and drop behaviour.
function Returns.flip(play, piece)
    if not active(play) or piece.type ~= "Card" or piece.getGMNotes() ~= "dz:traitors" then return end
    local id = piece.getGUID()
    if pending[id] or piece.getLock() or (piece.held_by_color and piece.held_by_color ~= "") then return end
    local seat = ringSeat(play, handOwner(piece))
    if not seat then return end
    released[id] = nil
    local s = play.opening
    s.returned = s.returned or {}
    s.returned[id] = seat
    sector(play, piece, {id}, seat)
    return true
end

local function settle(play, piece, ids, release)
    local returned = play.opening.returned or {}
    local matching, sameSeat = false, true
    for _, guid in ipairs(ids) do
        if released[guid] == release then matching = true end
        local origin = released[guid]
        if (origin and origin.seat or returned[guid]) ~= release.seat then sameSeat = false end
    end
    if not matching or not loose(piece) then return end
    for _, guid in ipairs(ids) do
        if released[guid] == release then returned[guid] = release.seat end
    end
    play.opening.returned = returned
    if sameSeat then sector(play, piece, ids, release.seat) end
end

function Returns.drop(play, piece)
    local id = piece.getGUID()
    local seat = pending[id]
    pending[id] = nil
    if not seat then return end
    local public = not owner(piece)
    if public then piece.setRotation({0, piece.getRotation().y, 180}) end
    if piece.attachHider then piece.attachHider(screen, false) end
    if not active(play) then return end
    local ids = cards(piece)
    if not ids then return end
    -- Saving or picking up a public card again can cancel the delayed move.
    -- Record it now so a later deal can never draw it during that gap.
    if public then
        local s = play.opening
        s.returned = s.returned or {}
        for _, guid in ipairs(ids) do s.returned[guid] = seat end
    end
    local release = {seat=seat}
    for _, guid in ipairs(ids) do released[guid] = release end
    -- Wait for the destination hand or hidden zone to register the drop.
    Wait.frames(function()
        if not active(play) then return end
        if not piece.isDestroyed() then
            local current = cards(piece)
            if current then settle(play, piece, current, release) end
        else
            -- A native stack can replace the dropped object before this frame.
            for _, other in ipairs(getObjects()) do
                local current = cards(other)
                if current then settle(play, other, current, release) end
            end
        end
        for _, guid in ipairs(ids) do
            if released[guid] == release then released[guid] = nil end
        end
    end, 2)
    return true
end

function Returns.leave(play)
    released, collecting = {}, {}
    play.opening.returned = nil
    -- Keep the hider on a held card until its drop, even in the next phase.
    for id in pairs(pending) do
        local piece = getObjectFromGUID(tostring(id))
        if not piece or not piece.held_by_color or piece.held_by_color == "" then
            if piece and piece.attachHider then piece.attachHider(screen, false) end
            pending[id] = nil
        end
    end
end

return Returns
