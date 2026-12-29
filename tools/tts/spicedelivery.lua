-- Each payment lives on the table. The stack itself carries its receipt
-- through saves, manual moves and changes of phase.
local SpiceDelivery = {}
local pending = {}
local recipient = SpiceSpot.recipient

local function resetTags(coin)
    for _, tag in ipairs(coin.getTags()) do coin.removeTag(tag) end
end

function SpiceDelivery.clear(coin)
    -- Names, notes and tags can also come from a player's hand-labelled pile.
    -- Once in a case the coins must stack with any other ordinary spice.
    SpiceSpot.changed(coin)
    resetTags(coin)
    coin.memo = ""
    coin.setName("Spice")
    coin.setDescription("")
    coin.clearContextMenu()
end

local function free(piece)
    return not piece.isDestroyed() and not piece.getLock() and not Motion.busy(piece)
        and (not piece.held_by_color or piece.held_by_color == "")
end

function SpiceDelivery.collect(coins, seat, color)
    if not free(coins) or pending[coins.memo] then return end
    local purse
    for _, piece in ipairs(getObjects()) do
        if piece.getGMNotes() == "dz:purse:" .. seat then
            if purse or Motion.busy(piece) or (piece.held_by_color and piece.held_by_color ~= "") then
                return Tabletop.notify("Check your spice case. The spice is still on the table.", color)
            end
            purse = piece
        end
    end
    if not purse then return Tabletop.notify("Your spice case is missing.", color) end
    SpiceDelivery.clear(coins)
    Pieces.deposit(coins, purse, SpiceDelivery.clear)
end

function SpiceDelivery.bind(piece)
    if piece.getGMNotes() ~= "dz:spice" then return end
    local seat = recipient(piece)
    piece.use_snap_points = true
    if not seat then
        if not piece.hasTag(SpiceSpot.loose) then piece.addTag(SpiceSpot.loose) end
        return
    end
    -- Older saves have a receipt but no native stacking tag.
    if not piece.hasTag(piece.memo) then piece.addTag(piece.memo) end
    SpiceSpot.changed(piece)
    Motion.interactive(piece, not pending[piece.memo])
    if pending[piece.memo] then return end
    piece.clearContextMenu()
    piece.addContextMenuItem("Collect spice", function(color)
        if seats[seat] ~= color then return Tabletop.notify("Only the recipient can collect this payment.", color) end
        if not piece.isDestroyed() and recipient(piece) == seat then SpiceDelivery.collect(piece, seat, color) end
    end)
end

function SpiceDelivery.withdrawn(coin)
    -- A purse's leave event can arrive after draw has stamped an outgoing tile.
    if coin.getGMNotes() ~= "dz:spice" or pending[coin.memo] then return end
    SpiceDelivery.clear(coin)
    SpiceDelivery.bind(coin)
end

-- Prefer an open payment over a free plate, including while its first
-- coin is still in flight. Moving a pile off the strip frees its plate.
function SpiceDelivery.plan(play, from, to, color, moving)
    local group = PaymentLabel.group(play, from)
    local spot, memo
    for _, candidate in ipairs(SpiceSpot.row(play, to, getObjects(), moving)) do
        local pile = candidate.pile
        if not candidate.blocked then
            if not pile then
                spot = spot or candidate
            elseif pile.memo:match("^dz:payment:%d+:%d+:%d+:(.+)$") == group
                and (pending[pile.memo] or free(pile) or Motion.busy(pile)) then
                spot, memo = candidate, pile.memo
                break
            end
        end
    end
    if not spot then
        Tabletop.notify("Clear a space in front of " .. PaymentLabel.faction(play, to) .. "'s shield first.", color)
        return
    end
    if not memo then
        play.paymentSerial = (play.paymentSerial or 0) + 1
        memo = table.concat({"dz:payment", to, spot.index, play.paymentSerial, group}, ":")
    end
    spot.memo, spot.name = memo, PaymentLabel.name(play, from)
    spot.rotation = {0, (180 - (to - 1) * 360 / play.count) % 360, 0}
    return spot
end

local function stamp(coin, plan)
    -- TTS stacks tiles with matching tags even when their memos differ.
    SpiceSpot.changed(coin)
    resetTags(coin)
    coin.memo = plan.memo
    coin.addTag(plan.memo)
    coin.use_snap_points = true
    coin.setName(plan.name)
    coin.setDescription("Drop on your crest or spice case to collect.")
    coin.interactable = false
    SpiceSpot.changed(coin)
end

-- Native tile stacks change GUID as they form. Check the whole pile once
-- for overlapping drops, crediting each new payment only its own increase.
local function watch(plan, amount, confirm)
    local batch = pending[plan.memo]
    if batch then
        batch.expected = batch.expected + amount
        batch.receipts[#batch.receipts+1] = {amount=amount, confirm=confirm}
        return
    end
    batch = {expected=plan.count + amount, receipts={{amount=amount, confirm=confirm}}}
    pending[plan.memo] = batch
    if plan.pile then Motion.interactive(plan.pile, false) end
    local attempts = 0
    local function verify()
        local count, piles, survivors = 0, {}, {}
        for _, piece in ipairs(getObjects()) do
            if piece.memo == plan.memo and piece.getGMNotes() == "dz:spice" then
                survivors[#survivors+1] = piece
                local p = piece.getPosition()
                if Motion.busy(piece) or (p.x-plan.x)^2 + (p.z-plan.z)^2 < 0.45^2 then
                    piles[#piles+1] = piece
                    if free(piece) then count = count + math.max(1, piece.getQuantity()) end
                end
            end
        end
        attempts = attempts + 1
        local unsettled = #piles ~= 1 or count ~= batch.expected
        if attempts < 120 and unsettled then
            if #piles > 1 and count == batch.expected then piles[1].putObject(piles[2]) end
            return Wait.frames(verify, 3)
        end
        pending[plan.memo] = nil
        -- Even a tile knocked off the plate must be pickable after timeout.
        for _, piece in ipairs(survivors) do SpiceDelivery.bind(piece) end
        local missing = math.max(0, batch.expected - count)
        for _, receipt in ipairs(batch.receipts) do
            local lost = math.min(missing, receipt.amount)
            receipt.confirm(receipt.amount - lost, unsettled)
            missing = missing - lost
        end
    end
    Wait.frames(verify, 4)
end

function SpiceDelivery.move(coins, plan, confirm)
    watch(plan, math.max(1, coins.getQuantity()), confirm)
    stamp(coins, plan)
    SpiceSpot.move(coins, plan, 0.68 + 0.13*plan.count, plan.rotation)
end

function SpiceDelivery.draw(source, indices, amount, plan, confirm)
    local taken = 0
    for i = amount, 1, -1 do
        local coin = source.takeObject({
            index=indices[i], smooth=false, rotation=plan.rotation,
            position={plan.x, 0.65 + 0.13*(plan.count+i), plan.z}
        })
        if not coin then break end
        stamp(coin, plan)
        taken = taken + 1
    end
    watch(plan, taken, confirm)
end

return SpiceDelivery
