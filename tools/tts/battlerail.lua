-- Match BattleControls and CalloutSurface. One CSS pixel is .024 inches.
-- Public captions never include the contents of a private wheel.
local BattleRail = {}
local pieces, secondsLeft = {}, nil
local ground, button, ink, muted = "#211C16", "#453B30", "#FFF5DF", "#D7CBB4"
local slots = {left=-3.312, right=3.312}
local function erase(key)
    local item = pieces[key]
    pieces[key] = nil
    if item and not item.object.isDestroyed() then item.object.destruct() end
end

-- Trigger colliders receive the mouse without exerting force. The
-- backdrop and the lettering don't even need a mouse target.
local function float(object, interactive)
    object.use_gravity = false
    object.interactable = interactive
    if object.getComponentsInChildren then
        for _, collider in ipairs(object.getComponentsInChildren("Collider")) do
            if interactive then collider.set("isTrigger", true) else collider.set("enabled", false) end
        end
    end
end

local function model(part, tint)
    local mesh = Pieces.model("/obj/battle/" .. part .. ".obj")
    local collider = part == "claim" and Pieces.model("/obj/battle/claim-collider.obj") or mesh
    local color = Pieces.tint(tint)
    if part == "panel" then color.a = .86 end
    return {
        Name="Custom_Model", ColorDiffuse=color, HideWhenFaceDown=false,
        CustomMesh={
            MeshURL=mesh, ColliderURL=collider, Convex=part ~= "panel",
            MaterialIndex=3, TypeIndex=0, CastShadows=part ~= "panel",
            CustomShader={SpecularIntensity=0, SpecularSharpness=2, FresnelStrength=0}
        },
        Transform={rotX=0,rotY=0,rotZ=0,scaleX=1,scaleY=1,scaleZ=1}
    }
end

local function place(b, key, kind, data, x, y, z, interactive)
    local item = pieces[key]
    local pos = {b.center.x+x,y,b.center.z+z}
    if item and item.kind == kind and item.active == interactive and not item.object.isDestroyed() then
        item.used = true
        if math.abs(item.pos[1]-pos[1])+math.abs(item.pos[3]-pos[3]) > .001 then
            item.pos = pos
            if not item.loading then Motion.home(item.object, pos, item.rot, function() float(item.object,interactive) end) end
        end
        return item.object
    end
    erase(key)
    local pose = data.Transform
    pose.posX, pose.posY, pose.posZ = pos[1],pos[2],pos[3]
    data.GMNotes = "dz:battle:" .. key
    data.Hands, data.Sticky, data.Grid, data.Snap = false, false, false, false
    data.Locked, data.DragSelectable, data.Tooltip = not interactive, false, interactive
    local entry = {used=true, kind=kind, pos=pos, rot={pose.rotX,pose.rotY,0}, active=interactive}
    pieces[key] = entry
    -- TTS installs a fresh collider after the spawn callback for an
    -- uncached OBJ. Finish importing below the table before lifting it.
    data.Locked, pose.posY, entry.loading = true, -7, true
    local function present(o)
        if pieces[key] ~= entry or o.isDestroyed() then return end
        if o.spawning or o.loading_custom then return Wait.frames(function() present(o) end,2) end
        entry.loading = false
        o.setLock(not interactive)
        float(o,interactive)
        o.setPosition(entry.pos)
        Wait.frames(function()
            if pieces[key] == entry and not o.isDestroyed() and not Motion.busy(o) then float(o,interactive) end
        end,3)
    end
    entry.object = spawnObjectData({data=data, callback_function=function(o)
        Wait.frames(function() present(o) end,2)
    end})
    entry.object.use_gravity = false
    entry.object.interactable = false
    return entry.object
end

local function label(b, key, x, z, text, size, tint, height)
    -- TTS anchors 3DText above the ink. Its lowercase f also drops below
    -- the baseline. Centre the painted line and keep it close to the OBJ
    -- face so it stays centred when viewed across the table.
    local offset = size * (text:find("[fgjpqy]") and .01095 or .00935)
    local object = place(b, key, "ink"..size..tint, {
        Name="3DText", Transform={rotX=90,rotY=0,rotZ=0,scaleX=1,scaleY=1,scaleZ=1},
        Text={Text=text,fontSize=size,colorstate=Pieces.tint(tint)}
    }, x, height or 1.675, z + offset, false)
    object.TextTool.setValue(text)
end

function BattleRail.faction(play, side)
    if side then
        for _, row in ipairs(play.order or {}) do if row.seat == side.seat then return row end end
    end
end

local function readiness(token, ready)
    local lines, n = {}, ready and 1 or 30
    local color = Pieces.tint(ready and "#69DB7C" or "#FFD43B")
    for dash = 0, n-1 do
        local points, count = {}, ready and 96 or 4
        for i = 0,count do
            local angle = (dash + (ready and 1 or .59)*i/count) * math.pi * 2/n
            points[#points+1] = {1.084*math.cos(angle),.056,1.084*math.sin(angle)}
        end
        lines[#lines+1] = {points=points, thickness=.044, color=color}
    end
    token.setVectorLines(lines)
end

local function claim(play, key, x)
    local b = play.battle
    local side = b.sides[key]
    local row = BattleRail.faction(play, side)
    if not row then
        local disc = place(b, key, "claim", model("claim",button), x,1.625,0,true)
        local title = "Claim " .. key
        disc.setName(title)
        disc.setDescription("Click to plan, flip to claim or drop a faction token here. " .. b.name)
        local left = key == "left"
        label(b, key.."Claim", x, left and .31 or 0, title, 30, ink)
        if left then
            label(b, "role", x,-.14,"Aggressor,", 23, muted)
            label(b, "ties", x,-.49,"normally wins ties", 23, muted)
        end
    else
        local data = Medal.crest(row, 3.92, false)
        data.CustomImage.CustomTile.Thickness = .10
        local disc = place(b, key, "seat"..row.seat, data, x,1.635,0,true)
        disc.setName(row.name .. (side.ready and "   /   Ready" or "   /   Preparing"))
        disc.setDescription(side.ready and "Click or flip to undo Ready."
            or "Click your crest to plan. Click another crest or flip to mark it ready. Turn to release this side.")
        if pieces[key].ready ~= side.ready then
            pieces[key].ready = side.ready
            readiness(disc, side.ready)
        end
    end
end

function BattleRail.shift(play, above, color)
    local b = play.battle
    if not b or b.stage ~= "preparing" or not Tabletop.participating(color) then return end
    local center = BattlePlace.choose(play, b.point, above)
    if not center then return Tabletop.notify("There isn't enough room on that side.", color) end
    b.center, b.above = center, above
    return BattleRail.show(play)
end

local function action(b, key, part, x, z, text, hint, chosen, width, depth)
    local data = model(part, chosen and "#FFD772" or button)
    data.Transform.scaleX, data.Transform.scaleZ = width or 1, depth or 1
    local item = place(b, key, part, data, x,1.625,z,true)
    item.setName(text)
    item.setDescription(hint)
    item.setColorTint(data.ColorDiffuse)
    label(b, key.."Label", x,z,text, key == "control" and part == "choice" and 20 or 23, chosen and ground or ink)
    return item
end

local function prepare(play)
    local b = play.battle
    local claimed = b.sides.left or b.sides.right
    if claimed then
        action(b,"plan","left",-1.08,-3.06,"Battle plan","Click or flip to visit your private wheel.",true)
    end
    local cancel = action(b,"control",claimed and "right" or "cancel",claimed and 1.08 or 0,-3.06,
        claimed and "Cancel" or "Cancel battle", "Click to cancel. Q moves the panel above the target, E below.")
    cancel.clearContextMenu()
    cancel.addContextMenuItem("Above the target", function(color) BattleRail.shift(play,true,color) end)
    cancel.addContextMenuItem("Below the target", function(color) BattleRail.shift(play,false,color) end)
end

local function results(b)
    local votes = {}
    local options = {left="Left side won", right="Right side won", none="No winner"}
    for key, x in pairs(slots) do
        local choice = b.sides[key].choice
        if choice then
            votes[choice] = true
            label(b, key.."Vote", x,-2.36,options[choice],20,ink,1.59)
        end
    end
    if b.tableChoice then votes = {[b.tableChoice]=true} end
    action(b, "left","left",-1.08,-3.06,"Left won","Click if the aggressor won.",votes.left)
    action(b, "right","right",1.08,-3.06,"Right won","Click if the defender won.",votes.right)
    action(b, "none","choice",0,0,"No winner","Click if neither side won.",votes.none,.83,.94)
    action(b, "control","choice",0,-.97,"Resolve battle",b.tableChoice and "Click to confirm the table's call."
        or "Click to accept a single call. Conflicting calls give no winner.",false,.96,.72)
    local a, c = b.sides.left.choice, b.sides.right.choice
    if b.tableChoice then
        label(b, "waiting", 0,.86,"Table · " .. options[b.tableChoice],16,ink,1.59)
    elseif a or c then
        local message = a and c and "Calls differ" or ("Waiting for " .. seats[(a and b.sides.right or b.sides.left).seat])
        label(b, "waiting", 0,.86,message,18,ink,1.59)
    end
end

-- At zero, turn the existing faction backs edge-on. The wheel takes
-- over at that exact angle and centre with the plan on its other face.
function BattleRail.turnBacks(t)
    for key in pairs(slots) do
        local item = pieces[key]
        if item and not item.object.isDestroyed() then
            local back, p = item.object, item.pos
            if t == 0 then
                item.used, item.active = true, false
                Motion.cancel(back)
                back.setLock(true)
                float(back, false)
                back.setVectorLines({})
            elseif t >= 1 then
                erase(key)
            else
                local angle = t*t*90
                back.setPosition({p[1],p[2]+.125*t+2.04*math.sin(math.rad(angle)),p[3]})
                back.setRotation({0,item.rot[2],angle})
            end
        end
    end
end

function BattleRail.show(play, seconds)
    local b = play.battle
    secondsLeft = seconds
    for _, item in pairs(pieces) do item.used = false end
    Strike.show(b)
    place(b,"tray","panel",model("panel",ground),0,1.55,0,false)
    if b.stage == "revealed" then
        results(b)
    elseif b.stage == "opening" then
        BattleRail.turnBacks(0)
    else
        for key, x in pairs(slots) do claim(play,key,x) end
        if seconds then label(b,"count",0,0,tostring(seconds),48,ink,1.61)
        else prepare(play) end
    end
    for key, item in pairs(pieces) do if not item.used then erase(key) end end
end

function BattleRail.restore()
    for _, object in ipairs(getObjects()) do
        if object.getGMNotes():match("^dz:battle:") then
            float(object, false)
            object.destruct()
        end
    end
end

function BattleRail.clear()
    Strike.clear()
    for key in pairs(pieces) do erase(key) end
    pieces, secondsLeft = {}, nil
end

local function identify(object)
    local key = object.getGMNotes():match("^dz:battle:(%a+)$")
    local item = pieces[key]
    if item and item.object and item.object.getGUID() == object.getGUID() then return key,item end
end

function BattleRail.repair(object, play)
    local key, item = identify(object)
    if not item then return end
    local b = play.battle
    Wait.frames(function()
        if play.battle == b and pieces[key] == item and item.object.isDestroyed() then BattleRail.show(play, secondsLeft) end
    end,1)
end

function BattleRail.key(object)
    local key, item = identify(object)
    if item and item.active then return key end
end

function BattleRail.home(object, key)
    local item = pieces[key]
    if item and not object.isDestroyed() and item.object.getGUID() == object.getGUID() then
        Motion.home(object, item.pos, item.rot, function() float(object,true) end)
    end
end

function BattleRail.hit(b, point)
    if b.stage ~= "preparing" then return end
    for key,x in pairs(slots) do
        if (point.x-b.center.x-x)^2 + (point.z-b.center.z)^2 < 2.16^2 then return key end
    end
end

return BattleRail
