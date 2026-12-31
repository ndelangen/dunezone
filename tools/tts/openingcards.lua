local OpeningCards = {}
local skills = "dz:supply:leaderSkills"
local traitor, treachery = "dz:traitors", "dz:supply:treachery"
local fate = "dz:supply:fate"
local function center(s, role)
    if role == fate then return Decks.dealSpot(s, s.treachery == 0 and 0 or 1.38) end
    return Decks.dealSpot(s, role == skills and 1.38 or (s.skillBeside and -1.38 or 0))
end

-- The published front and back are enough for Pieces.deck to print a fresh
-- copy. Store no GUIDs, hand contents or order from the live deck.
local function publication(url)
    local prefix = api .. "images/"
    if type(url) ~= "string" or url:sub(1, #prefix) ~= prefix then return end
    local path, query = Pieces.jpgPath(url)
    return "/published/" .. path:sub(#prefix + 1) .. query
end

local function snapshot(piles, role, expected)
    local source = {}
    for _, data in ipairs(piles) do
        for _, card in ipairs(data.ContainedObjects or {data}) do
            if card.GMNotes == role and not card.ContainedObjects then
                local index = card.CardID and math.floor(card.CardID / 100)
                local sheets, parent = card.CustomDeck or {}, data.CustomDeck or {}
                local sheet = index and (sheets[tostring(index)] or sheets[index] or parent[tostring(index)] or parent[index])
                local face, reverse = Pieces.cardFaces(card, sheet)
                local front, back = publication(face), publication(reverse)
                if not front or not back then return end
                local print = {front=front, back=back}
                local priority = Pieces.battlePriority({memo=card.Memo})
                if priority < 3 then print.asset = {data={battlePriority=priority}} end
                source[#source+1] = print
            end
        end
    end
    if #source == 0 or (expected and #source ~= expected) then return end
    table.sort(source, function(a,b) return a.front < b.front end)
    return source
end

function OpeningCards.prepare(s, plan)
    s.dealt = {traitors={}, treachery={}, skills={}, fate={}}
    local decks = {}
    for _, data in ipairs(plan) do
        if data.Memo == "dz:shared" then
            for _, deck in ipairs(data.ContainedObjects or {}) do
                if deck.GMNotes == fate then
                    s.fate = true
                    s.fateCount = (s.fateCount or 0) + SharedCase.size(deck)
                    decks[#decks+1] = deck
                end
            end
        end
    end
    s.traitorSource = snapshot(plan, traitor, s.traitors)
    s.treacherySource = snapshot(plan, treachery, s.treachery)
    s.fateSource = snapshot(decks, fate, s.fateCount)
end

local function freshDeck(role, source, spot)
    local data = Pieces.deck(Extras.titles[role] or "Treachery", source)
    data.GMNotes = role
    for _, card in ipairs(data.ContainedObjects or {data}) do card.GMNotes = role end
    local t = data.Transform
    t.posX, t.posY, t.posZ, t.rotZ = spot[1], 0.57 + 0.0136 * #source, spot[3], 180
    return data
end

-- Build a single standard-size stack before TTS sees any of the scaled seat
-- packs. A manual deal keeps its original cards and their different backs.
function OpeningCards.centralize(s, plan)
    if s.manualTraitors or not s.traitorSource then return end
    for i = #plan, 1, -1 do
        local data = plan[i]
        if data.GMNotes == traitor then
            table.remove(plan, i)
        elseif data.Memo == "dz:shared" then
            for _, deck in ipairs(data.ContainedObjects or {}) do
                if Extras.matches(deck, skills) then s.skillBeside = true break end
            end
        end
    end
    plan[#plan+1] = freshDeck(traitor, s.traitorSource, center(s))
    s.centralTraitors = true
end

local inventory = runtime.createInventory(Extras.isSkill, Returns.inTransit)
local count = inventory.count
OpeningCards.kept = inventory.kept

local function inBag(data, role)
    for _, member in ipairs(data.ContainedObjects or {}) do
        if member.GMNotes == role or inBag(member, role) then return true end
    end
end

local function carried(piece)
    return runtime.hands.hasHolder(piece.held_by_color)
end

-- Only unopened faction packs may leave a shield automatically. Old saves
-- have no deal ledger and may contain a player's face-down choice already.
local function unopened(piece)
    if piece.getGMNotes() ~= traitor or piece.getData().Nickname ~= "Traitors" then return false end
    local p = piece.getPosition()
    for i = 1, #seats do
        local anchor = Tabletop.station(#seats, i, -5.04, -1.07)
        if (p.x-anchor.x)^2 + (p.z-anchor.z)^2 < 0.1^2 then return true end
    end
    return false
end

-- A role on the deck itself can be lost when the last two cards separate.
-- Check every member instead, and refuse to disturb an unrelated card.
local function scan(role, action, original, returned)
    local hand = inventory.hands(role)
    local private, held = hand.privateIds, hand.held
    local piles, total = {}, 0
    local firstDeal = action == "deal" and original and next(held) == nil
    for _, piece in ipairs(getObjects()) do
        if action == "reset" and (piece.type == "Bag" or piece.type == "Custom_Model_Bag")
            and inBag(piece.getData(), role) then
            return nil, "Take the " .. (Extras.titles[role] or "Treachery") .. " cards out of their bags before resetting."
        end
        local n = count(piece, role)
        if n > 0 and action ~= "reset" then
            local hidden = private[piece.getGUID()] or Tabletop.inHandOrHidden(piece)
            if hidden and not (firstDeal and unopened(piece)) then n = 0 end
        end
        if action == "deal" and n > 0 then
            local seen = Returns.count(piece, returned)
            if seen > 0 and seen < n then return nil, "Separate returned traitors from the draw pile first." end
            n = n - seen
        end
        if n > 0 then
            if n ~= math.max(1, piece.getQuantity()) then return nil, "Separate the mixed deck first." end
            if carried(piece) then return nil, "Set the cards down first." end
            if action ~= "reset" and (piece.getLock() or Motion.busy(piece)) then return nil, "Unlock the cards on the table first." end
            if (action == "deal" or action == "treachery" or action == "skills" or action == "fate") and not piece.is_face_down then
                return nil, "Turn the draw pile face down first."
            end
            piles[#piles + 1] = piece
            total = total + n
        end
    end
    return {piles=piles, count=total, held=held}
end

function OpeningCards.start(play)
    local s = play.opening
    if not s or play.queue then return end
    local legacy = not s.dealt
    s.dealt = s.dealt or {traitors={}, treachery={}}
    s.dealt.skills = s.dealt.skills or {}
    s.dealt.fate = s.dealt.fate or {}
    Returns.restore(play)
    -- Older saves can have their opening cards spread across hands and piles.
    local function recover(role, expected)
        local data = {}
        for _, piece in ipairs(getObjects()) do
            if count(piece, role) > 0 then
                if not expected then return end
                data[#data+1] = piece.getData()
            end
            if role == fate and SharedCase.shared(piece) then
                for _, deck in ipairs(piece.getData().ContainedObjects or {}) do
                    if deck.GMNotes == fate then data[#data+1] = deck end
                end
            end
        end
        return snapshot(data, role, expected)
    end
    if not s.traitorSource and (s.traitors or 0) > 0 then
        s.traitorSource = recover(traitor, s.traitors)
    end
    if not s.treacherySource and (s.treachery or 0) > 0 then
        s.treacherySource = recover(treachery, s.treachery)
    end
    -- Manual draws leave no ledger. Without an original count we can only
    -- trust the unopened supply that is still in the shared case.
    if s.fate and not s.fateSource and (s.fateCount or (not s.fateShown and not next(s.dealt.fate))) then
        s.fateSource = recover(fate, s.fateCount)
        if s.fateSource then s.fateCount = #s.fateSource end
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

local function stack(cards, role)
    if #cards.piles == 0 then return end
    for _, piece in ipairs(cards.piles) do piece.setRotation({0, 180, 180}) end
    local piles = #cards.piles == 1 and cards.piles or group(cards.piles)
    if not piles or #piles ~= 1 then return end
    local deck = piles[1]
    if Extras.titles[role] then
        deck.setGMNotes(role)
        if deck.type == "Deck" then deck.setName(Extras.titles[role]) end
    end
    return deck
end

-- Only older tables and manual deals still have original faction packs.
function OpeningCards.stage(play)
    local s = play.opening
    SharedCase.ensure()
    if s.traitorsPlaced or not s.dealt or next(s.dealt.traitors) or (s.traitors or 0) == 0 then return end
    local cards = scan(traitor, "deal", not s.centralTraitors, s.returned)
    if not cards then return end
    if cards.count ~= s.traitors or next(cards.held) then return end
    if s.centralTraitors then
        if #cards.piles ~= 1 then return end
        local pile = cards.piles[1]
        if pile.type == "Deck" then pile.shuffle() end
        s.traitorsPlaced, s.centralTraitors = true, nil
        return
    end
    local pile = stack(cards, traitor)
    if not pile then return end
    s.traitorsPlaced = true
    if pile.type == "Deck" then pile.shuffle() end
    Motion.home(pile, center(s), {0,180,180})
end

function OpeningCards.pack(play, done)
    local s = play.opening
    if s.skillsJoining then return done("Wait for the deck to land.") end
    local step = s.steps[s.index]
    local roles = step.kind == "treachery" and {fate} or {traitor, skills}
    local case = SharedCase.ensure()
    if not case or carried(case) then return done("Set the deck case down first.") end
    -- Give a simultaneous drop time to register in its destination zone.
    Wait.frames(function()
        local function remaining()
            if case.isDestroyed() then return nil, "Check the deck case." end
            local jobs, contents = {}, case.getData().ContainedObjects or {}
            for _, role in ipairs(roles) do
                local cards, issue = scan(role, "pack")
                if not cards then return nil, issue end
                local stored = 0
                for _, item in ipairs(contents) do
                    if Extras.matches(item, role) then stored = stored + 1 end
                end
                if cards.count > 0 or stored > 1 then
                    jobs[#jobs+1] = {count=cards.count,role=role}
                end
            end
            return jobs
        end
        local function store(jobs, i)
            local job = jobs[i]
            if not job then
                -- Another player may have returned a card while the last pile loaded.
                local late, issue = remaining()
                if not late or #late > 0 then return done(issue or "More cards arrived. Advance again to pack them.") end
                Returns.leave(play)
                return done()
            end
            local role = job.role
            local function combined(previous)
                if not previous then return done("Check the cards beside the case.") end
                local total = job.count
                for _, piece in ipairs(previous) do total = total + math.max(1, piece.getQuantity()) end
                local current, problem = scan(role, "pack")
                if not current or current.count ~= total then return done(problem or "Check the remaining cards.") end
                local pile = stack(current, role)
                if not pile then return done("Stack the remaining cards by type first.") end
                if pile.type == "Deck" then pile.shuffle() end
                SharedCase.store(case, pile, role, Extras.titles[role], function(reason)
                    if reason then return done(reason) end
                    store(jobs, i+1)
                end)
            end
            -- A previous attempt can have stored the first pile before
            -- another player returned a late card or the table reloaded.
            if case.isDestroyed() then return done("Check the deck case.") end
            local spot = center(s, role)
            spot[2] = 3
            SharedCase.withdraw(case, function(data) return Extras.matches(data, role) end, spot, combined)
        end
        local jobs, problem = remaining()
        if not jobs then return done(problem) end
        store(jobs, 1)
    end, 3)
end

local function resetDecks(s)
    local step = s.steps[s.index]
    if step and step.kind == "traitors" then
        return {{key="traitors", role=traitor, source=s.traitorSource, size=s.traitors}}
    end
    local decks = {}
    if step and step.kind == "treachery" then
        if (s.treachery or 0) > 0 then
            decks[#decks+1] = {key="treachery", role=treachery, source=s.treacherySource, size=s.treachery}
        end
        if s.fate then
            decks[#decks+1] = {key="fate", role=fate, source=s.fateSource, size=s.fateCount}
        end
    end
    return decks
end

function OpeningCards.canReset(s)
    local decks = resetDecks(s)
    for _, deck in ipairs(decks) do
        if not deck.source or #deck.source == 0 or #deck.source ~= deck.size then return false end
    end
    return #decks > 0
end

local function reset(play, done)
    local s = play.opening
    if not OpeningCards.canReset(s) then return done("This save needs the original cards to restore the deck.") end
    -- Check both inventories and build both replacements before removing any
    -- cards. In particular a mixed Fate pile must leave Treachery untouched.
    local decks = resetDecks(s)
    for _, deck in ipairs(decks) do
        local cards, issue = scan(deck.role, "reset")
        if not cards then return done(issue) end
        deck.old = cards.piles
        local spot = deck.role == treachery and Decks.treacherySpot(play) or center(s, deck.role)
        deck.data = freshDeck(deck.role, deck.source, spot)
    end
    for _, deck in ipairs(decks) do
        local ok, pile = pcall(spawnObjectData, {data=deck.data})
        if not ok or not pile then
            for _, other in ipairs(decks) do if other.pile then other.pile.destruct() end end
            return done("Could not restore the cards. The original cards are still in place.")
        end
        deck.pile = pile
    end
    if decks[1].role == traitor then
        Returns.leave(play)
        s.traitorsPlaced, s.centralTraitors = true, nil
    end
    for _, deck in ipairs(decks) do
        for _, old in ipairs(deck.old) do old.destruct() end
        s.dealt[deck.key] = {}
    end
    Wait.frames(function()
        for _, deck in ipairs(decks) do
            if deck.pile.isDestroyed() then return done("Check the restored deck.") end
            if deck.pile.type == "Deck" then deck.pile.shuffle() end
        end
        done()
    end, 12)
end

function OpeningCards.act(play, action, seat, done)
    local s = play.opening
    if s.skillsJoining then return done("Wait for the deck to land.") end
    if action == "reset" then return reset(play, done) end
    local roles = {deal=traitor, skills=skills, treachery=treachery, fate=fate}
    local role = roles[action]
    if not role or (role == fate and not s.fate) then return done("Choose a setup action.") end
    if action == "deal" and s.manualTraitors then return done("Deal this traitor deck by hand.") end
    local key = role == traitor and "traitors" or action
    local dealt = s.dealt[key]
    local cards, issue = scan(role, action, not s.traitorsPlaced and not next(dealt), s.returned)
    if not cards then return done(issue) end
    return runtime.deal.start({
        opening=s, seat=seat, seats=seats, kind=key, role=role, dealt=dealt, cards=cards,
        stack=stack, count=count, done=done,
        rescan=function() return scan(role, action, false, s.returned) end,
        home=function(pile, landed) Motion.home(pile, center(s, role), {0, 180, 180}, landed) end,
    })
end

return OpeningCards
