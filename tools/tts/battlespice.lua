-- The private planner holds real coins out of play. A coin carries its
-- owner's tag through a save even before TTS has assigned its GUID.
local BattleSpice = {}
local prefix = "dz:battle-spice:"
local reserved = {}

local function find(tag)
    for _, piece in ipairs(getObjects()) do
        if piece.getGMNotes() == tag then return piece end
    end
end

local function held(object)
    return object.held_by_color and object.held_by_color ~= ""
end

local function purse(owner)
    for seat, color in ipairs(seats) do
        if color == owner then return find("dz:purse:" .. seat) end
    end
end

local function looseSpice(play, owner)
    local total
    for _, item in ipairs(PlanPieces.list(play, owner)) do
        if item.kind == "spice" then
            local stack = Motion.find(item.guid)
            if not stack or held(stack) or stack.getGMNotes() ~= "dz:spice" then return 0 end
            total = (total or 0) + math.max(1, stack.getQuantity())
        end
    end
    return total
end

local function hide(coin, owner)
    coin.setGMNotes(prefix .. owner)
    coin.setLock(true)
    coin.interactable = false
    Tabletop.onlyFor(coin)
end

local function coins(owner)
    local list = reserved[owner] or {}
    for i = #list, 1, -1 do
        local coin = list[i]
        if coin.isDestroyed() or coin.getGMNotes() ~= prefix .. owner then table.remove(list, i) end
    end
    reserved[owner] = list
    return list
end

local function deposit(coin, owner, bag)
    if not bag or bag.isDestroyed() then return false end
    coin.setGMNotes("dz:spice")
    coin.setLock(false)
    coin.interactable = true
    coin.setInvisibleTo({})
    if bag.putObject(coin) then return true end
    hide(coin, owner)
    return false
end

-- Return only the surplus. Native bags cannot accept a tile until it has
-- finished spawning. A second edit can reuse it before that frame.
local function reduce(owner, target)
    local list = coins(owner)
    local bag = #list > target and purse(owner)
    local function finish()
        if reserved[owner] ~= list then return end
        for i = #list, target + 1, -1 do
            local coin = list[i]
            if coin.spawning then return Wait.frames(finish, 1) end
            if not deposit(coin, owner, bag) then
                Tabletop.notify("Check your spice case before changing your plan.", owner)
                return
            end
            table.remove(list, i)
        end
    end
    finish()
end

local function adjust(owner, amount)
    -- Replace the list on each edit to invalidate any pending return.
    local list = {}
    for i, piece in ipairs(coins(owner)) do list[i] = piece end
    reserved[owner] = list
    local previous = #list
    if previous >= amount then
        reduce(owner, amount)
        return true
    end
    local bag = purse(owner)
    if not bag or held(bag) then return false end
    local indices = Pieces.looseTiles(bag, "dz:spice")
    if #indices < amount - previous then return false end
    for i = 1, amount - previous do
        local coin = bag.takeObject({index=indices[#indices-i+1], smooth=false, position=Motion.below})
        if not coin then
            reduce(owner, previous)
            return false
        end
        hide(coin, owner)
        list[#list+1] = coin
    end
    return true
end

function BattleSpice.refund(play, owner)
    if #coins(owner) == 0 then return end
    adjust(owner, 0)
    local dial = play.wheels and play.wheels[owner]
    if dial then dial.returned = true end
end

function BattleSpice.fund(play, owner, dial)
    local amount = dial and dial.spice or 0
    local loose = looseSpice(play, owner)
    if loose then
        if amount > loose then
            Tabletop.notify("Add more loose spice to the wheel or dial less spice.", owner)
            return false
        end
        amount = 0
    end
    if not adjust(owner, amount) then
        Tabletop.notify("You need more spice in your case for that plan.", owner)
        return false
    end
    if dial then dial.returned = nil end
    return true
end

function BattleSpice.edit(play, owner, binding, old, index, number, step, flip)
    if index == 0 and number then
        local loose = looseSpice(play, owner)
        local bag = not loose and purse(owner)
        local limit = loose or (#coins(owner) + (bag and #Pieces.looseTiles(bag, "dz:spice") or 0))
        if number > limit then
            number = 0
            for _, amount in ipairs(Dialing.choices(binding.mode, binding.faces, old.counts or {})) do
                if amount <= limit then number = amount end
            end
            Tabletop.notify("You can spend up to " .. number .. " spice on this plan.", owner)
        end
    end
    local dial, err = Forces.edit(binding, old, index, number, step, flip)
    if not dial then return nil, err end
    if BattleSpice.fund(play, owner, dial) then return dial end
end

-- Reload holds each coin once. A missing wheel or a cancelled draft gives
-- its coins back. Older drafts may have allowed an unaffordable allocation.
function BattleSpice.start(play)
    reserved = {}
    local wheels = {}
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes() or ""
        local owner = tag:match("^dz:battle%-spice:(%a+)$")
        local wheel = tag:match("^dz:wheel:(%a+):")
        if wheel then wheels[wheel] = piece end
        if owner then
            hide(piece, owner)
            reserved[owner] = reserved[owner] or {}
            table.insert(reserved[owner], piece)
        end
    end
    for owner in pairs(reserved) do
        local dial = play.wheels and play.wheels[owner]
        if not wheels[owner] or not dial or dial.revealed or dial.returned then adjust(owner, 0) end
    end
end

function BattleSpice.restore(play, owner, dial, private)
    if dial.returned or dial.revealed or dial.opening or dial.seal then return dial end
    if not private and #coins(owner) == 0 then return dial end
    if BattleSpice.fund(play, owner, dial) then return dial end
    local binding = play.dials and play.dials[owner]
    local changed
    if binding and (binding.mode == "advanced" or binding.mode == "gf92") then
        changed = BattleSpice.edit(play, owner, binding, dial, 0, dial.spice)
    end
    if changed then changed.pledge = dial.pledge end
    if not changed then
        adjust(owner, 0)
        Tabletop.notify("Reset your battle plan. Your case could not cover its cost.", owner)
    end
    return changed
end

function BattleSpice.valid(play, owner, dial)
    if not dial.spice or dial.spice == 0 then return true end
    local loose = looseSpice(play, owner)
    if loose then return loose >= dial.spice end
    local list = coins(owner)
    if dial.opening and not dial.opening.home and #list == 0 then return true end
    local bank = find("dz:bank")
    if #list ~= dial.spice or not bank or held(bank) then return false end
    for _, coin in ipairs(list) do
        if coin.spawning or held(coin) or not coin.getLock() or coin.getQuantity() > 1 then return false end
    end
    return true
end

-- Both plans and the reveal space have passed validation. A bank consumes
-- these exact tiles. The old crest action must never withdraw them again.
function BattleSpice.pay(play, owner, dial, wheel)
    local list = coins(owner)
    if #list == 0 then return false end
    if not dial.spice or dial.spice == 0 or looseSpice(play, owner) then
        adjust(owner, 0)
        return false
    end
    local bank = find("dz:bank")
    local paid = 0
    for i = #list, 1, -1 do
        if deposit(list[i], owner, bank) then
            table.remove(list, i)
            paid = paid + 1
        end
    end
    reduce(owner, 0)
    dial.payment = {wheel=wheel.getGUID(), step=play.phaseStep, status=paid == dial.spice and "paid" or "check"}
    if paid ~= dial.spice then
        printToAll(owner .. " paid " .. paid .. " of " .. dial.spice .. " spice. Check the balance by hand.")
    end
    return true
end

return BattleSpice
