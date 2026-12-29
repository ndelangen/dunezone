local BidPeeks = {}

local labels = {
    current = "the current lot",
    waiting = "the waiting pile",
    treachery = "the treachery draw pile"
}

local function who(play, color)
    for seat, owner in ipairs(seats) do
        if owner == color then
            for _, row in ipairs(play.tanks or {}) do
                if row.seat == seat then return (row.name:gsub("[%[%]<>%c]", "")) .. " (" .. owner .. ")", seat end
            end
            return owner, seat
        end
    end
    return color
end

local function slotOf(play, object, slots)
    for key in pairs(labels) do
        if slots[key] == object and not slots.conflicts[key] then return key end
    end
    -- A player can hold the current lot away from its well to inspect it.
    if object.type == "Card" and object.held_by_color and object.held_by_color ~= ""
        and play.auction.current == object.getGUID() then return "current" end
end

-- TTS reports native peeks and container searches through separate object events.
-- A deck event identifies the pile. It cannot say which individual faces a player saw.
function BidPeeks.observe(play, player, action, targets, slots)
    if action ~= "peek" and action ~= "search" then return false end
    if not play.auction then return false end
    local color = type(player) == "string" and player or player.color
    local actor, seat = who(play, color)
    local changed = false
    for _, object in ipairs(targets) do
        local key = slotOf(play, object, slots)
        if key and object.is_face_down and (object.type == "Deck" or object.type == "Card" and action == "peek") then
            local audit = play.auction.peeks
            if not audit or audit.step ~= play.phaseStep then
                audit = {step = play.phaseStep, cards = {}, events = {}}
                play.auction.peeks = audit
            end
            local guid = object.type == "Card" and object.getGUID() or nil
            local event = {color = color, action = action, slot = key}
            local subject = labels[key]
            if guid and guid ~= "" then
                event.card = guid
                local names = audit.cards[guid] or {}
                audit.cards[guid] = names
                local known = false
                for _, prior in ipairs(names) do if prior == seat then known = true break end end
                if seat and not known then names[#names + 1] = seat end
                if key ~= "current" then subject = "the card in " .. subject end
            end
            audit.events[#audit.events + 1] = event
            local verb = action == "search" and " searched " or object.type == "Deck" and " peeked under " or " peeked at "
            printToAll(actor .. verb .. subject .. ".")
            changed = true
        end
    end
    return changed
end

function BidPeeks.names(play, lotGuid)
    local audit = play.auction and play.auction.peeks
    return audit and audit.step == play.phaseStep and audit.cards[lotGuid] or {}
end

return BidPeeks
