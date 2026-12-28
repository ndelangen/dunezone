local Revival = {}
local x, z = -13.9, -13.9
local gold, mint = Pieces.tint("#F5C572"), Pieces.tint("#87DFD6")
local parts, sending = {}, {}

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
    return not play.queue and not play.battle and play.turns and play.turns.revival and play.turns.step == play.phaseStep
end

local function faction(play, seat)
    for _, row in ipairs(play.tanks) do if row.seat == seat then return row end end
end

local function caption(key, text, px, pz, yaw, size, tint)
    local piece = parts[key]
    if piece and not piece.isDestroyed() then
        piece.TextTool.setValue(text)
        return
    end
    piece = spawnObjectData({data={
        Name="3DText", GMNotes="dz:revival:" .. key, Locked=true, Tooltip=false, DragSelectable=false,
        Text={Text=text, fontSize=size, colorstate=tint},
        Transform={posX=px, posY=.54, posZ=pz, rotX=90, rotY=yaw, rotZ=0, scaleX=1, scaleY=1, scaleZ=1}
    }})
    piece.interactable = false
    parts[key] = piece
end

local function status(row, claim, occupied)
    if claim then
        if claim.pending then
            if sending[claim] then return "Moving", "Wait for the troops to land." end
            return "Check", "Check the reserves after loading. Finish by hand and flip to confirm."
        end
        if claim.count then return "Taken", "Returned " .. claim.count .. " to your reserves.", true end
        if claim.passed then return "Passed", "Turn to undo your pass.", true end
        return "Taken", claim.manual and "Flip to undo your mark." or "Revival recorded this turn.", true
    end
    if not occupied then return "Clear", "No troops or leaders in the Tanks.", true end
    local n = allowance(row)
    local prompt
    if n == 0 then prompt = "No free troops."
    elseif n and row.troops and #row.troops == 1 then prompt = "Click the medal by the tanks for up to " .. n .. " free."
    else prompt = "Type your free count on a troop stack in the Tanks." end
    return "Pending", prompt .. "\nTaking a piece out counts. Turn this crest to pass.\n" .. (row.revival or "")
end

-- Only explicit claims persist. A clear bay counts now but becomes pending
-- if a casualty arrives while the phase is still open.
local function checklist(play)
    local occupied = Tanks.casualties(play)
    local marks, waiting = {}, {}
    for _, row in ipairs(play.order) do
        local seat = row.seat
        local claim = play.revival.claims[tostring(seat)]
        local label, hint, done = status(faction(play, seat) or row, claim, occupied[seat])
        marks[seat] = {label=label, hint=hint, done=done}
        if not done then waiting[#waiting + 1] = row end
    end
    return waiting, marks
end

function Order.revivalPending(play)
    if not active(play) or not play.revival then return {} end
    return (checklist(play))
end

local function refresh(play)
    local waiting, marks = checklist(play)
    for i, row in ipairs(play.order) do
        local px, pz, yaw = Order.label(i, #play.order)
        caption(tostring(row.seat), marks[row.seat].label, px, pz, yaw, 17, gold)
    end
    Order.checklist(play, marks)
    local total = #play.order - #waiting
    caption("count", total .. " of " .. #play.order .. " done", x-.80, z-.80, 45, 21, mint)
end

function Tanks.onChanged(play)
    if active(play) and play.revival then refresh(play) end
end

local function control(object)
    local coin = parts.coin
    return coin and not coin.isDestroyed() and coin.getGUID() == object.getGUID()
end

local function actor(play, object, color, troopSeat)
    if not active(play) or not play.revival or not Player[color] or not Player[color].seated then return end
    if object.held_by_color and object.held_by_color ~= "" then return end
    if Tabletop.privateZone(object) then return end
    local seat = troopSeat or Order.seat(object)
    if control(object) then
        local p = object.getPosition()
        if (p.x-x)^2 + (p.z-z)^2 > 0.4^2 then return end
        for i, name in ipairs(seats) do if color == name then seat = i break end end
    end
    if seat and Tabletop.canAct(seat, color) then return faction(play, seat) end
    Tabletop.notify("Use your own revival crest.", color)
end

local function take(play, row, color, number, target)
    local round = play.revival
    local claims, key = round.claims, tostring(row.seat)
    if claims[key] then return Tabletop.notify("Check your revival mark above the phase track.", color) end
    local n = allowance(row)
    if n == 0 then return Tabletop.notify("Turn your crest above the phase track to pass.", color) end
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
        Tabletop.notify(reason or "Check the troops in your tanks.", color)
    elseif sending[claim] then refresh(play) end
end

function Tanks.onManual(play, seat)
    if not active(play) or not play.revival then return end
    local claims, key = play.revival.claims, tostring(seat)
    local claim = claims[key]
    -- A player can take a leader while the automatic split is still in
    -- flight. Keep the lock and the withdrawal even if the split fails.
    if claim and claim.pending and sending[claim] then
        claim.removed = true
    elseif not claim or claim.manual or claim.passed or claim.pending then
        claims[key] = {taken=true}
        refresh(play)
    end
end

function Revival.click(object, color, play)
    if not control(object) then return end
    local row = actor(play, object, color)
    if row then take(play, row, color) end
end

function Revival.number(object, color, number, play)
    if not active(play) then return end
    local seat = Tanks.troopSeat(object)
    if not seat and not control(object) and not Order.seat(object) then return end
    local row = actor(play, object, color, seat)
    if row then take(play, row, color, number, seat and object) end
    return true
end

-- This repeatable gesture is the same as taking one casualty by hand.
-- Players settle any cost themselves, even after the free claim.
local function one(play, object, color)
    if not control(object) then return end
    local row = actor(play, object, color)
    if not row then return end
    local claim = play.revival.claims[tostring(row.seat)]
    if claim and claim.pending then return Tabletop.notify("Check your pending revival first.", color) end
    local ok, reason = Tanks.free(play, row.seat, 1, function(count)
        if count > 0 then Tanks.onManual(play, row.seat) end
    end, color)
    if not ok then Tabletop.notify(reason, color) end
end

function Revival.drop(object, play)
    if not control(object) then return end
    Motion.home(object, {x,.63,z}, {0,45,0})
    return true
end

function Revival.rotate(object, spin, flip, color, oldSpin, oldFlip, play)
    if control(object) then
        if flip ~= oldFlip then
            Revival.click(object, color, play)
        elseif spin ~= oldSpin then
            local row = actor(play, object, color)
            if row then Tanks.cycle(play, row.seat, (spin - oldSpin) % 360 > 180 and -1 or 1, color) end
        end
        Wait.frames(function() Revival.drop(object, play) end, 16)
        return true
    end
    if not play.turns or not play.turns.revival or not Order.seat(object) then return end
    local row = actor(play, object, color)
    if row then
        local claims, key = play.revival.claims, tostring(row.seat)
        local claim = claims[key]
        if not claim then
            if flip ~= oldFlip then claims[key] = {manual=true}
            elseif spin ~= oldSpin then claims[key] = {passed=true} end
        elseif flip ~= oldFlip then
            if claim.manual then claims[key] = nil
            elseif claim.pending and not sending[claim] then claims[key] = {taken=true} end
        elseif claim.passed and spin ~= oldSpin then claims[key] = nil end
    end
    local turns = play.turns
    Wait.frames(function() if play.turns == turns and active(play) then refresh(play) end end, 16)
    return true
end

function Revival.phase(play)
    parts = {}
    for _, piece in ipairs(getObjects()) do
        if (piece.getGMNotes() or ""):match("^dz:revival:") then piece.destruct() end
    end
    if not active(play) then return end
    local turn = 1 + math.floor(play.phaseStep / #play.phases)
    if not play.revival or play.revival.turn ~= turn then play.revival = {turn=turn, claims={}} end
    local name = "Take my free revival"
    local data = Medal.control("/vector/icon/revival_standalone.svg", 1.65, "#E4B670", "#281914")
    data.GMNotes, data.Nickname, data.DragSelectable = "dz:revival:coin", name, false
    data.Description = "Click or flip for free revival. Type a count on a troop stack in the Tanks.\nTurn to choose a type. Right-click to revive one troop and pay by hand."
    local t = data.Transform
    t.posX, t.posY, t.posZ, t.rotY = x, .63, z, 45
    local coin = spawnObjectData({data=data})
    parts.coin = coin
    coin.addContextMenuItem("Revive one troop", function(color) one(play, coin, color) end)
    -- Only the medal is visible. Its face accepts a regular click as well as F.
    if coin.createButton then
        coin.createButton({
            click_function="takeMyFreeRevival", function_owner=Global, label="", tooltip=name,
            position={0,.17,0}, width=320, height=320, font_size=1,
            color={0,0,0,0}, hover_color={0,0,0,0}, press_color={0,0,0,0}
        })
    end
    caption("title", name, x+1.26, z+1.26, 45, 23, gold)
    refresh(play)
end

function Revival.destroy(object, play)
    if not active(play) then return end
    local key = (object.getGMNotes() or ""):match("^dz:revival:(.+)$")
    if not (key and parts[key] and parts[key].getGUID() == object.getGUID()) and not Order.seat(object) then return end
    local before = parts
    Wait.frames(function()
        if parts == before and active(play) then
            Order.phase(play)
            Revival.phase(play)
        end
    end, 1)
end

return Revival
