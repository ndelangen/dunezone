local Welcome = {}
Welcome.permission = "If TTS asks, the host must allow web requests\nto dune.zone so the table can load the rulesets."
local brass, parchment = "#BD9D62", "#DACDAF"
local entries, status, active, sign, heading = {}, nil, nil, nil, nil
local bannerZ, capacity, pages = 6.9, 8, 1
local scope = nil

function Welcome.bannerZ() return bannerZ end
local browse = "Turn to show all rulebooks   ·   Flip to play"

local function transform(x, y, z, width, height, depth)
    return {posX=x, posY=y, posZ=z, rotX=0, rotY=0, rotZ=0, scaleX=width, scaleY=height, scaleZ=depth}
end

local function put(data, item)
    local tag = item and (item.index and "book:" .. item.index or "coin:" .. item.step) or "desk"
    data.GMNotes = "dz:welcome:" .. tag
    data.Hands, data.Sticky, data.Grid, data.Snap = false, false, false, false
    data.Locked, data.DragSelectable, data.Tooltip = not item or data.Locked == true, false, item ~= nil
    local object = spawnObjectData({data=data})
    if item then
        item.object = object
        entries[data.GMNotes] = item
    else
        object.interactable = false
    end
    return object
end

local function text(title, size, x, y, z, ink)
    local t = transform(x,y,z,1,1,1)
    t.rotX = 90
    return {
        Name = "3DText", Transform = t, Locked = true, Tooltip = false, Hands = false,
        Text = {Text = title, fontSize = size, colorstate = Pieces.tint(ink or parchment)}
    }
end

local function cloth()
    local scale = 11.5 / 3084
    local logo = transform(-5.75,0.52,bannerZ+0.24-339.5*scale,scale,0.007,scale)
    logo.rotY = 180
    sign = put({
        Name="Custom_Model", Transform=logo, ColorDiffuse=Pieces.tint(parchment),
        CustomMesh={MeshURL=Pieces.model("/obj/books/logo.obj"), MaterialIndex=3,
            TypeIndex=4, Convex=false, CastShadows=false,
            CustomShader={SpecularIntensity=0,SpecularSharpness=2,FresnelStrength=0}}
    })
    heading = put(text("Choose a ruleset", Lettering.heading.size, 0, 0.53, bannerZ-2.07, Lettering.heading.ink))
    status = put(text("", Lettering.instruction.size, 0, 0.54, -bannerZ-0.58, Lettering.instruction.ink))
end

function Welcome.message(message)
    if status and not status.isDestroyed() then status.TextTool.setValue(message) end
end

function Welcome.reading(title)
    if not active or active.busy then return end
    for _, piece in ipairs({sign, heading}) do
        if piece and not piece.isDestroyed() then
            if title then Tabletop.onlyFor(piece, nil) else piece.setInvisibleTo({}) end
        end
    end
    Welcome.message(title and (title:gsub("[%[%]<>%c]", "") .. "   ·   Turn to close   ·   Flip to play") or browse)
end

local function cover(rule, index)
    local digest = (rule.cover or ""):match("^/user%-images/([0-9a-f]+)%.jpg$")
    if digest and #digest == 64 then return Files.resolve(api .. "covers/" .. digest .. ".jpg") end
    return Files.url(defaultCovers[index % 2 == 0 and 2 or 1])
end

local function label(name)
    local title = name:gsub("[%[%]<>]", ""):gsub("%s+", " "):gsub("’", "'")
    if #title <= 17 then return title, math.min(56, math.floor(655 / math.max(1,#title))) end
    local split
    for i in title:gmatch("() ") do
        if not split or math.abs(#title / 2 - i) < math.abs(#title / 2 - split) then split = i end
    end
    local function trim(row)
        if #row <= 20 then return row end
        return row:sub(1,19):gsub("[\194-\244][\128-\191]*$", "") .. "…"
    end
    if split then return trim(title:sub(1,split-1)) .. "\n" .. trim(title:sub(split+1)), 29 end
    return trim(title), 32
end

local function square(part, image, pose)
    return {
        Name = "Custom_Model", Transform = pose, ColorDiffuse = Pieces.tint("#FFFFFF"),
        HideWhenFaceDown = false, Tooltip = false, Hands = false,
        CustomMesh = {
            MeshURL = Pieces.model("/obj/ruleset/" .. part .. ".obj"), DiffuseURL = image,
            ColliderURL = Pieces.model("/obj/ruleset/collider.obj"), Convex = true,
            MaterialIndex = 3, TypeIndex = 0, CastShadows = true,
            CustomShader = {SpecularIntensity=0,SpecularSharpness=2,FresnelStrength=0}
        },
    }
end

local function ruleset(rule, index, x, z, delay)
    local pose = transform(x,0.635,z,1,1,1)
    local data = square("base", Files.url("/obj/table/rail.png"), pose)
    data.ChildObjects = {square("cover", cover(rule, index), transform(0,0,0,1,1,1))}
    data.Nickname = rule.name
    data.Description = "Turn to show all rulebooks. Turn again to close them. Flip to play.\nhttps://dune.zone/rulesets/" .. rule.slug
    local item = {index=index, x=x, z=z, y=pose.posY, yaw=pose.rotY}
    local caption = Lettering.caption(rule.name, 6.7, 0.008, x, z-3.62)
    if not caption then
        local title, size = label(rule.name)
        caption = text(title, size, x, 0.54, z-3.62)
    end
    item.label = put(caption)
    if delay and Time and Time.time then
        data.Locked, data.Transform.posY = true, -3
    end
    local o = put(data, item)
    if not data.Locked then return end
    item.arriving = true
    o.interactable = false
    Motion.run(delay, 0.48, function(t)
        if entries["dz:welcome:book:" .. index] ~= item or o.isDestroyed() then return false end
        o.setPosition({x,item.y + (1-t)*2.1,z+(1-t)*1.25})
        o.setRotation({-18*(1-t),item.yaw,0})
    end, function()
        item.arriving = nil
        o.setLock(false)
        o.interactable = not active.busy
    end)
end

function Welcome.landed()
    local ready, total = 0, 0
    for _, item in pairs(entries) do
        if item.index and not item.object.isDestroyed() then
            total = total + 1
            if not item.arriving then ready = ready + 1 end
        end
    end
    return ready == total, ready, total
end

local function coin(title, x, z, step)
    local object = put({
        Name = "backgammon_piece_white", Nickname = title, ColorDiffuse = Pieces.tint(brass),
        Transform = transform(x,0.96,z,2.2,1.45,2.2)
    }, {step=step, title=title, x=x, z=z, y=0.96})
    local symbol = step == 0 and "/vector/icon/turn.svg" or "/vector/generic/arrowhead-triangle.svg"
    Pieces.relief(object,symbol,1.27,0.165,Pieces.tint("#261811"),step * 90)
end

function Welcome.loading(label)
    if heading and not heading.isDestroyed() then
        heading.TextTool.setValue(label or (active and active.catalogue and "Choose a ruleset" or "Rulesets unavailable"))
    end
    if not label and active and not active.catalogue and not entries["dz:welcome:coin:0"] then
        coin("Flip to reload the catalogue",0,-1.7,0)
    end
    for _, item in pairs(entries) do
        if not item.object.isDestroyed() then item.object.interactable = not label end
    end
    if scope and not scope.isDestroyed() then scope.interactable = not label end
end

function Welcome.downloading()
    Welcome.loading("Loading rulesets")
    Welcome.message("")
end

local function filter(z)
    local control = put(Flat.shape(0, z, 7.6))
    control.setGMNotes("dz:welcome:scope")
    scope = control
    Flat.enable(control)
end

function Welcome.toggle(s, object, color)
    if not scope or scope ~= object or s ~= active or s.busy or not Tabletop.participating(color) then return end
    if Welcome.held() then return Welcome.message("Set down the tokens first.") end
    s.page, s.allRulesets = 1, not s.allRulesets or nil
    return true
end

function Welcome.clear()
    entries, status, active, scope = {}, nil, nil, nil
    for _, object in ipairs(getObjects()) do
        if (object.getGMNotes() or ""):match("^dz:welcome:") then object.destruct() end
    end
end

function Welcome.create(s)
    Welcome.clear()
    active = s
    local rules = s.catalogue and s.catalogue.rulesets or {}
    -- Keep original indices so saved drafts and supplemental components can
    -- still refer to rulesets that cannot start a game on their own.
    local visible, canExpand = {}, false
    for i, rule in ipairs(rules) do
        if rule.ready ~= true then canExpand = true end
        if rule.ready == true or s.allRulesets then visible[#visible+1] = i end
    end
    pages = math.max(1, math.ceil(#visible/capacity))
    -- The loading screen has no covers yet. Keep the saved page until they arrive.
    local page = math.max(1, math.min(pages, s.page or 1))
    if s.catalogue then s.page = page end
    local first = 1 + (page-1)*capacity
    local count = math.min(capacity,#visible-first+1)
    bannerZ = count > 4 and 10.8 or 6.9
    cloth()
    if canExpand then
        local z = -bannerZ - 2.5
        local title = s.allRulesets and "Show ready rulesets" or "Show all rulesets"
        filter(z)
        put(Flat.caption(title, 0, z))
    end
    if count == 0 then
        if s.busy then
            Welcome.loading("Connecting to dune.zone")
            return Welcome.message(Welcome.permission)
        end
        coin("Flip to reload the catalogue",0,-1.7,0)
        return Welcome.message("No rulesets ready. Flip the coin to check again.")
    end
    for i = 0,count-1 do
        local row, column = math.floor(i / 4), i % 4
        local width = math.min(4,count-row*4)
        local x = (column - (width-1)/2) * 7.19
        local z = count > 4 and 3.12 - row*8.14 or -0.65
        local index = visible[first+i]
        ruleset(rules[index], index, x, z, i * 0.084)
    end
    if pages > 1 then
        coin("Previous rulesets",-13.6,-12.34,-1)
        coin("More rulesets",13.6,-12.34,1)
        Welcome.message(browse .. "     ·     " .. s.page .. " of " .. pages)
    else
        Welcome.message(browse)
    end
end

function Welcome.held(except)
    for _, entry in pairs(entries) do
        local object = entry.object
        if entry ~= except and not object.isDestroyed() and
            object.held_by_color and object.held_by_color ~= "" then return true end
    end
    return false
end

local function returnHome(object, item)
    Motion.home(object, {item.x,item.y,item.z}, {0,item.yaw or 0,0}, function()
        if active and not object.isDestroyed() then object.interactable = not active.busy end
    end)
end

local function choose(s, item, color, direction)
    if s.busy or not Tabletop.participating(color) then return end
    if Welcome.held(item) then return Welcome.message("Set down the tokens first.") end
    if item.index then return item.index end
    if item.step == 0 then return "retry" end
    s.page = (s.page - 1 + item.step*direction) % pages + 1
    Welcome.create(s)
end

local function locate(object)
    local key = object.getGMNotes()
    local item = entries[key]
    if item and item.object.getGUID() == object.getGUID() then return item, key end
end

function Welcome.destroy(s, object)
    if active ~= s then return end
    if scope == object then
        local previous = entries
        scope = nil
        return Wait.frames(function()
            if active == s and entries == previous then filter(-bannerZ-2.5) end
        end, 1)
    end
    local item, key = locate(object)
    if not item then return end
    local previous = entries
    entries[key] = nil
    Wait.frames(function()
        if active ~= s or entries ~= previous then return end
        if item.index then
            if item.label and not item.label.isDestroyed() then item.label.destruct() end
            ruleset(s.catalogue.rulesets[item.index], item.index, item.x, item.z)
        else
            coin(item.title, item.x, item.z, item.step)
        end
    end,1)
end

function Welcome.rotate(s, object, spin, flip, color, oldSpin, oldFlip)
    local item, key = locate(object)
    if not item then return end
    Wait.frames(function()
        if entries[key] == item and not object.isDestroyed() and
            (not object.held_by_color or object.held_by_color == "") then returnHome(object,item) end
    end,16)
    local reverse = flip == oldFlip and (spin - oldSpin) % 360 > 180
    if flip == oldFlip and item.index then
        if spin ~= oldSpin and not s.busy and Tabletop.participating(color) then
            return "read", {rule = s.catalogue.rulesets[item.index], direction = reverse and -1 or 1}
        end
        return
    end
    return choose(s,item,color,reverse and -1 or 1)
end

function Welcome.drop(s, color, object)
    if object == scope then return Motion.home(object, {0, Flat.y, -bannerZ-2.5}, {0,0,0}) end
    local item = (locate(object))
    if not item then return end
    local p = object.getPosition()
    returnHome(object,item)
    if item.index and math.abs(p.x) < 15.1 and math.abs(p.z-bannerZ) < 3.38 then
        return choose(s,item,color,1)
    end
end

return Welcome
