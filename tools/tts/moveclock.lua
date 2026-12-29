-- Only elapsed time is saved. The ring follows the first unfinished faction.
local MoveClock = {}
local duration, tau = 180, 2 * math.pi
local rim, yaw, painted, actor, current
local ink, brass = Pieces.tint("#1F150F"), Pieces.tint("#AF8553")
local gold, light = Pieces.tint("#FFD073"), Pieces.tint("#FFF2BE")
local amber, hot, dark = Pieces.tint("#FC923C"), Pieces.tint("#FF5538"), Pieces.tint("#A83820")

-- The pivot stays below the board. Turning it carries the dial around the
-- outside of the map without a collider or click target over the crest.
local height = 5 + ringTop + .045
local function point(angle, radius, lift)
    return {radius*math.sin(angle), height + lift, ringRadius + radius*math.cos(angle)}
end

local function arc(lines, color, width, radius, lift, length)
    local points, n = {}, math.max(1, math.ceil(96 * length / tau))
    for i = 0, n do points[i+1] = point(length*i/n, radius, lift) end
    lines[#lines+1] = {points=points, color=color, thickness=width}
end

local function draw(elapsed, paused)
    local overtime = elapsed >= duration
    local stamp = paused and -1 or math.floor(elapsed * (overtime and 2 or 5))
    if painted == stamp then return end
    painted = stamp
    local lines = {}
    local color = gold
    if paused then color = brass
    elseif overtime then color = stamp % 2 == 0 and hot or dark
    elseif elapsed >= duration - 30 then color = amber end
    local length = overtime and tau or tau*(1-elapsed/duration)
    arc(lines, brass, .205, 1.418, 0, tau)
    arc(lines, ink, .175, 1.418, .006, tau)
    arc(lines, color, .114, 1.418, .012, math.max(.001, length))
    -- Each third of the bezel represents one minute.
    for i = 0, 2 do
        local a = i*tau/3
        lines[#lines+1] = {points={point(a, 1.33, .018), point(a, 1.505, .018)}, color=ink, thickness=.05}
        lines[#lines+1] = {points={point(a, 1.36, .024), point(a, 1.48, .024)}, color=light, thickness=.018}
    end
    rim.setVectorLines(lines)
end

local function stop()
    if rim and not rim.isDestroyed() then rim.destruct() end
    rim, actor, current, yaw, painted = nil, nil, nil, nil, nil
end

function MoveClock.restore()
    stop()
    for _, piece in ipairs(getObjects()) do
        if piece.getGMNotes() == "dz:movement:rim" then piece.destruct() end
    end
end

local function paused(play)
    return play.turns.paused or play.queue or play.battle or play.result or (play.auction and play.auction.standalone)
end

local function aim(play)
    yaw = Ring.rotation(play, actor.seat)
    if not rim or rim.isDestroyed() then
        rim = spawnObjectData({data={
            Name="BlockSquare", GMNotes="dz:movement:rim", Locked=true, Hands=false,
            Tooltip=false, Sticky=false, DragSelectable=false, Snap=false, Grid=false,
            Transform={posX=0,posY=-5,posZ=0,rotX=0,rotY=yaw,rotZ=0,scaleX=1,scaleY=1,scaleZ=1}
        }})
        rim.interactable = false
    else
        rim.setRotationSmooth({0,yaw,0}, false, true)
    end
    painted = nil
end

function MoveClock.show(play, row, restart)
    if not row then return stop() end
    actor, current = row, play.turns
    current.elapsed = current.elapsed or {}
    local key = tostring(row.seat)
    current.elapsed[key] = restart and 0 or current.elapsed[key] or 0
    if not rim or rim.isDestroyed() or yaw ~= Ring.rotation(play,row.seat) then aim(play) end
    painted = nil
    draw(current.elapsed[key], paused(play))
end

function MoveClock.tick(play, delta)
    if not current or play.turns ~= current or not delta then return end
    if rim.isDestroyed() then aim(play) end
    local key = tostring(actor.seat)
    local before = current.elapsed[key]
    if paused(play) then return draw(before, true) end
    local elapsed = before + delta
    current.elapsed[key] = elapsed
    if before < duration and elapsed >= duration then
        printToAll(actor.name:gsub("[%[%]<>]", "") .. " is in overtime. Flip the crest when finished.", amber)
    elseif before < duration/2 and elapsed >= duration/2 then
        Tabletop.notify("Half your movement time remains. Flip your faction crest when you finish.", seats[actor.seat], gold)
    end
    draw(elapsed, false)
end

function MoveClock.controls(play, coin, refresh)
    local step = play.phaseStep
    local function change(color, reset)
        if not current or play.turns ~= current or step ~= play.phaseStep or play.queue then return end
        if not Player[color] or not (Player[color].seated or Player[color].host) then return end
        if reset then current.elapsed[tostring(actor.seat)] = 0
        else current.paused = not current.paused end
        painted = nil
        refresh(play)
    end
    local stopped = play.turns and play.turns.step == step and play.turns.paused
    coin.addContextMenuItem(stopped and "Resume timer" or "Pause timer", function(color) change(color, false) end)
    coin.addContextMenuItem("Reset timer", function(color) change(color, true) end)
end

return MoveClock
