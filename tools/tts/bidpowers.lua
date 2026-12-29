local BidPowers = {}

-- A tracker is a published faction option. The catalogue has no equivalent
-- flags for collecting bids or drawing a bonus, so those stay optional.
local function include(roles, seat, variant, tracker)
    local name = (variant.name or ""):lower():gsub("[%s%p]+", " "):match("^%s*(.-)%s*$")
    local slug = ((variant.slug or ""):gsub("%-dreamrules$", ""):gsub("%-kiss$", ""):gsub("%-gf9$", ""))
    if name == "emperor" or name == "the emperor" or name == "emperor choam" or slug == "emperor-2" then
        if roles.emperor then roles.ambiguous = true end
        roles.emperor = seat
    elseif name:match("%f[%a]emperor%f[%A]") or slug:match("^emperor%-") then
        roles.ambiguous = true
    end
    if tracker or (tracker == nil and (name == "atreides" or name == "house atreides" or slug == "atreides")) then
        roles.peek[#roles.peek+1] = seat
    end
    if name == "harkonnen" or name == "house harkonnen" or slug == "harkonnen" then
        roles.bonus[tostring(seat)] = true
    end
end

local function roles()
    return {peek={}, bonus={}}
end

function BidPowers.prepare(kits, auction)
    local options = roles()
    for _, kit in ipairs(kits) do
        include(options, kit.seat, kit.variant or {}, kit.definition.data.rules.treacheryTracker)
    end
    auction.powers = options
    return auction
end

local function optionsFor(play)
    if not play.auction.powers then
        local options = roles()
        for _, row in ipairs(play.order or play.tanks or {}) do
            include(options, row.seat, row)
        end
        play.auction.powers = options
    end
    return play.auction.powers
end

-- Resolve the physical destination again on the click. A missing Emperor
-- token must never redirect an intended payment to the bank.
function BidPowers.payment(play, bid)
    if not bid or bid.turn or not bid.high or not bid.lot or bid.lot ~= play.auction.current then return end
    local options = optionsFor(play)
    if options.ambiguous then return end
    local emperor = options.emperor
    local bank = not emperor or bid.high == emperor
    local tag = bank and "dz:bank" or "dz:faction:" .. emperor
    local target
    for _, object in ipairs(getObjects()) do
        if object.getGMNotes() == tag then
            if target or (object.held_by_color and object.held_by_color ~= "") then return end
            target = object
        end
    end
    if target then return bank and "Pay bank" or "Pay Emperor", target.getPosition() end
end

function BidPowers.bonus(play, bid)
    if not bid or bid.turn or not bid.high or not bid.lot or bid.lot ~= play.auction.current then return false end
    local order = play.auction.order
    return order and order.step == play.phaseStep and order.current and order.current.guid == bid.lot
        and order.treachery and optionsFor(play).bonus[tostring(bid.high)] == true
end

function BidPowers.hint(play, bid)
    local auction = play.auction
    if not bid or not bid.lot or bid.lot ~= auction.current or bid.unsold or auction.award then return end
    local options = optionsFor(play)
    local notice = auction.notice
    if not notice or notice.step ~= play.phaseStep or notice.lot ~= bid.lot then
        notice = {step=play.phaseStep, lot=bid.lot, sent={}}
        auction.notice = notice
    end
    local function remind(seat, kind, message)
        local color = seats[seat]
        local key = kind .. seat
        if not notice.sent[key] and color and Player[color] and Player[color].seated then
            notice.sent[key] = true
            Tabletop.notify(message, color)
        end
    end
    if bid.turn then
        local seen = {}
        for _, seat in ipairs(BidPeeks.names(play, bid.lot)) do seen[seat] = true end
        for _, seat in ipairs(options.peek) do
            if not seen[seat] then remind(seat, "peek", "A new card is up for bid. Peek now if your rules allow it.") end
        end
    elseif options.bonus[tostring(bid.high)] then
        remind(bid.high, "bonus", "If offered, choose Take + bonus while your ability is active. Take alone skips the bonus.")
    end
end

return BidPowers
