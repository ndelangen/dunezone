local OpeningCards = {}
local traitor, treachery = "dz:traitors", "dz:supply:treachery"
-- A second row of crests needs an extra card width of clear space.
local function center(s)
    return {0, 1.15, #(s.players or {}) > 8 and 5.25 or 4}
end

-- The published front and back are enough for Pieces.deck to print a fresh
-- copy. Store no GUIDs, hand contents or order from the live deck.
local function publication(url)
    local prefix = api .. "images/"
    if type(url) ~= "string" or url:sub(1, #prefix) ~= prefix then return end
    return "/published/" .. url:sub(#prefix + 1):gsub("%.png", ".jpg")
end

local function snapshot(s, piles)
    local source = {}
    for _, data in ipairs(piles) do
        for _, card in ipairs(data.ContainedObjects or {data}) do
            if card.GMNotes == traitor then
                local index = card.CardID and math.floor(card.CardID / 100)
                local sheets = card.CustomDeck or data.CustomDeck
                local sheet = index and sheets and (sheets[tostring(index)] or sheets[index])
                local front, back = publication(sheet and sheet.FaceURL), publication(sheet and sheet.BackURL)
                if not front or not back then return end
                source[#source+1] = {front=front, back=back}
            end
        end
    end
    if #source ~= s.traitors or #source == 0 then return end
    table.sort(source, function(a,b) return a.front < b.front end)
    s.traitorSource = source
end

function OpeningCards.prepare(s, plan)
    s.dealt = {traitors={}, treachery={}}
    local decks = {}
    for _, data in ipairs(plan) do
        if data.GMNotes == traitor then decks[#decks+1] = data end
    end
    snapshot(s, decks)
end

local function count(piece, role)
    if piece.type == "Card" then return piece.getGMNotes() == role and 1 or 0 end
    if piece.type ~= "Deck" then return 0 end
    local n = 0
    for _, entry in ipairs(piece.getObjects()) do
        if entry.gm_notes == role then n = n + 1 end
    end
    return n
end

local function hands(role)
    local private, held = {}, {}
    for _, color in ipairs(available) do
        local player = Player[color]
        if player and player.getHandObjects then
            for i = 1, player.getHandCount() do
                for _, object in ipairs(player.getHandObjects(i)) do
                    local id = object.getGUID()
                    if not private[id] then
                        private[id] = true
                        local n = count(object, role)
                        if n > 0 then held[color] = (held[color] or 0) + n end
                    end
                end
            end
        end
    end
    return private, held
end

-- Count only traitors. A card inside a hand can also be inside its shield,
-- and a hand can contain both loose cards and stacks.
function OpeningCards.kept()
    local private, held = hands(traitor)
    for _, piece in ipairs(getObjects()) do
        if (piece.type == "Card" or piece.type == "Deck") and not private[piece.getGUID()] then
            local n = count(piece, traitor)
            if n > 0 then
                -- Keep a hand withdrawal with its owner until release. Other
                -- players can still finish their own choices in the meantime.
                local owner = Returns.inTransit(piece)
                for _, zone in ipairs(piece.getZones()) do
                    if owner then break end
                    if zone.getGMNotes() == "dz:private" or zone.type == "FogOfWar" or zone.type == "FogOfWarTrigger" then
                        local data = zone.getData()
                        if not data.FogReverseHiding then owner = data.FogColor end
                    end
                end
                if owner then held[owner] = (held[owner] or 0) + n end
            end
        end
    end
    return held
end

-- Some tables have spare hands or additional homebrew hidden zones.
local function protected(piece)
    for _, zone in ipairs(piece.getZones()) do
        if zone.getGMNotes() == "dz:private" or zone.type == "Hand" or zone.type == "HandTrigger"
            or zone.type == "FogOfWar" or zone.type == "FogOfWarTrigger" then return true end
    end
end

local function inBag(data)
    for _, member in ipairs(data.ContainedObjects or {}) do
        if member.GMNotes == traitor or inBag(member) then return true end
    end
end

local function carried(piece)
    return piece.held_by_color and piece.held_by_color ~= ""
end

-- Clear the landing spot before the terrain rises. The positive X side
-- leaves the skills and the weather control on the opposite arc.
function OpeningCards.leave(play)
    local private = (hands(traitor))
    local spot = center(play.opening)
    local height = 1.15
    for _, piece in ipairs(getObjects()) do
        local n = count(piece, traitor)
        if n > 0 and n == math.max(1, piece.getQuantity()) and not private[piece.getGUID()]
            and not protected(piece) and not carried(piece) then
            local p = piece.getPosition()
            if (p.x-spot[1])^2 + (p.z-spot[3])^2 < 2^2 then
                piece.setRotation({0, 45, 180})
                piece.setPosition({14, height, 14})
                height = height + n * 0.0272
            end
        end
    end
end

-- A role on the deck itself can be lost when the last two cards separate.
-- Check every member instead, and refuse to disturb an unrelated card.
local function scan(role, action, original)
    local private, held = hands(role)
    local piles, total = {}, 0
    local firstDeal = action == "deal" and original and next(held) == nil
    for _, piece in ipairs(getObjects()) do
        if action == "reset" and (piece.type == "Bag" or piece.type == "Custom_Model_Bag")
            and inBag(piece.getData()) then
            return nil, "Take the traitors out of their bags before resetting."
        end
        local n = count(piece, role)
        if n > 0 then
            local hidden = private[piece.getGUID()] or protected(piece)
            if action == "reset" or not hidden or (firstDeal and piece.getGMNotes() == traitor) then
                if n ~= math.max(1, piece.getQuantity()) then return nil, "Separate the mixed deck first." end
                if carried(piece) then return nil, "Set the cards down first." end
                if action ~= "reset" and piece.getLock() then return nil, "Unlock the cards on the table first." end
                if (action == "deal" or action == "treachery") and not piece.is_face_down then
                    return nil, "Turn the draw pile face down first."
                end
                piles[#piles + 1] = piece
                total = total + n
            end
        end
    end
    return {piles=piles, count=total, held=held}
end

function OpeningCards.start(play)
    local s = play.opening
    if not s or play.queue then return end
    local legacy = not s.dealt
    s.dealt = s.dealt or {traitors={}, treachery={}}
    if not s.traitorSource and (s.traitors or 0) > 0 then
        local data = {}
        for _, piece in ipairs(getObjects()) do
            if count(piece, traitor) > 0 then data[#data+1] = piece.getData() end
        end
        snapshot(s, data)
    end
    if legacy then
        -- A completed deal in an old save may already have left the hand.
        for i, step in ipairs(s.steps or {}) do
            local dealt = s.dealt[step.kind]
            if dealt and i < s.index then
                for _, player in ipairs(s.players) do
                    dealt[tostring(player.seat)] = step.kind == "traitors" and s.count or player.count
                end
            end
        end
    end
end

local function reset(s, cards, done)
    if not s.traitorSource or #s.traitorSource ~= s.traitors then
        return done("This save needs all the original traitors to restore the deck.")
    end
    local data = Pieces.deck("Traitors", s.traitorSource)
    data.GMNotes = traitor
    for _, card in ipairs(data.ContainedObjects or {data}) do card.GMNotes = traitor end
    local t, spot = data.Transform, center(s)
    t.posX, t.posY, t.posZ, t.rotZ = spot[1], spot[2], spot[3], 180
    local pile = spawnObjectData({data=data})
    if not pile then return done("Could not restore the deck. Check the traitor cards.") end
    for _, old in ipairs(cards.piles) do old.destruct() end
    s.dealt.traitors = {}
    Wait.frames(function()
        if pile.isDestroyed() then return done("Check the restored traitor deck.") end
        done()
    end, 12)
end

local function recipients(s, action, seat, held)
    local orders, wanted, found = {}, 0, false
    local dealt = s.dealt[action == "deal" and "traitors" or "treachery"]
    for _, row in ipairs(s.players) do
        local key, color = tostring(row.seat), seats[row.seat]
        local n = action == "deal" and s.count or row.count
        if not seat or seat == row.seat then
            found = true
            if n > 0 and not dealt[key] then
                local player = Player[color]
                if not player or not player.getHandCount or player.getHandCount() < 1 then
                    return nil, "A player has no hand zone."
                end
                local present = held[color] or 0
                if present >= n then dealt[key] = present
                elseif present > 0 then return nil, "A hand already has part of this deal. Finish by hand."
                else
                    orders[#orders+1] = {count=n, color=color, key=key}
                    wanted = wanted + n
                end
            end
        end
    end
    if not found then return nil, "Choose a faction at this table." end
    return orders, wanted
end

function OpeningCards.act(play, action, seat, done)
    local s = play.opening
    local role = action == "treachery" and treachery or traitor
    if action == "deal" and s.manualTraitors then return done("Deal this traitor deck by hand.") end
    local key = role == traitor and "traitors" or "treachery"
    local dealt = s.dealt[key]
    local cards, issue = scan(role, action, not next(dealt))
    if not cards then return done(issue) end
    if action == "reset" then return reset(s, cards, done) end
    if action == "delete" then
        for _, piece in ipairs(cards.piles) do piece.destruct() end
        return done()
    end
    local orders
    if action ~= "collect" then
        if action ~= "deal" and action ~= "treachery" then return done("Choose a setup action.") end
        local wanted
        orders, wanted = recipients(s, action, seat, cards.held)
        if not orders then return done(wanted) end
        if wanted == 0 then return done() end
        if wanted > cards.count then
            return done("You need " .. wanted .. " cards. There are " .. cards.count .. " available.")
        end
        if role == treachery and #cards.piles ~= 1 then return done("Stack the treachery deck first.") end
    elseif cards.count == 0 then return done() end

    local piles = cards.piles
    for _, piece in ipairs(piles) do piece.setRotation({0, 180, 180}) end
    local grouped = #piles == 1 and piles or group(piles)
    if not grouped or #grouped ~= 1 then return done("Stack the cards together first.") end
    local pile, total = grouped[1], cards.count
    local function ready()
        return pile and not pile.isDestroyed() and not pile.getLock() and pile.is_face_down
            and not carried(pile)
            and count(pile, role) == total and math.max(1, pile.getQuantity()) == total
    end
    local function distribute()
        if not ready() then return done("Check the deck before continuing.") end
        if role == traitor and total > 1 then pile.shuffle() end
        for _, target in ipairs(orders or {}) do
            if not ready() then return done("Check the last deal and finish by hand.") end
            -- A save can outlive the native deal callback. Reserve the seat
            -- before issuing it, even if the player immediately discards.
            dealt[target.key] = target.count
            if pile.deal(target.count, target.color) == false then
                dealt[target.key] = nil
                return done("The hand transfer failed. Check the deck before dealing again.")
            end
            total = total - target.count
            if total == 1 and pile.remainder then pile = pile.remainder end
        end
        if not orders then return done() end
        Wait.frames(function() done() end, 30)
    end
    if role == treachery then return distribute() end
    Wait.frames(function()
        if not ready() then return done("Stack the traitor cards face down first.") end
        Motion.home(pile, center(s), {0, 180, 180}, function() Wait.frames(distribute, 12) end)
    end, 4)
end

return OpeningCards
