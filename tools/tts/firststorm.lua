local FirstStorm = {}
local active

-- Only seated factions take part. Measure from the actual crests, counting
-- the sector under the storm as zero. Break ties in the direction of travel.
local function nearest(play)
    local candidates = {}
    for i, color in ipairs(seats) do
        local player = Seating.occupant(color)
        if player then
            local sector = play.ring and play.ring[i] or Ring.initial(i, play.count)
            local ahead = (play.storm - sector) % ringSectors
            candidates[#candidates + 1] = {
                color = color, player = player, ahead = ahead, distance = math.min(ahead, ringSectors - ahead)
            }
        end
    end
    table.sort(candidates, function(a, b)
        if a.distance ~= b.distance then return a.distance < b.distance end
        return a.ahead < b.ahead
    end)
    return candidates[1], candidates[2]
end

local function current(round)
    return active == round and round.play.opening.index == round.index
end

-- A host can delete the setup medallion. The two private prompts still
-- belong to this step and can finish it without the physical shortcut.
local function describe(round, text)
    round.description = text
    if not round.medal.isDestroyed() then round.medal.setDescription(text) end
end

local function complete(round)
    if not current(round) then return end
    active = nil
    Prompt.clear()
    round.play.opening.spinning = nil
    if not round.medal.isDestroyed() then round.medal.setLock(false) end
    round.done()
    Storm.hold(round.play, false)
end

local function same(a, b)
    return a and b and a.color == b.color and a.player == b.player
end

local function samePair(round, first, second)
    return (same(first, round.first) and same(second, round.second))
        or (same(first, round.second) and same(second, round.first))
end

local refresh
local function spin(round)
    local first, second = nearest(round.play)
    if not samePair(round, first, second) then return refresh(round) end
    local play = round.play
    local total = round.first.value + round.second.value
    if not Storm.spin(play, total, function() complete(round) end) then
        describe(round, "Waiting for the storm marker. Release it to start the spin.")
        Wait.frames(function()
            if current(round) then spin(round) end
        end, 15)
        return
    end
    -- Storm.spin commits the destination synchronously. A mid-spin save
    -- resumes there. Neither individual answer ever enters the save.
    play.opening.spinning = true
    describe(round, "Both choices are in. Watch the storm.")
    round.first, round.second = nil, nil
end

-- Each player has a separate panel so a confirmation can fade out
-- without interrupting the other player in the middle of a click.
local version = 0
local function panel(entry, id)
    local prefix = "storm_" .. version .. "_" .. entry.color .. "_"
    return string.format([[
<Panel id="%s" visibility="%s" width="328" height="286" color="#B99157" raycastTarget="true">
    <Panel width="324" height="282" color="#211C18">
        <Panel position="0 106 0" width="278" height="1" color="#9B7849" raycastTarget="false"/>
        <Panel position="0 106 0" width="192" height="34" color="#211C18">
            <Text width="190" height="34" fontSize="24" fontStyle="Bold" color="#F6CF8D">Opening storm</Text>
        </Panel>
        <Text position="0 76 0" width="290" height="25" fontSize="16" color="#DDC9A9">Choose from 0 to 20 in private</Text>
        <Panel position="0 21 0" width="278" height="66" color="#161412">
            <Button id="%sminus" onClick="chooseStormNumber" position="-105 0 0" width="54" height="52"
                colors="#49392C|#725434|#322720|#332923" textColor="#FFE1A8" fontSize="32">−</Button>
            <Text id="stormValue_%s" visibility="%s" width="100" height="70" fontSize="48"
                color="#FFF0C9" fontStyle="Bold">%d</Text>
            <Button id="%splus" onClick="chooseStormNumber" position="105 0 0" width="54" height="52"
                colors="#49392C|#725434|#322720|#332923" textColor="#FFE1A8" fontSize="32">+</Button>
        </Panel>
        <Button id="%srandom" onClick="chooseStormNumber" position="0 -43 0" width="278" height="40"
            colors="#41342A|#6E533B|#322720|#332923" textColor="#FFE1A8" fontSize="18">Choose random number</Button>
        <Button id="%sconfirm" onClick="chooseStormNumber" position="0 -96 0" width="278" height="46"
            colors="#EDBF73|#FFE3A6|#C69753|#8A7562" textColor="#241A11" fontSize="21" fontStyle="Bold">Confirm</Button>
    </Panel>
</Panel>]], id, entry.color, prefix, entry.color, entry.color, entry.draft, prefix, prefix, prefix)
end

local function show(round)
    local ids, xml = {}, {}
    for _, entry in ipairs({round.first, round.second}) do
        if entry.value == nil then
            local id = "stormPad_" .. entry.color
            ids[#ids+1] = id
            xml[#xml+1] = panel(entry, id)
        end
    end
    if #ids == 0 then return Prompt.clear() end
    Prompt.mount(table.concat(xml), ids)
end

local function choose(round, entry, action)
    if action == "plus" or action == "minus" then
        local delta = action == "plus" and 1 or -1
        entry.draft = math.max(0, math.min(20, entry.draft + delta))
        UI.setValue("stormValue_" .. entry.color, tostring(entry.draft))
        return
    elseif action == "random" then
        entry.value = math.random(0, 20)
    elseif action == "confirm" then
        entry.value = entry.draft
    else
        return
    end
    local both = round.first.value ~= nil and round.second.value ~= nil
    if not Prompt.dismiss("stormPad_" .. entry.color, both) then show(round) end
    if both then spin(round)
    else Tabletop.notify("Your choice is in. Waiting for the other player.", entry.color) end
end

function FirstStorm.choose(player, id)
    local round = active
    if not round then return end
    if not player or not current(round) or round.play.opening.spinning or not round.first then return end
    local key, owner, action = (id or ""):match("^storm_(%d+)_(%a+)_(%a+)$")
    if tonumber(key) ~= version or owner ~= player.color then return end
    for _, entry in ipairs({round.first, round.second}) do
        if entry.color == player.color and entry.value == nil and Seating.occupant(player.color) == entry.player then
            return choose(round, entry, action)
        end
    end
end

-- Restart with fresh callbacks if a player disconnects, changes seat or
-- trades sectors before the pair have both answered.
refresh = function(round, requester, redraw)
    if not current(round) or round.play.opening.spinning then return end
    local first, second = nearest(round.play)
    local changed = not samePair(round, first, second)
    if changed then
        version = version + 1
        round = {play = round.play, medal = round.medal, index = round.index, done = round.done}
        active = round
        if not second then
            Prompt.clear()
            describe(round, "Two players need to take faction seats before the storm can move.")
            return
        end
        first.draft, second.draft = 10, 10
        round.first, round.second = first, second
        describe(round, first.color .. " and " .. second.color ..
            " each choose 0 to 20 in private. The storm moves by their total. Right-click to reopen the prompt.")
    end
    if changed or redraw or Tabletop.participating(requester) then
        show(round)
    end
end

function FirstStorm.start(play, medal, done)
    -- Replacing the shortcut must leave both private choices and any spin in progress.
    if active and active.play == play and current(active) and active.medal.isDestroyed() then
        active.medal, active.done = medal, done
        if active.description then medal.setDescription(active.description) end
        return
    end
    local round = {play = play, medal = medal, index = play.opening.index, done = done}
    active = round
    Storm.hold(play, true)
    if play.opening.spinning then return complete(round) end
    refresh(round)
end

function FirstStorm.again(play, color)
    if active and active.play == play then refresh(active, color) end
end

function FirstStorm.changed(play, redraw, departing)
    if not active or active.play ~= play then return end
    -- Invalidate both answers before a queued confirmation or marker retry
    -- can use the old roster. Once the spin starts, both entries are gone.
    if departing and active.first and (active.first.color == departing or active.second.color == departing) then
        active.first, active.second = nil, nil
        Prompt.clear()
    end
    -- TTS updates the roster after the event. In hotseat it evaluates
    -- visibility for the new player only when the panel is redrawn.
    Wait.frames(function()
        if active and active.play == play then refresh(active, nil, redraw) end
    end, 2)
end

return FirstStorm
