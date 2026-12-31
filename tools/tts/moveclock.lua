-- The arrows follow storm order in both phases. Only Movement has a clock.
local MoveClock = {}
local duration, tau = 180, 2 * math.pi
local clock = {}
local ink, brass = Pieces.tint("#1F150F"), Pieces.tint("#AF8553")
local gold, light = Pieces.tint("#FFD073"), Pieces.tint("#FFF2BE")
local amber = Pieces.tint("#FC923C")

-- Only the arrows and dial are visible. Rotate a transparent pivot in
-- the tabletop so there is no moving block underneath it.
local height = .5 + ringTop + .045
local function point(angle, radius, lift)
    return {radius*math.sin(angle), height + lift, ringRadius + radius*math.cos(angle)}
end

-- Keep every vertex on the same spoke while the endpoint retreats.
local function arc(color, width, lift, length)
    local points = {}
    for i = 0, 95 do
        local angle = tau*i/96
        if angle >= length then break end
        points[#points+1] = point(angle, 1.418, lift)
    end
    points[#points+1] = point(length, 1.418, lift)
    return {points=points, color=color, thickness=width}
end

local function layer(key, yaw)
    local piece = spawnObjectData({data={
        Name="BlockSquare", GMNotes=clock.prefix .. key, Locked=true, Hands=false,
        ColorDiffuse={r=0,g=0,b=0,a=0},
        Tooltip=false, Sticky=false, DragSelectable=false, Snap=false, Grid=false,
        Transform={posX=0,posY=-.5,posZ=0,rotX=0,rotY=yaw,rotZ=0,scaleX=1,scaleY=1,scaleZ=1}
    }})
    piece.interactable = false
    return piece
end

-- Bracket the active crest even when the last sliver of time is gone.
-- The neighbouring sector starts 2.86 inches from the centre of the socket.
local function pointer(lines, side)
    local function stroke(x, lift, width, tint)
        local y = height + lift
        lines[#lines+1] = {color=tint, thickness=width, points={
            {side*(x+.46), y, ringRadius+.84},
            {side*x, y, ringRadius+.38},
            {side*(x+.46), y, ringRadius-.08}
        }}
    end
    stroke(1.78, .02, .38, ink)
    stroke(1.78, .03, .25, gold)
    stroke(1.73, .04, .08, light)
    stroke(2.17, .02, .14, ink)
    stroke(2.17, .03, .07, gold)
end

local function arrows()
    local lines = {}
    pointer(lines, -1)
    pointer(lines, 1)
    return lines
end

local function bezel(stroke)
    local lines = arrows()
    lines[#lines+1] = arc(brass, .205, 0, tau)
    lines[#lines+1] = arc(ink, .175, .006, tau)
    if stroke then lines[#lines+1] = stroke end
    -- Each third of the bezel represents one minute.
    for i = 0, 2 do
        local a = i*tau/3
        lines[#lines+1] = {points={point(a, 1.33, .018), point(a, 1.505, .018)}, color=ink, thickness=.05}
        lines[#lines+1] = {points={point(a, 1.36, .024), point(a, 1.48, .024)}, color=light, thickness=.018}
    end
    return lines
end

-- TTS replaces the whole list on every change. Only the countdown
-- changes at rest. In flight, one pivot carries the complete dial.
local function alignStroke()
    if clock.stroke and not clock.stroke.isDestroyed() and clock.strokeYaw ~= clock.yaw then
        clock.stroke.setRotation({0, clock.yaw, 0})
        clock.strokeYaw = clock.yaw
    end
end

local function draw(elapsed, paused)
    local moving = clock.travel ~= nil
    if not moving and (not clock.stroke or clock.stroke.isDestroyed()) then
        clock.stroke = layer("stroke", clock.angle)
        clock.strokeYaw, clock.painted = clock.angle, nil
    end
    local stamp = math.floor(elapsed * 5)
    if paused then stamp = -1 - stamp end
    if clock.painted == stamp and clock.combined == moving then return end
    local color = paused and brass or (elapsed >= duration - 30 and amber or gold)
    local stroke = arc(color, .114, moving and .013 or .012, math.max(.001, tau*(1-elapsed/duration)))
    if moving then
        clock.rim.setVectorLines(bezel(stroke))
    else
        alignStroke()
        clock.stroke.setVectorLines({stroke})
    end
    -- At both ends of a move, give guests time to receive the new
    -- stroke while the two pivots still point at the same crest.
    if clock.combined ~= moving then clock.overlap = .125 end
    clock.combined, clock.painted = moving, stamp
end

local function displayName(row)
    local name = row.name:gsub("[%[%]<>]", ""):gsub("[%z\1-\32\127]+", " "):match("^ *(.-) *$")
    if name == "" then return seats[row.seat] end
    return Lettering.short(name, 26, true)
end

local function identify(row)
    local text = displayName(row) .. (clock.turns.battle and " to battle" or " to move")
    if clock.caption and not clock.caption.isDestroyed() then return clock.caption.TextTool.setValue(text) end
    clock.caption = spawnObjectData({data={
        Name="3DText", GMNotes=clock.prefix .. "active", Locked=true, Hands=false,
        Tooltip=false, Sticky=false, DragSelectable=false, Snap=false, Grid=false,
        Text={Text=text, fontSize=52, colorstate=light},
        Transform={posX=0,posY=.56,posZ=Tabletop.phaseHeadingZ+1.01,rotX=90,rotY=0,rotZ=0,scaleX=1,scaleY=1,scaleZ=1}
    }})
    clock.caption.interactable = false
end

local function stop()
    if clock.rim and not clock.rim.isDestroyed() then clock.rim.destruct() end
    if clock.stroke and not clock.stroke.isDestroyed() then clock.stroke.destruct() end
    if clock.caption and not clock.caption.isDestroyed() then clock.caption.destruct() end
    clock = {}
end

function MoveClock.restore()
    stop()
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes()
        if tag == "dz:movement:rim" or tag == "dz:movement:stroke" or tag == "dz:movement:active"
            or tag == "dz:battleTurn:rim" or tag == "dz:battleTurn:active" then piece.destruct() end
    end
end

local function paused(play)
    return play.turns.paused or play.queue or play.battle or play.result or (play.auction and play.auction.standalone)
end

-- Unroll the rim at the storm. Like Storm.distance, a crest sharing its
-- sector goes last, so the sweep can reach the storm but never pass it.
local function sweep(from, target, storm)
    if not storm then return (target - from + 180) % 360 - 180 end
    local _, cut = Ring.snap(storm)
    return (target - cut) % 360 - (from - cut) % 360
end

local function aim(play)
    local yaw = Ring.rotation(play, play.order[clock.id].seat)
    if not clock.rim or clock.rim.isDestroyed() then
        clock.rim = layer("rim", yaw)
        clock.rim.setVectorLines(clock.turns.battle and arrows() or bezel())
        clock.angle, clock.travel = yaw, nil
        clock.combined, clock.painted, clock.overlap = false, nil, nil
    elseif clock.yaw == yaw and clock.storm == play.storm then
        return
    else
        -- A flip can redirect the indicator before the last move ends.
        local delta = sweep(clock.angle, yaw, play.storm)
        clock.travel = delta ~= 0 and {
            from=clock.angle, delta=delta, elapsed=0, seconds=.24 + math.abs(delta)/335
        } or nil
    end
    clock.yaw, clock.storm = yaw, play.storm
end

local function rotate(delta)
    if clock.overlap then
        clock.overlap = clock.overlap - delta
        if clock.overlap > 0 then return end
        -- Only travel uses the leftover time. The turn clock keeps
        -- counting the full frame, including the overlap.
        delta, clock.overlap = -clock.overlap, nil
        if not clock.combined then
            clock.rim.setVectorLines(bezel())
        elseif clock.stroke and not clock.stroke.isDestroyed() then
            clock.stroke.setVectorLines({})
        end
    end
    local move = clock.travel
    if not move then return end
    move.elapsed = move.elapsed + delta
    local t = move.elapsed / move.seconds
    -- Move the empty pivot midway, well after its old line disappears.
    if t >= .5 then alignStroke() end
    if t >= 1 then
        clock.angle, clock.travel = clock.yaw, nil
    else
        clock.angle = Motion.sweep(move.from, move.delta, t)
    end
    clock.rim.setRotation({0, clock.angle, 0})
end

function MoveClock.show(play, id, restart)
    if not id then return stop() end
    local row, turns = play.order[id], play.turns
    if clock.turns ~= turns then
        stop()
        clock.turns = turns
        clock.prefix = turns.battle and "dz:battleTurn:" or "dz:movement:"
    end
    if clock.id ~= id or not clock.caption or clock.caption.isDestroyed() then identify(row) end
    clock.id = id
    aim(play)
    if turns.battle then return end
    turns.elapsed = turns.elapsed or {}
    local key = tostring(row.seat)
    turns.elapsed[key] = restart and 0 or turns.elapsed[key] or 0
    draw(turns.elapsed[key], paused(play))
end

function MoveClock.tick(play, delta)
    local turns, id = play.turns, clock.id
    if not id or turns ~= clock.turns or not delta then return end
    if clock.rim.isDestroyed() then aim(play) end
    rotate(delta)
    if turns.battle then return end
    local row = play.order[id]
    local key = tostring(row.seat)
    local before = turns.elapsed[key]
    if paused(play) then return draw(before, true) end
    local elapsed = before + delta
    turns.elapsed[key] = elapsed
    if elapsed >= duration then
        local hint = #turns.done + 1 < #play.order and " Flip the crest back up for another three minutes." or ""
        printToAll(displayName(row) .. " ran out of time." .. hint, amber)
        return id
    elseif before < duration/2 and elapsed >= duration/2 then
        Tabletop.notify("Half your movement time remains. Flip your faction crest when you finish.", seats[row.seat], gold)
    end
    draw(elapsed, false)
end

function MoveClock.controls(play, coin, refresh)
    local step = play.phaseStep
    local function change(color, reset)
        local current = clock.turns
        if not current or not current.movement or play.turns ~= current or step ~= play.phaseStep or play.queue then return end
        if not Tabletop.participating(color) then return end
        if reset then current.elapsed[tostring(play.order[clock.id].seat)] = 0
        else current.paused = not current.paused end
        clock.painted = nil
        refresh(play)
    end
    local stopped = play.turns and play.turns.step == step and play.turns.paused
    coin.addContextMenuItem(stopped and "Resume timer" or "Pause timer", function(color) change(color, false) end)
    coin.addContextMenuItem("Reset timer", function(color) change(color, true) end)
end

return MoveClock
