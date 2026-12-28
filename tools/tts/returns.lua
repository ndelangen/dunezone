local Returns = {}
local pending, released = {}, {}
local radius = 12.6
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

local function private(zone)
    return zone.type == "Hand" or zone.type == "HandTrigger" or zone.getGMNotes() == "dz:hand"
        or zone.type == "FogOfWar" or zone.type == "FogOfWarTrigger" or zone.type == "FogOfWarZone"
        or zone.getGMNotes() == "dz:private"
end

local function owner(piece)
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
    for _, zone in ipairs(piece.getZones()) do
        if private(zone) then return zone.getData().FogColor or true end
    end
end

local function remember(play, piece, color)
    for seat, player in ipairs(seats) do
        if player == color and play.ring and play.ring[seat] then
            pending[piece.getGUID()] = pending[piece.getGUID()] or seat
            -- TTS reapplies the pointer's own flip while carrying a card.
            -- Hide the face during that frame and turn the pointer as well.
            if piece.attachHider then piece.attachHider(screen, true) end
            piece.held_flip_index = 12
            piece.setRotation({0, piece.getRotation().y, 180})
            return
        end
    end
end

function Returns.pick(play, piece, color, container)
    if not active(play) or not color or color == "" then return end
    local ids = cards(piece)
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
    if not active(play) or not private(zone) or not cards(piece) then return end
    local color = piece.held_by_color
    if not color or color == "" then return end
    remember(play, piece, zone.getData().FogColor or color)
end

function Returns.inTransit(piece)
    local seat = pending[piece.getGUID()]
    return seat and seats[seat]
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

local function sector(play, piece, ids, seat)
    local point, heading = Ring.snap(play.ring[seat])
    local x, z = point[1]*radius/ringRadius, point[3]*radius/ringRadius
    local height = 1.05
    for _, other in ipairs(getObjects()) do
        local stack = other ~= piece and cards(other)
        if stack and near(other, x, z) then height = height + #stack * 0.0272 end
    end
    piece.setRotation({0, heading, 180})
    piece.setPosition({x, height + (#ids-1)*0.0136, z})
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
    if not owner(piece) then piece.setRotation({0, piece.getRotation().y, 180}) end
    if piece.attachHider then piece.attachHider(screen, false) end
    if not active(play) then return end
    local ids = cards(piece)
    if not ids then return end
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

local function park(returned)
    if not next(returned) then return end
    local height = 1.15
    for _, piece in ipairs(getObjects()) do
        local ids = cards(piece)
        if ids and not near(piece, 0, 4) then
            local all = true
            for _, guid in ipairs(ids) do
                if not returned[guid] then all = false break end
            end
            if all and loose(piece) then
                piece.setRotation({0, 45, 180})
                piece.setPosition({12, height + (#ids-1)*0.0136, 16})
                height = height + #ids * 0.0272
            end
        end
    end
end

function Returns.leave(play)
    -- An outstanding hand withdrawal stays hidden until its eventual drop.
    local returned = play.opening.returned or {}
    play.opening.returned = nil
    if not next(released) then return park(returned) end
    -- A release just before Proceed still needs its destination zone checked.
    for guid in pairs(released) do returned[guid] = true end
    released = {}
    Wait.frames(function()
        if not active(play) then park(returned) end
    end, 2)
end

return Returns
