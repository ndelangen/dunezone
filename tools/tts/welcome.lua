local Welcome = {}
local welcomeRoot = "https://dune.zone"
local models = welcomeRoot .. "/obj/books/"
local brass, parchment = "#DCAC6A", "#FFE6AB"
local entries, status, active = {}, nil, nil
local bannerZ, capacity = 10.36, 8
local browse = "Turn a book to read it. Flip to choose. The host can also paste a ruleset link."

local function transform(x, y, z, width, height, depth)
    return {posX=x, posY=y, posZ=z, rotX=0, rotY=0, rotZ=0, scaleX=width, scaleY=height, scaleZ=depth}
end

local function put(data, item)
    local tag = item and (item.index and "book:" .. item.index or "coin:" .. item.step) or "desk"
    data.GMNotes = "dz:welcome:" .. tag
    data.Hands, data.Sticky, data.Grid, data.Snap = false, false, false, false
    data.Locked, data.DragSelectable, data.Tooltip = not item, false, item ~= nil
    local object = spawnObjectData({data=data})
    if item then
        item.object = object
        entries[data.GMNotes] = item
    else
        object.interactable = false
    end
    return object
end

local function model(mesh, texture, pose)
    return {
        Name = "Custom_Model", Transform = pose, Hands = false, Sticky = false,
        CustomMesh = {MeshURL = mesh .. mediaVersion, DiffuseURL = texture:sub(1, #models) == models and texture .. mediaVersion or texture,
            MaterialIndex = 3, TypeIndex = 0, CastShadows = false,
            CustomShader = {SpecularIntensity = 0.06, SpecularSharpness = 3, FresnelStrength = 0}},
    }
end

local function text(title, size, x, y, z)
    local t = transform(x,y,z,1,1,1)
    t.rotX = 90
    return {
        Name = "3DText", Transform = t, Locked = true, Tooltip = false, Hands = false,
        Text = {Text = title, fontSize = size, colorstate = Pieces.tint(parchment)}
    }
end

local function cloth()
    local function slab(w, d, y, h, color)
        put({Name="BlockSquare", Transform=transform(0,y,0.52,w,h,d), ColorDiffuse=Pieces.tint(color)})
    end
    -- The inlaid reading desk covers the map engraving until the host chooses a book.
    slab(32.4,29.9,0.56,0.12,"#261811")
    slab(32.26,29.76,0.635,0.05,brass)
    slab(32,29.5,0.696,0.09,"#17212D")
    slab(31.48,28.98,0.75,0.022,"#B77C42")
    slab(31.36,28.86,0.769,0.022,"#14191F")
    put(model(models .. "print.obj",models .. "banner.png",transform(0,0.844,bannerZ,15.10,0.12,4.04)))
    status = put(text("", 44, 0, 0.84, -12.33))
end

function Welcome.message(message)
    if status and not status.isDestroyed() then status.TextTool.setValue(message) end
end

function Welcome.reading(title)
    if not active or active.busy then return end
    Welcome.message(title or browse)
end

local function cover(rule, index)
    local digest = (rule.cover or ""):match("^/user%-images/([0-9a-f]+)%.jpg$")
    if digest and #digest == 64 then return api .. "covers/" .. digest .. ".png" end
    local image = index % 2 == 0 and "sandworm-riding" or "desert-citadel"
    return welcomeRoot .. "/image/rulebook-cover/" .. image .. ".png"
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

-- 3DText disappears when welded to a movable object in TTS. Use the same Copperplate
-- meshes as the board, with light ink, so the lettering travels with the book.
local function emboss(children, title)
    local font = welcomeRoot .. "/obj/copperplate/"
    local rows, widths, longest = {}, {}, 1
    for line in title:upper():gmatch("[^\n]+") do
        local width = -5
        for char in line:gmatch(".") do
            if not letters[char] then return false end
            width = width + letters[char] + 5
        end
        longest = math.max(longest, width)
        rows[#rows+1], widths[#widths+1] = line, width
    end
    local scale = math.min(5.64 / longest, #rows == 1 and 0.0085 or 0.0058)
    for i, row in ipairs(rows) do
        local x = 0.16 - widths[i] * scale / 2
        local z = -3.04 + ((#rows+1)/2 - i) * 0.515
        for char in row:gmatch(".") do
            if char ~= " " then
                local mesh = font .. char:byte() .. ".obj"
                local glyph = model(mesh, models .. "foil.png", transform(x,0.36,z,scale,0.001,scale))
                glyph.CustomMesh.ColliderURL = font .. "collider.obj" .. mediaVersion
                glyph.Tooltip = false
                children[#children+1] = glyph
            end
            x = x + (letters[char] + 5) * scale
        end
    end
    return true
end

function Welcome.binding(pose)
    return model(models .. "book.obj", models .. "binding.png", pose)
end

function Welcome.volume(rule, index, pose, caption)
    local data = Welcome.binding(pose)
    data.Nickname = rule.name
    data.CustomMesh.CastShadows = true
    local picture = model(models .. "print.obj",cover(rule,index),transform(0.16,0.374,0.56,2.944,0.02,2.944))
    picture.Tooltip = false
    data.ChildObjects = {picture}
    if caption then emboss(data.ChildObjects, caption) end
    return data
end

local function book(rule, index, x, z)
    local data = Welcome.volume(rule, index, transform(x,1.22,z,1,1,1))
    data.Description = "Turn to read the rules. Flip to choose this ruleset.\nhttps://dune.zone/rulesets/" .. rule.slug
    local title, size = label(rule.name)
    local item = {index=index, x=x, z=z, y=1.22}
    if not emboss(data.ChildObjects, title) then
        item.label = put(text(title,size,x+0.16,1.53,z-3.04))
    end
    put(data, item)
end

local function coin(title, x, z, step)
    local object = put({
        Name = "backgammon_piece_white", Nickname = title, ColorDiffuse = Pieces.tint(brass),
        Transform = transform(x,0.96,z,2.2,1.45,2.2)
    }, {step=step, title=title, x=x, z=z, y=0.96})
    local symbol = step == 0 and "/vector/icon/turn.svg" or "/vector/generic/arrowhead-triangle.svg"
    Pieces.relief(object,symbol,1.27,0.165,Pieces.tint("#261811"),step * 90)
end

function Welcome.clear()
    entries, status, active = {}, nil, nil
    for _, object in ipairs(getObjects()) do
        if (object.getGMNotes() or ""):match("^dz:welcome:") then object.destruct() end
    end
end

function Welcome.create(s)
    Welcome.clear()
    active = s
    cloth()
    local rules = s.catalogue and s.catalogue.rulesets or {}
    if #rules == 0 then
        coin("Flip to reload the catalogue",0,-1.7,0)
        return Welcome.message(s.busy and "Reading the catalogue" or "Flip the coin to reload the catalogue.")
    end
    local pages = math.ceil(#rules/capacity)
    s.page = math.max(1,math.min(pages,s.page or 1))
    local first = 1 + (s.page-1)*capacity
    local count = math.min(capacity,#rules-first+1)
    for i = 0,count-1 do
        local row, column = math.floor(i / 4), i % 4
        local width = math.min(4,count-row*4)
        local x = (column - (width-1)/2) * 7.78
        local z = count > 4 and 1.64 - row*8.55 or -2.63
        book(rules[first+i], first+i, x, z)
    end
    if pages > 1 then
        coin("Previous rulebooks",-13.6,-12.34,-1)
        coin("More rulebooks",13.6,-12.34,1)
        Welcome.message("DUNE.ZONE     /     " .. s.page .. " of " .. pages .. "     /     Flip an arrow to browse")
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

local function shelve(object, item)
    object.setRotationSmooth({0,0,0},false,true)
    object.setPositionSmooth({item.x,item.y,item.z},false,true)
end

local function choose(s, item, color, direction)
    if s.busy or not color or not Player[color] or not Player[color].host then return end
    if Welcome.held(item) then return Welcome.message("Set down the books first.") end
    if item.index then return item.index end
    if item.step == 0 then return "retry" end
    local pages = math.ceil(#s.catalogue.rulesets/capacity)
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
    local item, key = locate(object)
    if not item then return end
    local previous = entries
    entries[key] = nil
    Wait.frames(function()
        if active ~= s or entries ~= previous then return end
        if item.index then
            if item.label and not item.label.isDestroyed() then item.label.destruct() end
            book(s.catalogue.rulesets[item.index], item.index, item.x, item.z)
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
            (not object.held_by_color or object.held_by_color == "") then shelve(object,item) end
    end,16)
    local reverse = flip == oldFlip and (spin - oldSpin) % 360 > 180
    if flip == oldFlip and item.index then
        if spin ~= oldSpin and not s.busy and Player[color] and (Player[color].host or Player[color].seated) then
            return "read", {rule = s.catalogue.rulesets[item.index], direction = reverse and -1 or 1}
        end
        return
    end
    return choose(s,item,color,reverse and -1 or 1)
end

function Welcome.drop(s, color, object)
    local item = (locate(object))
    if not item then return end
    local p = object.getPosition()
    shelve(object,item)
    if item.index and math.abs(p.x) < 15.1 and math.abs(p.z-bannerZ) < 4.04 then
        return choose(s,item,color,1)
    end
end

return Welcome
