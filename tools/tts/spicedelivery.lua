-- Each payment lives on the table. The stack itself carries its receipt
-- through saves, manual moves and changes of phase.
local SpiceDelivery = {}
local prefix = "dz:payment:"
local pending = {}

local function recipient(piece)
    return tonumber((piece.memo or ""):match("^dz:payment:(%d+):"))
end

function SpiceDelivery.clear(coin)
    -- A purse's leave event can arrive after draw has stamped an outgoing tile.
    if not recipient(coin) or pending[coin.memo] then return end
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
    local seat = recipient(piece)
    if not seat or piece.getGMNotes() ~= "dz:spice" then return end
    piece.interactable = not pending[piece.memo]
    if not piece.interactable then return end
    piece.clearContextMenu()
    piece.addContextMenuItem("Collect spice", function(color)
        if seats[seat] ~= color then return Tabletop.notify("Only the recipient can collect this payment.", color) end
        if not piece.isDestroyed() and recipient(piece) == seat then SpiceDelivery.collect(piece, seat, color) end
    end)
end

-- Reserve the landing spot during a flight. Once settled, use the actual
-- positions so players can rearrange piles or free up space by hand.
local function clear(spot, slot, pieces, well, moving)
    for _, piece in ipairs(pieces) do
        if piece ~= moving and piece.getGMNotes() ~= well then
            local p = piece.getPosition()
            if (Tabletop.isHandOrHidden(piece) and Tabletop.covers(piece, spot, -0.4))
                or (recipient(piece) and piece.memo:sub(1, #slot) == slot and (Motion.busy(piece) or pending[piece.memo]))
                or (p.x-spot.x)^2 + (p.z-spot.z)^2 < 0.94^2 then return false end
        end
    end
    return true
end

function SpiceDelivery.plan(play, from, to, color, moving)
    local pieces, index = getObjects(), 1
    while true do
        local spot = SpiceSpot.position(play, to, index)
        if not spot then
            Tabletop.notify("Clear a space in front of " .. PaymentLabel.faction(play, to) .. "'s shield first.", color)
            return
        end
        local slot = prefix .. to .. ":" .. index .. ":"
        if clear(spot, slot, pieces, "dz:bribes:" .. to, moving) then
            play.paymentSerial = (play.paymentSerial or 0) + 1
            return {x=spot.x, z=spot.z, memo=slot .. play.paymentSerial, name=PaymentLabel.name(play, from),
                rotation={0, (180 - (to - 1) * 360 / play.count) % 360, 0}}
        end
        index = index + 1
    end
end

local function stamp(coin, plan)
    coin.memo = plan.memo
    coin.setName(plan.name)
    coin.setDescription("Drop on your crest or spice case to collect.")
end

function SpiceDelivery.move(coins, plan)
    stamp(coins, plan)
    SpiceDelivery.bind(coins)
    Motion.home(coins, {plan.x, 0.68, plan.z}, plan.rotation)
end

-- Native tile stacks change GUID as they form. Stamp every tile as it
-- leaves the case, then check the resulting pile before acknowledging it.
function SpiceDelivery.draw(source, indices, amount, plan, confirm)
    pending[plan.memo] = true
    local taken = 0
    for i = amount, 1, -1 do
        local coin = source.takeObject({
            index=indices[i], smooth=false, rotation=plan.rotation,
            position={plan.x, 0.65 + 0.13*i, plan.z}
        })
        if not coin then break end
        stamp(coin, plan)
        coin.interactable = false
        taken = taken + 1
    end
    local attempts = 0
    local function verify()
        local count, piles = 0, {}
        for _, piece in ipairs(getObjects()) do
            if piece.memo == plan.memo and piece.getGMNotes() == "dz:spice" then
                piles[#piles+1] = piece
                local p = piece.getPosition()
                if (p.x-plan.x)^2 + (p.z-plan.z)^2 < 0.4^2 and free(piece) then
                    count = count + math.max(1, piece.getQuantity())
                end
            end
        end
        attempts = attempts + 1
        if attempts < 120 and (#piles > 1 or count ~= taken) then
            -- Physics usually stacks these before the first check. Merge
            -- the stragglers a pair at a time and reacquire their handles.
            if #piles > 1 and count == taken and free(piles[1]) and free(piles[2]) then
                piles[1].putObject(piles[2])
            end
            return Wait.frames(verify, 3)
        end
        pending[plan.memo] = nil
        for _, piece in ipairs(piles) do SpiceDelivery.bind(piece) end
        confirm(math.min(count, taken), #piles ~= 1 or count ~= taken)
    end
    Wait.frames(verify, 4)
end

return SpiceDelivery
