local Battle = {}
local clock, occupants = nil, {}
local function actor(color)
    if not Player[color] or not Player[color].seated then return end
    for i, seat in ipairs(seats) do if seat == color then return i end end
end

local function owner(side)
    return side and seats[side.seat]
end

local function resetPlans(play, refund)
    clock, occupants = nil, {}
    for _, side in pairs(play.battle.sides) do
        if side.ready then Wheel.ready(play, owner(side), false) end
        if refund then BattleSpice.refund(play, owner(side)) end
        side.ready = false
    end
    play.battle.stage = "preparing"
end

local function recover(play, message)
    resetPlans(play, true)
    Plan.refreshClaims()
    BattleRail.show(play)
    for _, side in pairs(play.battle.sides) do Tabletop.notify(message, owner(side)) end
end

local function follow(play, b)
    if play.battle ~= b or b.stage ~= "opening" then return end
    local left, right = play.wheels[owner(b.sides.left)], play.wheels[owner(b.sides.right)]
    if (left and (left.opening or left.turn)) or (right and (right.opening or right.turn)) then
        return Wait.frames(function() follow(play, b) end, 3)
    end
    if left and left.revealed and right and right.revealed then
        b.stage = "revealed"
        BattleRail.show(play)
    else
        recover(play, "Check your plan, then click your wheel when ready.")
    end
end

-- A helper can ready an empty seat. A change of occupant still clears it.
function Battle.check(play, departing)
    local b = play.battle
    if not b or (b.stage ~= "countdown" and b.stage ~= "preparing") then return end
    local changed
    for _, side in pairs(b.sides) do
        local color = owner(side)
        local occupant = Seating.occupant(color)
        if side.ready and (color == departing or occupants[color] ~= occupant) then
            Wheel.ready(play, color, false)
            side.ready, occupants[color] = false, nil
            clock, b.stage, changed = nil, "preparing", true
        end
    end
    if changed then
        BattleRail.show(play)
        Plan.seatChange(departing)
    end
    return changed
end

local function countdown(play)
    local b, ticket = play.battle, {}
    clock, b.stage = ticket, "countdown"
    local function tick(time)
        if ticket ~= clock or play.battle ~= b or b.stage ~= "countdown" then return end
        if Battle.check(play) then return end
        if time > 0 then
            BattleRail.show(play, time)
            return Wait.time(function() tick(time-1) end, 1)
        end
        clock = nil
        local p = b.center
        if not BattlePlace.clear(play, p) then
            return recover(play, "Clear space in front of the battle crests, then click your wheel when ready.")
        end
        if not Wheel.launch(play, owner(b.sides.left), owner(b.sides.right),
            {x=p.x-3.312, y=1.76, z=p.z}, {x=p.x+3.312, y=1.76, z=p.z}, BattleRail.turnBacks) then
            return recover(play, "A plan changed. Check your plan, then click your wheel when ready.")
        end
        b.stage = "opening"
        BattleRail.show(play)
        follow(play, b)
    end
    tick(battleSeconds)
end

local function hover(play, p)
    local target = Terrain.battleAt(play, p)
    Terrain.battleHighlight(play, target and target.index)
end

local function idle(play)
    Terrain.battleHighlight(play, nil)
    if not play.queue and not play.result and Payments.inBattle(play) then
        Beacon.show(play, function(p) hover(play, p) end)
    else
        Beacon.hide()
    end
end

-- A reload before zero requires fresh consent from both players.
-- Once the flip begins, Wheel.start owns the physical recovery.
function Battle.start(play, restoring)
    local b = play.battle
    if not b then return idle(play) end
    if b.above == nil then b.above = b.center.z > b.point.z end
    Beacon.mark(b.point)
    Terrain.battleHighlight(play, b.index)
    if restoring and (b.stage == "preparing" or b.stage == "countdown") then
        resetPlans(play)
        Plan.seatChange()
    end
    BattleRail.show(play)
    if b.stage == "opening" then follow(play, b) end
end

local function mark(play, p, color)
    if not Tabletop.participating(color) then return idle(play) end
    if p.x^2 + p.z^2 > 15^2 then
        Tabletop.notify("Drop the battle marker on the board.", color)
        return idle(play)
    end
    local above = p.z <= 0
    local center = BattlePlace.choose(play, p, above)
    if not center then
        above = not above
        center = BattlePlace.choose(play, p, above)
    end
    if not center then
        Tabletop.notify("Make room for both wheels across the board from the battle.", color)
        return idle(play)
    end
    local target = Terrain.battleAt(play, p)
    play.battleSerial = (play.battleSerial or 0) + 1
    play.battle = {
        id=play.battleSerial, above=above, stage="preparing", sides={}, point=p, center=center,
        index=target and target.index, name=target and target.name or "Marked territory"
    }
    Battle.start(play)
end

local function finish(play, outcome)
    local b = play.battle
    if outcome then
        local results = play.battleResults or {}
        table.insert(results, 1, {
            name=b.name, left=b.sides.left.seat, right=b.sides.right.seat, outcome=outcome
        })
        results[21] = nil
        play.battleResults = results
        Wheel.settleBattle(play)
        local winner = BattleRail.faction(play, b.sides[outcome])
        local result = winner and (winner.name .. " wins") or "No winner"
        local announcement = ((b.name .. "   ·   " .. result):gsub("[%[%]<>%c]", ""))
        printToAll(announcement)
    else
        resetPlans(play, true)
    end
    occupants = {}
    play.battle = nil
    Plan.refreshClaims()
    BattleRail.clear()
    idle(play)
end

local function claim(play, key, seat, color)
    local b = play.battle
    if b.stage ~= "preparing" or b.sides[key] then return end
    if not seat then return Tabletop.notify("Drop a faction token here to claim this side.", color) end
    for _, side in pairs(b.sides) do
        if side.seat == seat then return Tabletop.notify("Turn the claimed crest to leave that side first.", color) end
    end
    b.sides[key] = {seat=seat, ready=false}
    Plan.refreshClaims()
    BattleRail.show(play)
end

local function toggle(play, side, requester)
    local b, color = play.battle, owner(side)
    if not Wheel.ready(play, color, not side.ready) then
        return Tabletop.notify("Check that the faction's wheel is face up in its hidden area.", requester)
    end
    side.ready = not side.ready
    if side.ready then occupants[color] = Seating.occupant(color) else occupants[color] = nil end
    if b.sides.left and b.sides.left.ready and b.sides.right and b.sides.right.ready then
        Plan.refreshClaims()
        return countdown(play)
    end
    clock, b.stage = nil, "preparing"
    Plan.refreshClaims()
    BattleRail.show(play)
end

-- Close the loop from Battle plan. The same pledge backs both gestures.
-- Leave the wheel face up in its hidden zone and move only its owner's camera.
function Battle.flipPrivate(play, object, color)
    local b = play.battle
    if not color or not b or b.stage ~= "preparing" or object.getGMNotes():match("^dz:wheel:(%a+):") ~= color then return end
    local seat = actor(color)
    if not seat or not Tabletop.privateZone(object) then return end
    for _, side in pairs(b.sides) do
        if side.seat == seat and not side.ready then
            toggle(play, side, color)
            if side.ready then
                Player[color].lookAt({position={b.center.x,1.55,b.center.z},pitch=68,yaw=0,distance=17})
            end
            return true
        end
    end
end

local function act(play, key, color, flip, delta)
    local b = play.battle
    if b.stage == "opening" then return end
    if key == "control" then
        if not flip then return BattleRail.shift(play, delta < 0, color) end
        if b.stage == "countdown" then return end
        if b.stage == "preparing" then return finish(play) end
        if b.tableChoice then return finish(play, b.tableChoice) end
        local a, c = b.sides.left.choice, b.sides.right.choice
        return finish(play, a and c and a ~= c and "none" or a or c or "none")
    end
    local seat = actor(color)
    if b.stage == "revealed" or key == "plan" then
        local side
        for _, entry in pairs(b.sides) do if entry.seat == seat then side = entry end end
        if key == "plan" then
            if not side then return Tabletop.notify("Claim a side to visit your private wheel.", color) end
            local p = Wheel.visit(color)
            if not p then return end
            -- TTS clamps negative yaw to zero. Face the table from this seat.
            Player[color].lookAt({position={p.x,.72,p.z},pitch=72,
                yaw=Tabletop.seatYaw(play.count, seat),distance=11.2*Tabletop.scale(play.count)})
            return
        end
        -- A helper's call belongs to the table and needs an explicit Resolve.
        if side then
            b.tableChoice, side.choice = nil, key
            if b.sides.left.choice == b.sides.right.choice then return finish(play, key) end
        else
            b.tableChoice = key
        end
        return BattleRail.show(play)
    end
    local side = b.sides[key]
    if not side then
        if flip then claim(play, key, seat, color) end
    elseif flip then
        toggle(play, side, color)
    elseif not side.ready then
        BattleSpice.refund(play, owner(side))
        b.sides[key] = nil
        Plan.refreshClaims()
        BattleRail.show(play)
    end
end

-- Anyone can toggle public readiness. Only the owner visits a private wheel.
function Battle.press(play, object, color)
    local b = play.battle
    if not b then return end
    local key = BattleRail.key(object)
    if not key then return end
    if not object.interactable or Motion.busy(object) or not Tabletop.participating(color) then return true end
    if b.stage == "revealed" or key == "control" or key == "plan" then
        act(play, key, color, true, 0)
    elseif key == "left" or key == "right" then
        local seat = actor(color)
        local side = b.sides[key]
        if not side then
            claim(play, key, seat, color)
        elseif side.seat ~= seat or side.ready then
            toggle(play, side, color)
        end
        side = b.sides[key]
        if side and side.seat == seat and not side.ready then act(play, "plan", color, true, 0) end
    end
    return true
end

function Battle.rotate(object, spin, flip, color, oldSpin, oldFlip, play)
    local key = BattleRail.key(object)
    if not key or not play.battle then return end
    local delta = (spin - oldSpin + 180) % 360 - 180
    if Tabletop.participating(color) and (flip ~= oldFlip or math.abs(delta) > .5) then
        act(play, key, color, flip ~= oldFlip, delta)
    end
    BattleRail.home(object, key)
    return true
end

function Battle.drop(object, play, color)
    local b = play.battle
    if not b then
        local p = Beacon.drop(object, color)
        if p then mark(play, p, color) return true end
        return
    end
    local key = BattleRail.key(object)
    if key then BattleRail.home(object, key) return true end
    local seat = Payments.battleSeat(object, color)
    if not seat then return end
    local target = BattleRail.hit(b, object.getPosition())
    if not target then return end
    claim(play, target, seat, color)
    Payments.home(object, play, seat)
    return true
end

function Battle.destroy(object, play)
    local color = object.getGMNotes():match("^dz:wheel:(%a+):")
    if color then BattleSpice.refund(play, color) end
    local b = play.battle
    if b then
        BattleRail.repair(object, play)
    elseif object.getGMNotes() == "dz:beacon" and Beacon.lost(object) then
        Wait.frames(function()
            if not play.battle and Payments.inBattle(play) then idle(play) end
        end, 1)
    end
end

return Battle
