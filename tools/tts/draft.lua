local Draft = {}
local objects, active = {}, nil
local brass, pale, jade = "#F5BC6F", "#F8E8CE", "#74DECB"
local tau = 2 * math.pi
local bookX, bookZ = 8.15, -16.12
local function variant(family)
    return family.rows[family.index]
end

-- Keep one physical crest per family. A variant change never gives a family extra chances.
function Draft.prepare(s, saved)
    s.families, s.pages, s.lookup = {}, {}, {}
    local families, choices = {}, {}
    for _, choice in ipairs(saved and saved.draft or {}) do choices[choice.id] = choice end
    for _, row in ipairs(s.rules.factions) do
        if row.published and row.token then
            local key = row.familyId or row.id
            if not families[key] then
                local family = {rows = {}, index = 1, linked = false}
                families[key] = family
                table.insert(s.families, family)
            end
            local family = families[key]
            if row.linked then family.linked = true end
            table.insert(family.rows, row)
        end
    end
    local function byName(a,b)
        if a.linked ~= b.linked then return a.linked end
        if a.name ~= b.name then return a.name < b.name end
        return a.slug < b.slug
    end
    for _, family in ipairs(s.families) do
        table.sort(family.rows, byName)
        family.enabled = not (saved and saved.draft) and family.linked
        for i, row in ipairs(family.rows) do
            local choice = choices[row.id]
            if choice then family.index, family.enabled = i, choice.enabled end
            s.lookup[row.slug] = {family = family, index = i}
        end
    end
    table.sort(s.families, function(a,b) return byName(a.rows[1], b.rows[1]) end)
    local page
    for _, family in ipairs(s.families) do
        if not page or #page == 12 or page[1].linked ~= family.linked then
            page = {}
            table.insert(s.pages, page)
        end
        family.page = #s.pages
        family.slot = #page + 1
        table.insert(page, family)
    end
    if not page then s.pages[1] = {} end
    s.page = math.max(1, math.min(saved and saved.page or 1, #s.pages))
end

function Draft.save(s)
    if not s.families then return end
    local choices = {}
    for i, family in ipairs(s.families) do
        choices[i] = {id = variant(family).id, enabled = family.enabled}
    end
    return choices
end

local function pool(s)
    local list = {}
    for _, family in ipairs(s.families) do
        if family.enabled then table.insert(list, variant(family)) end
    end
    return list
end

function Draft.deal(s)
    local list = pool(s)
    if #list < #seats then
        Draft.message("Add " .. (#seats - #list) .. " more or turn the sun to draw.")
        return false
    end
    s.picks, s.offers = {}, {}
    for i = 1, #seats do
        local row = table.remove(list, math.random(#list))
        local pick = {ready = false}
        for k, v in pairs(row) do pick[k] = v end
        s.picks[i] = pick
    end
    return true
end

local function short(name, limit)
    name = name:gsub("[%[%]<>]", ""):gsub("%s+", " ")
    if #name <= limit then return name end
    return name:sub(1, limit - 1):gsub("[\194-\244][\128-\191]*$", "") .. "…"
end

local function remove(key)
    local item = objects[key]
    objects[key] = nil
    if item and not item.object.isDestroyed() then item.object.destruct() end
end

local function put(key, data, x, y, z, angle)
    remove(key)
    local t = data.Transform
    t.posX, t.posY, t.posZ, t.rotY = x, y, z, angle or t.rotY or 0
    data.GMNotes = "dz:draft:" .. key
    data.Hands, data.Sticky, data.Snap, data.Grid = false, false, false, false
    data.DragSelectable = false
    local item = {key = key, p = {x, y, z}, yaw = t.rotY, object = spawnObjectData({data = data})}
    objects[key] = item
    if data.Locked then item.object.interactable = false end
    return item
end

local function disc(key, color, size, x, y, z, name)
    return put(key, {
        Name = "backgammon_piece_white", Nickname = name or "", Locked = not name,
        ColorDiffuse = Pieces.tint(color), Tooltip = name ~= nil,
        Transform = {rotX = 0, rotZ = 0, scaleX = size / 0.915, scaleY = name and 1.25 or 0.47, scaleZ = size / 0.919}
    }, x, y, z)
end

local function label(key, text, size, color, x, z, y, angle)
    put(key, {
        Name = "3DText", Locked = true, Tooltip = false,
        Text = {Text = text, fontSize = size, colorstate = Pieces.tint(color)},
        Transform = {rotX = 90, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
    }, x, y or 0.9, z, angle)
end

local function write(key, text)
    local item = objects[key]
    if item and not item.object.isDestroyed() then item.object.TextTool.setValue(text) end
end

function Draft.message(text)
    write("status", text)
end

local symbols = {
    start = "generic/angular-sunburst", prev = "generic/arrowhead-triangle", next = "generic/arrowhead-triangle",
    rule = "icon/tools", skin = "icon/landscape", supply = "icon/treachery", count = "icon/hand"
}

local function control(key, title, tint, x, z, y)
    local size = key == "start" and 2.6 or 1.85
    local item = disc(key, tint, size, x, y, z, title)
    local hint = "Turn left or right to browse. Flip to advance."
    if key == "start" then hint = "Flip to deal at random. Rotate to add one more faction." end
    if key == "count" then hint = "Type a seat count from 2 to 16, or turn the coin." end
    item.object.setDescription(hint)
    local angle = key == "prev" and -90 or key == "next" and 90 or 0
    Wait.frames(function()
        if item == objects[key] then
            Pieces.relief(item.object, "/vector/" .. symbols[key] .. ".svg", size * 0.72,
                0.144, Pieces.tint("#342710"), angle)
        end
    end, 2)
end

local function held(item)
    return not item.object.isDestroyed() and item.object.held_by_color and item.object.held_by_color ~= ""
end

local skinX, skinZ = -18.3, -3.48
function Draft.skin(s)
    if active ~= s then return end
    local old = objects.skin
    if old and held(old) then return end
    local preview = s.preview
    local model
    if preview and preview.source == s.board and (not s.skin or preview.ready[s.skin]) then
        model = preview.model
    end
    write("board", s.board and short(s.board.name, 21) or "No map")
    write("skinValue", s.board and (s.skin and short(s.skin.name, 19) or "Classic") or "")
    write("skinTitle", #s.skins > 0 and "Turn to try a skin" or "")
    if old and old.model == model and old.skin == s.skin then return end
    if model then
        put("skin", Terrain.sample(model, s.skin), skinX, 0.69, skinZ)
    else
        control("skin", "Flip to change map skin", "#7DA7F4", skinX, skinZ, 0.66)
    end
    objects.skin.model, objects.skin.skin = model, s.skin
end

function Draft.held()
    for _, item in pairs(objects) do if held(item) then return true end end
    return false
end

local function home(item)
    if objects[item.key] ~= item or held(item) or item.object.isDestroyed() then return end
    item.object.setRotationSmooth({0, item.yaw, 0}, false, true)
    item.object.setPositionSmooth(item.p, false, false)
end

local pitch, front = 2.04, 15.36
local function tray(rows, span)
    local rim = objects.poolRim.object
    if rows == 0 then rim.setVectorLines({}) return remove("tray") end
    local w, back = math.max(8.7, span * pitch / 2 + 0.25), front + rows * pitch + 1.62
    local current = objects.tray
    if current and current.rows == rows and current.span == span then return end
    local depth = back - front
    local function edge(x, z) return {x, 1.07, z} end
    rim.setVectorLines({{
        points = {edge(-w+0.45,front),edge(w-0.45,front),edge(w,front+0.45),edge(w,back-0.45),
            edge(w-0.45,back),edge(-w+0.45,back),edge(-w,back-0.45),edge(-w,front+0.45),edge(-w+0.45,front)},
        color = Pieces.tint("#A87944"), thickness = 0.052
    }})
    local nextTray = put("tray", {
        Name = "BlockSquare", Locked = true, Tooltip = false, ColorDiffuse = Pieces.tint("#0E1E26"),
        Transform = {rotX = 0, rotZ = 0, scaleX = 2*w+0.32, scaleY = 0.06, scaleZ = depth+0.32}
    }, 0, 0.531, (front+back)/2)
    nextTray.rows, nextTray.span = rows, span
    objects.poolTitle.object.setPosition({0, 0.59, back - 0.62})
end

-- Keep the same small crests when browsing. A large catalogue shows up to
-- four rows around the current page so the pool stays clear of the hands.
local function showPool(s, count)
    local capacity, before, index = 64, 0, 0
    for _, family in ipairs(s.families) do
        if family.page >= s.page then break end
        if family.enabled then before = before + 1 end
    end
    local first = math.max(0, math.min(count - capacity, before - 24))
    local n = math.min(count, capacity)
    local rows = math.ceil(n / 16)
    local span = n > 0 and math.ceil(n / rows) or 0
    tray(rows, span)
    local caption = n < count and (first+1) .. " to " .. (first+n) .. " of " .. count or "In the draw"
    write("poolTitle", n == 0 and "" or caption .. "     /     Drop a small crest on the ring to find it.")
    for _, family in ipairs(s.families) do
        if family.enabled then index = index + 1 end
        local row = variant(family)
        local key = "pool:" .. family.rows[1].id
        local item = objects[key]
        if not family.enabled or index <= first or index > first + n then
            remove(key)
        else
            local line = math.floor((index-first-1) / span)
            local columns = math.min(span, n - line * span)
            local x = ((index-first-1) % span - (columns-1)/2) * pitch
            local z = front + 0.25 + (line + 0.5) * pitch
            if not item or item.choice ~= row.id or item.object.isDestroyed() then
                local name = "In the draw   /   " .. row.name .. "   /   " .. (row.variantName or "Original")
                local tile = Pieces.tile(name, row.token, nil, 1.72, false, row.color)
                tile.HideWhenFaceDown = false
                tile.Description = "Drop on a book to read the sheet. Drop on the ring to find this faction. Flip to remove." ..
                    (#family.rows > 1 and " Turn to change variants." or "")
                item = put(key, tile, x, 0.67, z)
                item.family, item.small, item.choice = family, true, row.id
            elseif item.p[1] ~= x or item.p[3] ~= z then
                item.p = {x, 0.67, z}
                home(item)
            end
        end
    end
end

local function update(s)
    local count = #pool(s)
    showPool(s, count)
    local page = s.pages[s.page]
    write("page", (page[1] and page[1].linked and "Ruleset factions" or "Other factions") ..
        "    " .. s.page .. " / " .. #s.pages)
    write("title", short(s.rules.ruleset.name, 22))
    Draft.skin(s)
    local slots = {}
    for _, entry in ipairs(s.rules.slots) do slots[entry.slot] = true end
    local missing = not s.board and "Choose a board source" or
        (not slots.spice or not slots.treachery) and "Play without missing decks" or "None"
    write("supplyValue", s.supplement and short(s.supplement.ruleset.name, 20) or missing)
    write("countValue", tostring(#seats))
    write("status", count .. " in the pool    /    " .. #seats .. " seats")
    write("help", count >= #seats and "Flip the sun to deal at random." or "Turn the sun to draw another faction.")
end

local function display(family, i, count, highlight)
    -- Radial labels leave the neighbouring crests clear even on a full page.
    local a = (i - 1) * tau / count
    local u, v = math.sin(a), -math.cos(a)
    local row = variant(family)
    local edge = family.enabled and brass or "#365361"
    local title = short(row.name, 17) .. "\n" .. short(row.variantName or "Original", 18)
    local size = family.enabled and 3.19 or 2.53
    disc("rim" .. i, edge, 3.56, u * 10.98, 0.79, v * 10.98)
    local full = row.name .. " / " .. (row.variantName or "Original")
    local tile = Pieces.tile(full, row.token, nil, size, false, row.color)
    tile.CustomImage.CustomTile.Thickness = 0.2
    tile.Description = (family.enabled and "In the pool. Flip to remove." or "Flip or slide into the centre to add.") ..
        (#family.rows > 1 and "\nTurn for another variant. " .. family.index .. " / " .. #family.rows or "") ..
        "\nDrop on a book to read this variant's sheet." ..
        "\nhttps://dune.zone/factions/" .. row.slug
    tile.HideWhenFaceDown = false
    local crest = put("crest:" .. i, tile, u * 10.98, 1.02, v * 10.98, 180 - math.deg(a))
    crest.family = family
    if highlight then crest.object.highlightOn(Pieces.tint(brass), 3) end
    label("name" .. i, title, 26, family.enabled and pale or "#98C5C6", u * 13.36, v * 13.36, 0.94, -math.deg(a))
end

function Draft.show(s, highlight)
    for i = 1, 12 do
        remove("rim" .. i)
        remove("crest:" .. i)
        remove("name" .. i)
    end
    local page = s.pages[s.page]
    for i, family in ipairs(page) do display(family, i, #page, family == highlight) end
    update(s)
end

function Draft.clear()
    active, objects = nil, {}
    Sheets.clear()
    for _, object in ipairs(getObjects()) do
        if (object.getGMNotes() or ""):match("^dz:draft") then object.destruct() end
    end
end

local function books()
    label("compare", "Compare factions", 41, brass, 0, -16.55, 0.55)
    label("read", "Drop a crest on either book.", 31, pale, 0, -17.48, 0.55)
    for i = 1, 2 do
        local cover = Welcome.binding({rotX=0, rotZ=0, scaleX=0.54, scaleY=0.55, scaleZ=0.58})
        cover.Locked, cover.Tooltip = true, false
        local key = "book:" .. i
        local x = i == 1 and -bookX or bookX
        local item = put(key, cover, x, 0.7, bookZ)
        label("sheet:" .. i, "", 29, pale, x, bookZ - 2.92, 0.57)
        Wait.frames(function()
            if item == objects[key] then
                Pieces.relief(item.object, "/vector/icon/eye.svg", 1.94, 0.195, Pieces.tint(brass))
            end
        end, 2)
    end
end

function Draft.create(s)
    Draft.clear()
    active = s
    books()
    put("poolRim", {Name = "BlockSquare", Locked = true, Tooltip = false,
        Transform = {rotX = 0, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}}, 0, -0.5, 0)
    label("poolTitle", "", 40, brass, 0, 18.5, 0.59)
    disc("brass", "#C88F50", 29.7, 0, 0.56, 0)
    disc("felt", "#1D3A47", 29.28, 0, 0.67, 0)
    disc("well", "#112831", 17.45, 0, 0.78, 0)
    label("title", "", 64, brass, 0, 6.01)
    label("status", "", 41, pale, 0, 4.52)
    label("flip", "Flip a crest to add or remove it.", 33, pale, 0, 3.37)
    label("rotate", "Turn a crest to change variants.", 33, pale, 0, 2.44)
    control("start", "Deal factions", "#FFD170", 0, 0, 1)
    control("prev", "Previous factions", "#63C1B5", -4.85, 0, 1)
    control("next", "More factions", "#63C1B5", 4.85, 0, 1)
    label("page", "", 32, jade, 0, -2.13)
    label("help", "", 35, brass, 0, -3.4)
    label("legend", "Gold rims mark the pool.", 31, pale, 0, -4.53)
    label("web", "Paste a faction link in chat to add it.", 26, jade, 0, -5.58)
    for i, key in ipairs({"rule", "supply", "count"}) do
        local x = i == 1 and skinX or 18
        local z = i == 3 and -3.8 or 3.8
        local title = ({"Rulesets", "Missing pieces", "Seats"})[i]
        label(key .. "Title", title, 39, jade, x, z + 1.97, 0.55)
        label(key .. "Value", key == "rule" and "Back to books" or "", 34, pale, x, z - 1.65, 0.55)
        control(key, "Flip to change " .. title:lower(), "#DDA15D", x, z, 0.66)
    end
    label("guide", "Drop in the ring for help.", 26, jade, 16.51, -6.68, 0.55)
    label("board", "", 33, jade, skinX, skinZ + 4.39, 0.55)
    label("skinTitle", "", 28, pale, skinX, skinZ + 3.67, 0.59)
    label("skinValue", "", 33, brass, skinX, skinZ - 3.39, 0.55)
    Draft.show(s)
end

function Draft.add(s, slug)
    local choice = s.lookup[slug]
    if not choice then return false end
    local family = choice.family
    family.index, family.enabled, s.page = choice.index, true, family.page
    Draft.show(s, family)
    return true
end

function Draft.draw(s)
    local remaining = {}
    for _, family in ipairs(s.families) do
        if not family.enabled then table.insert(remaining, family) end
    end
    if #remaining == 0 then return Draft.message("Every faction is in the pool.") end
    local family = remaining[math.random(#remaining)]
    family.enabled, s.page = true, family.page
    Draft.show(s, family)
end

local function locate(object)
    local key = object.getGMNotes():match("^dz:draft:(.+)$")
    local item = key and objects[key]
    if item and item.object.getGUID() == object.getGUID() then return item end
end

function Draft.destroy(s, object)
    if active ~= s or not locate(object) then return end
    local old = objects
    Wait.frames(function()
        if active == s and objects == old then Draft.create(s) end
    end, 1)
end

local function change(s, item, enabled, step)
    local family = item.family
    family.enabled = enabled
    family.index = (family.index - 1 + step) % #family.rows + 1
    if family.page == s.page then display(family, family.slot, #s.pages[s.page], true) end
    update(s)
end

function Draft.drop(s, color, object)
    local item = locate(object)
    if not item then return end
    if item.key == "skin" then
        Draft.skin(s)
        return home(item)
    end
    local p = object.getPosition()
    if not s.busy and item.family and Player[color] and (Player[color].host or Player[color].seated) then
        if Draft.held() then home(item) return Draft.message("Set all crests down first.") end
        if math.abs(math.abs(p.x) - bookX) <= 2.04 and math.abs(p.z - bookZ) <= 2.46 then
            home(item)
            local side = p.x < 0 and 1 or 2
            local x = side == 1 and -bookX or bookX
            local row = variant(item.family)
            return Sheets.compare("draft:" .. side, row, color, {x + 0.08, 0.97, bookZ}, function(ready)
                local name = short(row.name, 16) .. "   /   " .. short(row.variantName or "Original", 14)
                write("sheet:" .. side, ready == nil and "Opening…" or ready and name or "")
            end)
        end
        local r2 = p.x * p.x + p.z * p.z
        if item.small then
            home(item)
            if r2 < 15^2 then
                s.page = item.family.page
                Draft.show(s, item.family)
            end
            return
        end
        if r2 < 9^2 or r2 > 14^2 then return change(s, item, r2 < 9^2, 0) end
    end
    home(item)
end

function Draft.rotate(s, object, spin, flip, color, oldSpin, oldFlip)
    local item = locate(object)
    if not item then return end
    Wait.frames(function() home(item) end, 16)
    if s.busy or not Player[color] or (spin == oldSpin and flip == oldFlip) then return end
    if Draft.held() then return Draft.message("Set all crests down first.") end
    local key = item.key
    local step = flip == oldFlip and (spin - oldSpin) % 360 > 180 and -1 or 1
    local family = item.family
    if family then
        if not Player[color].host and not Player[color].seated then return end
        if flip ~= oldFlip then return change(s, item, not family.enabled, 0) end
        if #family.rows == 1 then return Draft.message("This faction has one variant.") end
        return change(s, item, family.enabled, step)
    end
    if key ~= "prev" and key ~= "next" and not Player[color].host then return end
    if key == "start" and flip == oldFlip then return Draft.draw(s) end
    if symbols[key] then return key, step end
end

return Draft
