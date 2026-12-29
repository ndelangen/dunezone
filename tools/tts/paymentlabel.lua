local PaymentLabel = {}

-- A custom name must fit on one line and leave TTS's text formatting alone.
local function clean(text)
    return (text or ""):gsub("[%[%]<>]", ""):gsub("[%s%c]+", " "):match("^%s*(.-)%s*$")
end

function PaymentLabel.faction(play, seat)
    if not seat or seat == 0 then return "the bank" end
    for _, member in ipairs(play.order or play.tanks or {}) do
        if member.seat == seat then
            local name = clean(member.name)
            if name ~= "" then return name end
        end
    end
    return seats[seat] or ("Seat " .. seat)
end

-- History numbers each public lot once, even if the host restarts it.
-- The winning bid still belongs to that lot until the next one opens.
local function lot(play, phase)
    local auction, bid = play.auction, play.bidder
    if not auction or not bid or not bid.lot or bid.unsold or auction.prepared
        or not (bid.turn or bid.high) or bid.lot ~= auction.current
        or auction.lotStep ~= play.phaseStep or auction.lotGuid ~= bid.lot
        or not auction.number or auction.number < 1 then return end
    local bidding = phase.id == "bidding" and not phase.before
    if bid.manualStep then
        local extra = auction.standalone
        if bid.manualStep == play.phaseStep and (bidding or extra and extra.step == play.phaseStep) then
            return "Lot " .. auction.number
        end
    elseif bidding then
        return "Card " .. auction.number
    end
end

local function when(play)
    local opening = play.opening
    local setup = opening and opening.steps and opening.steps[opening.index]
    if setup then
        local title = clean(setup.title)
        return title ~= "" and "Setup · " .. title or "Setup"
    end
    local phases, step = play.phases, play.phaseStep or 0
    if not phases or #phases == 0 then return end
    local phase = phases[step % #phases + 1]
    local turn = play.suddenDeath and "Sudden death" or ("Turn " .. (1 + math.floor(step / #phases)))
    local title = clean(phase.label)
    if not phase.before and (title == "" or title == phase.id) then
        title = (clean(phase.id):gsub("-", " "):gsub("^%l", string.upper))
    end
    local parts = {turn}
    if title ~= "" then parts[#parts+1] = title end
    parts[#parts+1] = lot(play, phase)
    return table.concat(parts, " · ")
end

function PaymentLabel.name(play, seat)
    local stamp = when(play)
    local sender = "Spice from " .. PaymentLabel.faction(play, seat)
    return stamp and sender .. "\n" .. stamp or sender
end

return PaymentLabel
