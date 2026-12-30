local Revival = {}
local x, height, z, yaw = Vats.pose(-Vats.revivalAngle)
local name = "Take my free revival"
local tile, shownDone = nil, -1
local sending = {}

-- A conditional rule can start with the same number as a flat allowance.
-- Match whole published phrases and let the player supply anything else.
local units = {force=true, forces=true, troop=true, troops=true}
local endings = {
    [""]=true, ["/round"]=true, [" free"]=true, [" free to revive"]=true,
    [" revive for free"]=true, [" free; normal total limit 3"]=true
}
local free = {[" revival"]=true, [" revivals"]=true, [" revives"]=true}
local function allowance(row)
    local text = ((row.revival or ""):lower():gsub("%s+", " "):gsub("^ ", ""):gsub(" $", ""):gsub("%.$", ""))
    if text == "0 revivals" then return 0 end
    if text:match("^%d%d?$") then return tonumber(text) end
    local n, noun, tail = text:match("^(%d%d?) (%a+)(.*)$")
    if (units[noun] and endings[tail]) or (noun == "free" and free[tail]) then return tonumber(n) end
end

local function active(play)
    return not Tanks.hidden(play) and not play.queue and not play.battle
        and play.turns and play.turns.revival and play.turns.step == play.phaseStep
end

local function faction(play, seat)
    for _, row in ipairs(play.tanks) do if row.seat == seat then return row end end
end

local function eligible(play, seat)
    if not play.suddenDeath then return true end
    for _, row in ipairs(Order.revivalRows(play)) do if row.seat == seat then return true end end
    return false
end

local function instructions(row, claim, occupied)
    if claim then
        if claim.pending then
            if sending[claim] then return "Wait for the troops to land." end
            return "Check your reserves. Finish by hand, then right-click and choose Mark as revived."
        end
        return
    end
    if not occupied then return end
    local n = allowance(row)
    local prompt
    if n == 0 then prompt = "No free troops."
    elseif n and row.troops and #row.troops == 1 then prompt = "Click the tile by the Tanks for up to " .. n .. " free."
    else prompt = "Type your free count on a troop stack in the Tanks." end
    return prompt .. "\nRight-click to pass or mark a revival by hand.\n" .. (row.revival or "")
end

-- Only explicit claims persist. A clear bay counts now but becomes pending
-- if a casualty arrives while the phase is still open.
local function checklist(play)
    local occupied = Tanks.casualties(play)
    local hints, waiting = {}, {}
    local rows = Order.revivalRows(play)
    for _, row in ipairs(rows) do
        local seat = row.seat
        local claim = play.revival.claims[tostring(seat)]
        local hint = instructions(faction(play, seat) or row, claim, occupied[seat])
        hints[seat] = hint
        if hint then waiting[#waiting + 1] = row end
    end
    return waiting, hints, #rows
end

function Order.revivalPending(play)
    if not active(play) or not play.revival then return {} end
    return (checklist(play))
end

local function progress(coin, done, count)
    if done == shownDone then return end
    shownDone = done
    local hint = done .. " of " .. count .. " done\nClick or flip for free troops. Turn to choose a type.\nRight-click to revive one troop. Pay its cost by hand."
    coin.setDescription(hint)
end

local updateMenu, bindCrest
local function refresh(play, menuChanged)
    local waiting, hints, count = checklist(play)
    Order.checklist(play, waiting, hints, bindCrest)
    Phase.revivalTitle(play, #waiting)
    local coin = tile
    if not coin or coin.isDestroyed() then return end
    if menuChanged then updateMenu(play, coin) end
    progress(coin, count - #waiting, count)
end

function Tanks.onChanged(play)
    if active(play) and play.revival then refresh(play) end
end

function Revival.isTile(object)
    return tile and not tile.isDestroyed() and tile.getGUID() == object.getGUID()
end

-- The piece identifies the faction. Only the shared medal needs a default seat.
local function targetRow(play, object, color, targetSeat)
    if not active(play) or not play.revival or not Tabletop.participating(color) then return end
    if object.held_by_color and object.held_by_color ~= "" then return end
    if Tabletop.privateZone(object) then return end
    local seat = targetSeat or Order.seat(object)
    if Revival.isTile(object) then
        local p = object.getPosition()
        if (p.x-x)^2 + (p.z-z)^2 > 0.4^2 then return end
        if not seat then
            for i, name in ipairs(seats) do if color == name then seat = i break end end
        end
    end
    if seat then
        if eligible(play, seat) then return faction(play, seat) end
        Tabletop.notify("Only the Fremen can revive in Sudden Death.", color)
        return
    end
    Tabletop.notify("Type a count on the faction's troop stack in the Tanks.", color)
end

bindCrest = function(play, crest)
    local turns, round = play.turns, play.revival
    local function mark(color, pass)
        if play.turns ~= turns or play.revival ~= round or crest.isDestroyed() or not Order.seat(crest) then return end
        local row = targetRow(play, crest, color)
        if not row then return end
        local key = tostring(row.seat)
        local claim = round.claims[key]
        if not claim then
            round.claims[key] = pass and {passed=true} or {manual=true}
        elseif not pass and claim.pending and not sending[claim] then
            round.claims[key] = {taken=true}
        else
            return
        end
        refresh(play, true)
    end
    crest.clearContextMenu()
    crest.addContextMenuItem("Pass", function(color) mark(color, true) end)
    crest.addContextMenuItem("Mark as revived", function(color) mark(color, false) end)
end

local function take(play, row, color, number, target)
    local round = play.revival
    local claims, key = round.claims, tostring(row.seat)
    if claims[key] then
        return Tabletop.notify(claims[key].pending and "Check the revival crest above the phases."
            or "This faction has already taken or passed its revival.", color)
    end
    local n = allowance(row)
    if n == 0 then
        local hint = Tanks.casualties(play)[row.seat] and "Right-click the crest above the phase track to pass." or "This faction's Tanks are empty."
        return Tabletop.notify(hint, color)
    end
    if not number and (not n or not row.troops or #row.troops ~= 1) then
        return Tabletop.notify("Type your free count on a troop stack in the Tanks. You can also move troops by hand.", color)
    end
    local amount = number or n
    if not amount or amount < 1 or amount > (n or 99) or amount % 1 ~= 0 then
        return Tabletop.notify("Type a number from 1 to " .. (n or 99) .. ".", color)
    end
    -- Reserve the claim before a stack splits. Never repeat a withdrawal
    -- on load if its native callback disappeared during a save.
    local claim = {pending=true}
    claims[key], sending[claim] = claim, true
    local function finish(count)
        if not sending[claim] then return end
        sending[claim], claims[key] = nil, nil
        if count > 0 then claims[key] = {count=count}
        elseif claim.removed then claims[key] = {taken=true} end
        if play.revival == round and active(play) then refresh(play) end
    end
    local ok, reason = Tanks.free(play, row.seat, amount, finish, color, target)
    if not ok then
        finish(0)
        Tabletop.notify(reason or "Check the troops in the Tanks.", color)
    elseif sending[claim] then refresh(play) end
end

function Tanks.onManual(play, seat)
    if not active(play) or not play.revival or not eligible(play, seat) then return end
    local claims, key = play.revival.claims, tostring(seat)
    local claim = claims[key]
    -- A player can take a leader while the automatic split is still in
    -- flight. Keep the lock and the withdrawal even if the split fails.
    if claim and claim.pending and sending[claim] then
        claim.removed = true
    elseif not claim or claim.manual or claim.passed or claim.pending then
        claims[key] = {taken=true}
        refresh(play, claim and (claim.manual or claim.passed))
    end
end

function Revival.click(object, color, play)
    if not Revival.isTile(object) then return end
    local row = targetRow(play, object, color)
    if row then take(play, row, color) end
end

function Revival.number(object, color, number, play)
    if not active(play) then return end
    if Order.seat(object) then return true end
    local seat = Tanks.troopSeat(object)
    if not seat and not Revival.isTile(object) then return end
    local row = targetRow(play, object, color, seat)
    if row then take(play, row, color, number, seat and object) end
    return true
end

-- This repeatable gesture is the same as taking one casualty by hand.
-- Players settle any cost themselves, even after the free claim.
local function one(play, object, color)
    if not Revival.isTile(object) then return end
    local row = targetRow(play, object, color)
    if not row then return end
    local claim = play.revival.claims[tostring(row.seat)]
    if claim and claim.pending then return Tabletop.notify("Check your pending revival first.", color) end
    local ok, reason = Tanks.free(play, row.seat, 1, function(count)
        if count > 0 then Tanks.onManual(play, row.seat) end
    end, color)
    if not ok then Tabletop.notify(reason, color) end
end

-- A completed crest is parked, so undo its mark on the shared tile.
updateMenu = function(play, object)
    object.clearContextMenu()
    local round = play.revival
    object.addContextMenuItem("Revive one troop", function(color)
        if play.revival == round then one(play, object, color) end
    end)
    local claims = round.claims
    for _, row in ipairs(Order.revivalRows(play)) do
        local key = tostring(row.seat)
        local claim = claims[key]
        if claim and (claim.passed or claim.manual) then
            local label = (claim.passed and "Undo pass" or "Undo revival mark") .. " (" .. seats[row.seat] .. ")"
            object.addContextMenuItem(label, function(color)
                if play.revival ~= round or not Revival.isTile(object) or claims[key] ~= claim then return end
                if targetRow(play, object, color, row.seat) then
                    claims[key] = nil
                    refresh(play, true)
                end
            end)
        end
    end
end

function Revival.drop(object, play)
    if not Revival.isTile(object) then return end
    Motion.home(object, {x,height,z}, {0,yaw,0})
    return true
end

function Revival.rotate(object, spin, flip, color, oldSpin, oldFlip, play)
    if Revival.isTile(object) then
        if not active(play) then return true end
        if flip ~= oldFlip then
            Revival.click(object, color, play)
        elseif spin ~= oldSpin then
            local row = targetRow(play, object, color)
            if row then Tanks.cycle(play, row.seat, (spin - oldSpin) % 360 > 180 and -1 or 1, color) end
        end
        Wait.frames(function() Revival.drop(object, play) end, 16)
        return true
    end
    if play.turns and play.turns.revival and Order.seat(object) then return true end
end

local function restoreClaims(play, turn)
    local round = play.revival
    -- Older saves kept only the most recent Revival.
    local history = play.revivalHistory or {unrecordedBefore = round and round.turn}
    play.revivalHistory = history
    if round and round.turn == turn then return end
    if round then history[tostring(round.turn)] = round end
    local key = tostring(turn)
    round = history[key]
    if not round then
        round = {turn=turn, claims={}}
        if history.unrecordedBefore and turn < history.unrecordedBefore then
            for _, row in ipairs(Order.revivalRows(play)) do round.claims[tostring(row.seat)] = {pending=true} end
        end
    end
    play.revival, history[key] = round, nil
end

-- Older saves may contain a round button and separate status captions.
-- Reuse an existing curved tile and retire the obsolete parts on load.
local function restoreTile()
    local saved
    for _, piece in ipairs(getObjects()) do
        local key = (piece.getGMNotes() or ""):match("^dz:revival:(.+)$")
        if key then
            local mesh = key == "coin" and piece.getData().CustomMesh
            if not saved and mesh and mesh.MeshURL == Pieces.model("/obj/vats/revival.obj") then
                saved = piece
            else
                piece.destruct()
            end
        end
    end
    return saved
end

function Revival.phase(play, stage)
    if not play.tanks or #play.tanks == 0 then return end
    local covered = Tanks.hidden(play)
    if covered then stage = {covered=true} end
    if not tile or tile.isDestroyed() then tile = restoreTile() end
    if tile then
        Motion.cancel(tile)
        tile.clearContextMenu()
        if tile.clearButtons then tile.clearButtons() end
        if not covered then Motion.unstow(tile, false) end
        tile.setRotation({0, yaw, 0})
    else
        local data = Medal.revival()
        data.GMNotes, data.Nickname, data.DragSelectable = "dz:revival:coin", name, false
        local t = data.Transform
        t.posX, t.posY, t.posZ = table.unpack(Motion.below)
        t.rotY = yaw
        data.Locked = true
        tile = spawnObjectData({data=data})
    end
    local coin = tile
    if not coin then return end
    Vats.place(coin, {x, height, z}, stage, 0.42)
    if covered then return end
    local enabled = not not active(play)
    coin.setLock(not enabled)
    coin.interactable, coin.tooltip = enabled, enabled
    -- Clear the darker inactive tint from earlier saves as well.
    coin.setColorTint(Medal.segmentTint)
    if not enabled then return coin.setDescription("") end
    shownDone = -1
    local turn = 1 + math.floor(play.phaseStep / #play.phases)
    restoreClaims(play, turn)
    refresh(play, true)
end

Tanks.onReveal = Revival.phase

function Revival.destroy(object, play)
    if not active(play) then return end
    local lostTile = object.getGMNotes() == "dz:revival:coin" and tile and tile.getGUID() == object.getGUID()
    if not lostTile and not Order.seat(object) then return end
    local before = tile
    Wait.frames(function()
        if tile == before and active(play) then
            Order.phase(play)
            Revival.phase(play)
        end
    end, 1)
end

return Revival
