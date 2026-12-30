local Extras = {}
local skill = "dz:supply:leaderSkills"

-- A custom deck can be renamed, translated or authored from scratch. Use the
-- published card types to recognise it and its catalogue ID to pack it once.
function Extras.collect(shared, piece, supply, slot)
    if slot ~= "custom" or supply.asset.type ~= "deck" or supply.membersTruncated
        or not (supply.members and supply.members[1]) then return false end
    for _, member in ipairs(supply.members) do
        if member.asset.type ~= "card-leaderability" then return false end
    end
    local id = supply.asset.id or supply.asset.slug
    shared.skills = shared.skills or {}
    if shared.skills[id] then return true end
    shared.skills[id] = true
    piece.GMNotes = skill
    for _, card in ipairs(piece.ContainedObjects or {}) do card.GMNotes = skill end
    shared[#shared + 1] = piece
    return true
end

-- Older tables have only a generic custom tag, lost when cards separate.
-- Match each card's own sheet even if TTS kept the whole deck's artwork.
local function skillCard(card, parent)
    if card.Name ~= "CardCustom" and card.Name ~= "Card" then return false end
    if card.GMNotes == skill then return true end
    if (card.GMNotes or "") ~= "" and card.GMNotes ~= "dz:supply:custom" then return false end
    local sheets = card.CustomDeck or {}
    local id = tonumber(card.CardID)
    local key = id and math.floor(id / 100)
    local sheet = key and (sheets[tostring(key)] or sheets[key])
    if key and not sheet and parent then sheet = parent[tostring(key)] or parent[key] end
    if not key then
        if not next(sheets) then sheets = parent or {} end
        local first, only = next(sheets)
        if first and not next(sheets, first) then sheet = only end
    end
    local address = (sheet and sheet.FaceURL or ""):match("^[^?]+") or ""
    return address:match("/leader%-skill%-cards/[%w_%.%-]+/card%.png$") ~= nil
end

function Extras.isSkill(data, inCase)
    if not data then return false end
    if data.Name ~= "Deck" and data.Name ~= "DeckCustom" then return skillCard(data) end
    -- A mixed stack can inherit the old deck's notes.
    if not (data.ContainedObjects and data.ContainedObjects[1]) then return false end
    local count = inCase and SharedCase.size(data) or #data.ContainedObjects
    for i = 1, count do
        if not skillCard(data.ContainedObjects[i], data.CustomDeck) then return false end
    end
    return true
end

local traitor, fate = "dz:traitors", "dz:supply:fate"
Extras.titles = {[traitor]="Traitors", [skill]="Leader Skills", [fate]="Fate"}

-- Only setup cares which piles can be combined. Players can freely store
-- other decks, including custom ones the ruleset doesn't know about.
function Extras.deposit(data)
    local role, n, total = nil, 0, 0
    for _, card in ipairs(data.ContainedObjects or {data}) do
        total = total + 1
        local tag = card.GMNotes
        if tag == traitor or tag == fate or skillCard(card, data.CustomDeck) then
            local kind = (tag == traitor or tag == fate) and tag or skill
            if role and kind ~= role then return false end
            n, role = n+1, kind
        end
    end
    if not role then return true end
    if n ~= total then return false end
    return true, role, Extras.titles[role]
end

function Extras.matches(data, role)
    if role == skill then return Extras.isSkill(data, true) end
    return data.GMNotes == role
end

local pending
function Extras.reveal(play, isFate)
    local s = play.opening
    local shown = isFate and "fateShown" or "skillsShown"
    local role = isFate and fate or skill
    if pending == s or (s[shown] and not s.skillsJoining) then return end
    local case = SharedCase.find()
    if not case or (case.held_by_color and case.held_by_color ~= "") then return end
    s[shown] = true
    local x = isFate and s.treachery == 0 and 0 or 1.38
    local z = #(s.players or {}) > 8 and 5.25 or 4
    local function arrange(piles)
        if pending ~= s then return end
        pending, s.skillsJoining = nil, nil
        local step = s.steps and s.steps[s.index]
        local phase = isFate and "treachery" or "traitors"
        if not piles or #piles == 0 or (s.steps and (not step or step.kind ~= phase)) then return end
        for _, piece in ipairs(piles) do
            if not Extras.matches(piece.getData(), role) then return end
        end
        local grouped = #piles == 1 and piles or group(piles)
        if not grouped or #grouped ~= 1 then return printToAll("Stack the cards face down and shuffle them.") end
        local deck = grouped[1]
        deck.setRotation({0, 180, 180})
        deck.setPosition({x, 0.57 + 0.0136 * math.max(1, deck.getQuantity()), z})
        if #piles > 1 then
            deck.setGMNotes(role)
            deck.setName(Extras.titles[role])
            deck.shuffle()
        end
    end
    local resume = s.skillsJoining
    pending, s.skillsJoining = s, true
    local function matches(data) return Extras.matches(data, role) end
    local marker = isFate and "dz:joining-fate" or "dz:joining-skills"
    if SharedCase.withdraw(case, matches, {x, 0.57, z}, arrange, marker, resume) and not isFate then
        s.skillBeside = true
    end
end

return Extras
