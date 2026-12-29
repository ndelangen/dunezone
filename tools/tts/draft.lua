local Draft = {lamp = {x = 16.9, z = 9.7}}
local objects, active = {}, nil
local setupOpen = false
local setupItems = {
    rule = true, ruleTitle = true, ruleValue = true,
    count = true, countTitle = true, countValue = true,
    supply = true, supplyTitle = true, supplyValue = true,
    skin = true, board = true, skinTitle = true, skinValue = true,
}
local brass, pale, jade = "#CEAF72", "#EAE0BD", "#A9BBBD"
local tau = 2 * math.pi
local spotX, spotZ = 8.15, -15.68
local innerSize, outerSize = 3.34, 3.06
local function variant(family)
    return family.rows[family.index]
end

-- Search includes every variant. Browsing never changes a choice in the draw.
local inner, outer, wings = 12, 20, 20
local pageSize = inner + outer + wings
local wingRadius, wingSize = 15.53, 2.64
-- Limit Lua's locale-sensitive lower() to ASCII so it cannot change UTF-8 lead bytes.
local codepoint = "[\194-\244][\128-\191]*"
local accents = {}
for letter, group in pairs({
    a="ÀÁÂÃÄÅàáâãäå", c="Çç", e="ÈÉÊËèéêë", i="ÌÍÎÏìíîï", n="Ññ",
    o="ÒÓÔÕÖØòóôõöø", u="ÙÚÛÜùúûü", y="ÝŸýÿ", ae="Ææ", oe="Œœ"
}) do
    for ch in group:gmatch(codepoint) do accents[ch] = letter end
end
local function words(value)
    local folded = value:gsub("[A-Z]", string.lower):gsub(codepoint, accents)
    return folded:gsub("[^a-z0-9\128-\255]+", " "):match("^ *(.-) *$")
end

local function searchIndex(family)
    local names = {}
    for i, row in ipairs(family.rows) do
        local edition = row.variantName or "Original"
        names[i] = {label = words(row.name .. " " .. edition), edition = words(edition), slug = words(row.slug)}
    end
    return names
end

local function searchMatch(family, term)
    if term == "" then return family.index end
    local best, score = nil, 0
    for i, name in ipairs(family.search) do
        local rank = 0
        if name.label == term or name.edition == term or name.slug == term then rank = 2
        elseif name.label:find(term, 1, true) or name.slug:find(term, 1, true) then rank = 1 end
        if rank > score or (rank > 0 and rank == score and i == family.index) then
            best, score = i, rank
        end
    end
    return best
end

local function paginate(s, query, number)
    s.search = query:gsub("[%z\1-\31\127%[%]<>]", ""):sub(1,64):gsub("[\194-\244][\128-\191]*$", function(t)
        local b = t:byte()
        if #t == (b < 224 and 2 or b < 240 and 3 or 4) then return t end
        return ""
    end)
    local term, visible, linked = words(s.search), {}, 0
    for _, family in ipairs(s.families) do
        family.page, family.slot = nil, nil
        local match = searchMatch(family, term)
        family.target = match ~= family.index and match or nil
        if match then
            visible[#visible + 1] = family
            if family.linked then linked = linked + 1 end
        end
    end
    -- Reserve the centre for the ruleset. Two side arcs leave the top
    -- clear for picks outside this page and the bottom clear for sheets.
    s.pages, s.matches = {}, #visible
    local offset = 0
    repeat
        local count = math.min(inner, #visible - offset)
        if offset == 0 and linked > 0 and term == "" then count = math.min(inner, linked) end
        local page = {inside = count}
        s.pages[#s.pages+1] = page
        for i = 1, math.min(count + outer + wings, #visible - offset) do
            local family = visible[offset + i]
            page[i], family.page, family.slot = family, #s.pages, i
        end
        offset = offset + #page
    until offset == #visible
    s.page = math.max(1, math.min(number or 1, #s.pages))
end

-- Keep one physical crest per family. A variant change never gives a family extra chances.
function Draft.prepare(s, saved)
    s.families, s.lookup = Families.catalogue(s.rules.factions, saved)
    for _, family in ipairs(s.families) do family.search = searchIndex(family) end
    paginate(s, saved and saved.search or "", saved and saved.page)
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
    local draw = {claim = Draft.claim, origins = {}}
    for _, item in pairs(objects) do
        if item.choice and not item.object.isDestroyed() then
            draw.origins[item.choice] = {p = item.p, radius = item.object.getScale().x}
        end
    end
    for i = 1, #seats do
        local row = table.remove(list, math.random(#list))
        local pick = {ready = false}
        for k, v in pairs(row) do pick[k] = v end
        s.picks[i] = pick
        local origin = draw.origins[pick.id]
        if origin then origin.dealt = true end
    end
    return draw
end

local function short(name, limit)
    name = name:gsub("[%[%]<>]", ""):gsub("[\9-\13 ]+", " ")
    local count = 0
    for pos in name:gmatch("()[^\128-\191]") do
        count = count + 1
        if count == limit and name:find("[^\128-\191]", pos+1) then return name:sub(1, pos-1) .. "…" end
    end
    return name
end

local function remove(key)
    local item = objects[key]
    objects[key] = nil
    if not item or item.object.isDestroyed() then return end
    if item.choice then Rack.store(item) else item.object.destruct() end
end

-- Single-face crests travel from the ring to the seat. A stateful crest
-- stays in the draft. The deal uses only its selected print with no States.
function Draft.claim(id, data)
    if not active then return end
    for _, family in ipairs(active.families) do
        if variant(family).id == id then
            if #family.rows > 1 then return end
            for key, item in pairs(objects) do
                if item.family == family then
                    remove(key)
                    break
                end
            end
            return Rack.take(family, data)
        end
    end
end

local function put(key, data, x, y, z, angle, family, entering)
    remove(key)
    local t = data.Transform
    t.posX, t.posY, t.posZ, t.rotY = x, y, z, angle or t.rotY or 0
    data.GMNotes = "dz:draft:" .. key
    data.Hands, data.Sticky, data.Snap, data.Grid = false, false, false, false
    data.DragSelectable = false
    local parked = setupItems[key] and not setupOpen
    local loose = not data.Locked
    if parked then data.Locked, t.posX, t.posY, t.posZ = true, table.unpack(Motion.below) end
    if entering then data.Locked, t.posY = true, -3 end
    local choice = family and variant(family).id
    local object = family and (Rack.take(family, data) or Rack.spawn(family, data)) or spawnObjectData({data=data})
    local item = {key=key, p={x,y,z}, yaw=t.rotY, object=object, choice=choice, family=family}
    objects[key] = item
    if family then
        item.guid = object.getGUID()
        if not item.guid or item.guid == "" then
            Wait.frames(function()
                if not object.isDestroyed() then item.guid = object.getGUID() end
            end, 2)
        end
    end
    if setupItems[key] then
        item.parked, item.loose, item.pitch = parked, loose, t.rotX
        if parked then Motion.park(object) end
    end
    if data.Locked then item.object.interactable = false end
    return item
end

local function label(key, text, size, color, x, z, y, angle)
    if key == "compare" or key == "countTitle" or key == "ruleTitle" or key == "supplyTitle" then
        local heading = Lettering.caption(text, 7.8, key == "compare" and 0.0056 or 0.0068, x, z)
        if heading then return put(key, heading, x, heading.Transform.posY, z, angle) end
    end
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
    start = "generic/sun", prev = "generic/arrowhead-triangle", next = "generic/arrowhead-triangle",
    settings = "generic/gear", rule = "icon/tools", skin = "icon/landscape", supply = "icon/treachery", count = "icon/hand"
}

local function control(key, title, x, z)
    local sun = key == "start"
    local data = Medal.control("/vector/" .. symbols[key] .. ".svg", sun and 2.45 or 1.75,
        sun and "#B99B61" or "#20232B", sun and "#211E18" or "#D5C49C")
    data.Nickname = title
    data.Description = "Turn left or right to browse. Flip to advance."
    if sun then data.Description = "Flip to deal at random. Turn to add a random faction." end
    if key == "settings" then data.Description = "Turn or flip for seats, skins, rulesets and missing pieces." end
    if key == "count" then data.Description = "Type a seat count from 2 to 16, or turn the coin." end
    return put(key, data, x, 0.63, z, key == "prev" and -90 or key == "next" and 90 or 0)
end

local function held(item)
    return not item.object.isDestroyed() and item.object.held_by_color and item.object.held_by_color ~= ""
end

local skinX, skinZ = -21.2, -3.24
local samples = {}

-- Each miniature can have dozens of territory meshes. Keep the last few
-- finishes and the loading coin so turning back needs no new downloads.
local function swapSample(old, model, skin)
    if old and not old.object.isDestroyed() then
        objects.skin = nil
        old.object.setGMNotes("dz:draft:storedMap")
        Motion.park(old.object)
        samples[#samples + 1] = old
    end
    for i, sample in ipairs(samples) do
        if sample.model == model and (not model or sample.skin == skin) and not sample.object.isDestroyed() then
            local o = sample.object
            objects.skin = table.remove(samples, i)
            o.setGMNotes("dz:draft:skin")
            Motion.unpark(o, sample.p, {0, sample.yaw, 0})
            o.setLock(false)
            o.interactable = true
            return
        end
    end
    if #samples > 4 then
        local retired = table.remove(samples, 1).object
        if not retired.isDestroyed() then retired.destruct() end
    end
    if model then
        put("skin", Terrain.sample(model, skin), skinX, 0.69, skinZ)
    else
        control("skin", "Flip to change map skin", skinX, skinZ)
    end
    objects.skin.model, objects.skin.skin = model, skin
end

function Draft.skin(s)
    if active ~= s or not setupOpen then return end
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
    if old and not old.object.isDestroyed() and old.model == model and (not model or old.skin == s.skin) then return end
    swapSample(old, model, s.skin)
end

function Draft.held()
    for _, item in pairs(objects) do if not item.parked and held(item) then return true end end
    return false
end

local function home(item)
    if objects[item.key] ~= item or item.parked or held(item) or item.object.isDestroyed() then return end
    Motion.home(item.object, item.p, {0, item.yaw, 0})
end

function Draft.setupOpen()
    return setupOpen
end

function Draft.toggleSetup(s)
    if active ~= s or s.busy or Draft.held() then return end
    setupOpen = not setupOpen
    for key in pairs(setupItems) do
        local item = objects[key]
        if item and not item.object.isDestroyed() then
            local o, p = item.object, item.p
            item.parked = not setupOpen
            if item.parked then
                Motion.park(o)
            elseif item.loose then
                Motion.unpark(o, {p[1], p[2] + 0.76, p[3]}, {0, item.yaw, 18})
                Motion.stage(o, p)
                home(item)
            else
                Motion.unpark(o, p, {item.pitch, item.yaw, 0})
            end
        end
    end
    write("settingsTitle", setupOpen and "Close setup" or "Setup")
    if setupOpen then Draft.skin(s) end
end

local pitch, front = 2.04, 13.95
local function tray(rows)
    objects.poolTitle.object.setPosition({0, 0.55, front + rows * pitch + 0.93})
end

-- Only show small crests for picks outside this page. A family never has
-- two objects that can be picked, even while filtering or turning pages.
local function showPool(s)
    local capacity, before, count, index = 64, 0, 0, 0
    local function onShelf(family)
        return family.enabled and family.page ~= s.page
    end
    for _, family in ipairs(s.families) do
        if onShelf(family) then
            count = count + 1
            if family.page and family.page < s.page then before = before + 1 end
        end
    end
    local first = math.max(0, math.min(count - capacity, before - 24))
    local n = math.min(count, capacity)
    local rows = math.ceil(n / 16)
    local span = n > 0 and math.ceil(n / rows) or 0
    tray(rows)
    local caption = n < count and (first+1) .. " to " .. (first+n) .. " of " .. count or "Also in the draw"
    write("poolTitle", n == 0 and "" or caption)
    for _, family in ipairs(s.families) do
        if onShelf(family) then index = index + 1 end
        local row = variant(family)
        local key = "pool:" .. family.rows[1].id
        local item = objects[key]
        if not onShelf(family) or index <= first or index > first + n then
            remove(key)
        else
            local line = math.floor((index-first-1) / span)
            local columns = math.min(span, n - line * span)
            local x = ((index-first-1) % span - (columns-1)/2) * pitch
            local z = front + 0.25 + (line + 0.5) * pitch
            if not item or item.choice ~= row.id or item.object.isDestroyed() then
                local name = "In the draw   /   " .. row.name .. "   /   " .. (row.variantName or "Original")
                local tile = Medal.crest(row, 1.72, false)
                tile.Nickname = name
                tile.HideWhenFaceDown = false
                tile.Description = "Drop on an eye to read the sheet. Drop on the ring to find this faction. Flip to remove." ..
                    (#family.rows > 1 and " Turn to change variants." or "")
                item = put(key, tile, x, 0.67, z, nil, family)
                item.small = true
            elseif item.p[1] ~= x or item.p[3] ~= z then
                item.p = {x, 0.67, z}
                home(item)
            end
        end
    end
end

local focusZ = 9.26
local function arrows(pages, single)
    local variants = single and #single.rows > 1
    local hide = pages == 1 and not variants
    for _, key in ipairs({"prev", "next"}) do
        local item = objects[key]
        local z = variants and focusZ or 0
        if item.parked ~= hide or item.p[3] ~= z then
            local side = key == "prev" and -1 or 1
            item.p = {side * (variants and 5 or 3.76), 0.63, z}
            item.parked = hide
            if hide then
                Motion.park(item.object)
            else
                Motion.unpark(item.object, item.p, {0, item.yaw, 0})
                item.object.setLock(false)
                item.object.interactable = true
            end
        end
        if not hide then
            item.object.setName((key == "prev" and "Previous " or "Next ") .. (variants and "variant" or "page"))
        end
    end
end

local function update(s)
    local count = #pool(s)
    showPool(s)
    local label = #s.pages > 1 and ("   ·   " .. s.page .. " / " .. #s.pages) or ""
    local found = s.matches == 1 and "1 faction" or s.matches .. " factions"
    write("page", (s.matches > 0 and found or "No matches") .. label)
    local single = s.matches == 1 and s.search ~= "" and s.pages[1][1]
    arrows(#s.pages, single)
    local heading = objects.ruleHeading
    local hideHeading = not not single
    if heading and heading.parked ~= hideHeading then
        heading.parked = hideHeading
        if heading.parked then Motion.park(heading.object)
        else Motion.unpark(heading.object, heading.p, {0, 0, 0}) end
    end
    write("title", single and short(variant(single).name, 23) or heading and "" or short(s.rules.ruleset.name, 23))
    Draft.skin(s)
    local slots = {}
    for _, entry in ipairs(s.rules.slots) do slots[entry.slot] = true end
    local missing = not s.board and "Choose a board source" or
        (not slots.spice or not slots.treachery) and "Play without missing decks" or "None"
    write("supplyValue", s.supplement and short(s.supplement.ruleset.name, 20) or missing)
    write("countValue", tostring(#seats))
    write("status", count .. " in the draw   ·   " .. #seats .. " seats")
    local action = count == #seats and "Flip the sun to shuffle and deal" or
        count > #seats and "Flip the sun to deal " .. #seats .. " at random" or "Turn the sun to add a faction"
    write("help", action)
    local gesture = "Flip in or out   ·   Turn for variants"
    if single then
        write("page", count .. " in the draw   ·   " .. #seats .. " seats")
        write("status", short(variant(single).variantName or "Original", 19) .. "   ·   " .. single.index .. " / " .. #single.rows)
        write("help", single.enabled and "In the draw   ·   Flip to remove" or "Flip to add to the draw")
        gesture = #single.rows > 1 and "Turn the crest to change variants" or "Clear the search to see all factions"
        if single.target then
            local target = single.rows[single.target]
            gesture = "Turn for " .. short(target.variantName or "Original", 16) .. "   ·   State " .. single.target
        end
    elseif s.search ~= "" then
        for i, family in ipairs(s.pages[s.page]) do
            local row = variant(family)
            local caption = short(row.variantName or "Original", 16)
            if family.target then
                gesture = "Turn a crest for its matching variant"
                caption = "Turn for " .. short(family.rows[family.target].variantName or "Original", 12)
            end
            write("caption:" .. i, short(row.name, 16) .. "\n" .. caption)
        end
    end
    write("gesture", gesture)
end

-- Keep entrance motion local to this object. A fast page turn invalidates
-- every stale callback, and picking up a piece gives control to the player.
local function arrive(item, delay, spin)
    local o, p, yaw = item.object, item.p, item.yaw
    -- A single search result turns on a wider edge than a ring token.
    local height = math.max(2.65, o.getScale().x * math.rad(76))
    item.arriving = true
    Motion.run(delay, 0.33, function(t)
        if objects[item.key] ~= item or o.isDestroyed() then return false end
        local r = 0.962 + 0.038*t
        local a = spin*(1-t)*0.085
        local x, z = p[1]*r, p[3]*r
        o.setPosition({x*math.cos(a)+z*math.sin(a), p[2]+(1-t)*height, z*math.cos(a)-x*math.sin(a)})
        o.setRotation({0, yaw + spin*54*(1-t), (1-t)*76})
    end, function()
        Wait.frames(function()
            if objects[item.key] ~= item or o.isDestroyed() then return end
            item.arriving = nil
            o.setLock(false)
            o.interactable = true
        end, 2)
    end)
end

local function slot(page, i)
    if #page == 1 then return 0, focusZ, 6.24 end
    local inside = i <= page.inside
    local n = inside and page.inside or math.min(outer, #page - page.inside)
    local index = inside and i-1 or i-page.inside-1
    if index >= n then
        local extra = #page - page.inside - outer
        local left = math.ceil(extra / 2)
        local side = index - outer < left and -1 or 1
        local row = index - outer - (side == 1 and left or 0)
        local length = side == -1 and left or extra - left
        local a = (row - (length - 1) / 2) * 0.20
        return side * wingRadius * math.cos(a), -side * wingRadius * math.sin(a), wingSize
    end
    local angle = index * tau / n + (n == 2 and math.pi/2 or inside and 0 or math.pi/n)
    local radius = inside and 7.72 or 11.84
    return math.sin(angle)*radius, math.cos(angle)*radius, inside and innerSize or outerSize
end

local function display(family, page, highlight, delay, direction)
    local i, total = family.slot, #page
    local x, z, diameter = slot(page, i)
    local row = variant(family)
    local tile = Medal.crest(row, diameter, family.enabled)
    tile.Description = (family.enabled and "In the draw. Flip to remove." or "Flip or slide into the centre to add.") ..
        (#family.rows > 1 and "\nTurn or choose a state for another variant. " .. family.index .. " / " .. #family.rows or "") ..
        "\nDrop on an eye to read this variant's sheet." ..
        "\nhttps://dune.zone/factions/" .. row.slug
    local key = "crest:" .. i
    local crest = objects[key]
    if crest and crest.choice == row.id and not crest.object.isDestroyed() and not delay and not crest.arriving then
        Rack.dress(crest.object, tile)
        home(crest)
    else
        local entering = delay and Time and Time.time
        crest = put(key, tile, x, 0.65, z, 180, family, entering)
        if entering then arrive(crest, delay, direction or 1) end
    end
    local caption = "caption:" .. i
    if active and active.search ~= "" and total > 1 and total <= 8 then
        if objects[caption] then
            objects[caption].object.setPosition({x, 0.54, z-2.32})
        else
            label(caption, "", 25, pale, x, z - 2.32, 0.54)
        end
    else
        remove(caption)
    end
    if highlight then crest.object.highlightOn(Pieces.tint(brass), 1.6) end
end

function Draft.show(s, highlight, direction, instant)
    local page = s.pages[s.page]
    -- Release outgoing slots before filling any of them. A filter may move
    -- a crest to an earlier slot, or bring a selected one back from the shelf.
    for i = 1, pageSize do
        local item, family = objects["crest:" .. i], page[i]
        if item and (item.family ~= family or instant) then remove("crest:" .. i) end
        if family then remove("pool:" .. family.rows[1].id) else remove("caption:" .. i) end
    end
    for i, family in ipairs(page) do
        if direction or family == highlight or not objects["crest:" .. i] then
            local delay = direction and (direction > 0 and i-1 or #page-i) * math.min(0.033, 1.12 / #page)
            display(family, page, family == highlight, delay, direction)
        end
    end
    update(s)
end

local function reveal(s, family)
    local reset = s.search ~= ""
    if reset then
        paginate(s, "")
        objects.search.object.editInput({index=0, value=""})
    end
    local changed = reset or s.page ~= family.page
    s.page = family.page
    Draft.show(s, family, changed and 1 or nil)
end

function Draft.search(s, value, editing)
    if active ~= s or s.busy or Draft.held() then return end
    local old = s.pages[s.page]
    if value ~= s.search then
        local wasSearching = s.search ~= ""
        paginate(s, value)
        local page = s.pages[s.page]
        local captionsChanged = #page > 1 and #page <= 8 and wasSearching ~= (s.search ~= "")
        local changed = captionsChanged or #page ~= #old or page.inside ~= old.inside
        for i, family in ipairs(page) do
            if family ~= old[i] then changed = true break end
        end
        if changed then Draft.show(s, nil, nil, true) else update(s) end
    end
    if not editing then objects.search.object.editInput({index=0, value=s.search}) end
end

-- The other crests recede in reading order. Give them to the trade
-- table so an interrupted deal cleans them up along with its seals.
local function retire(draw)
    for _, item in pairs(objects) do
        local origin = draw.origins[item.choice]
        if origin and not origin.dealt and not item.object.isDestroyed() then
            local o, p, radius = item.object, origin.p, origin.radius
            Motion.cancel(o)
            o.setGMNotes("dz:swap:retiring")
            o.interactable = false
            o.setLock(true)
            local delay = item.small and 0 or (item.family.slot - 1) * 0.004
            Motion.run(delay, 0.28, function(t)
                if o.isDestroyed() then return false end
                local k = 1 - 0.92*t
                o.setScale({k*radius, k, k*radius})
                o.setPosition({p[1], p[2] - 0.24*t, p[3]})
            end, function() o.destruct() end)
        end
    end
end

function Draft.clear(draw)
    if draw then retire(draw) end
    active, objects, samples, setupOpen = nil, {}, {}, false
    Rack.clear()
    Sheets.clear()
    for _, object in ipairs(getObjects()) do
        if (object.getGMNotes() or ""):match("^dz:draft") then object.destruct() end
    end
end

local function comparisonSpots()
    label("compare", "Compare", 37, brass, 0, -15.4, 0.55)
    label("read", "Drop a crest on either eye", 27, pale, 0, -16.26, 0.55)
    for i = 1, 2 do
        local eye = Medal.control("/vector/icon/eye.svg", 2.62, "#20232B", brass)
        eye.Locked, eye.Tooltip = true, false
        local x = i == 1 and -spotX or spotX
        put("book:" .. i, eye, x, 0.64, spotZ)
        label("sheet:" .. i, "", 29, pale, x, spotZ - 2.45, 0.57)
    end
end

function Draft.create(s)
    Draft.clear()
    active = s
    comparisonSpots()
    label("poolTitle", "", 33, brass, 0, 17.5, 0.55)
    local heading = Lettering.caption(s.rules.ruleset.name, 7.8, 0.0088, 0, 4.12)
    if heading then put("ruleHeading", heading, 0, heading.Transform.posY, 4.12).parked = false end
    label("title", "", 52, pale, 0, 4.12, 0.55)
    label("status", "", 38, jade, 0, 3.06, 0.55)
    label("help", "", 32, brass, 0, 2.16, 0.55)
    control("start", "Deal factions", 0, 0)
    control("prev", "Previous factions", -3.76, 0)
    control("next", "More factions", 3.76, 0)
    label("page", "", 34, jade, 0, -1.96, 0.55)
    local input = put("search", {Name="BlockSquare", Locked=true, Tooltip=false, ColorDiffuse={r=0,g=0,b=0,a=0},
        Transform={rotX=0,rotZ=0,scaleX=1,scaleY=1,scaleZ=1}}, 0,-0.65,-3.19)
    input.object.createInput({
        input_function="searchFactions", function_owner=Global, label="Find a faction", value=s.search,
        position={0,1.22,0}, rotation={0,180,0}, scale={2.15,2.15,2.15}, alignment=3,
        width=1510, height=180, font_size=142, validation=1, tab=0,
        color={0.115,0.13,0.155,1}, font_color={0.88,0.82,0.68,1},
        tooltip="Enter a faction or variant. Clear the field to see all factions."
    })
    label("gesture", "", 28, pale, 0, -4.32, 0.55)
    control("settings", "Setup", -Draft.lamp.x, Draft.lamp.z)
    label("settingsTitle", "Setup", 30, jade, -Draft.lamp.x, Draft.lamp.z + 1.4, 0.55)
    for i, key in ipairs({"rule", "supply", "count"}) do
        local x = i == 1 and skinX or 21.2
        local z = i == 3 and -3.8 or 3.8
        local title = ({"Rulesets", "Missing pieces", "Seats"})[i]
        label(key .. "Title", title, 39, jade, x, z + 1.97, 0.55)
        label(key .. "Value", key == "rule" and "Change ruleset" or "", 34, pale, x, z - 1.65, 0.55)
        control(key, "Flip to change " .. title:lower(), x, z)
    end
    label("guide", "Rules", 30, jade, Draft.lamp.x, Draft.lamp.z + 1.4, 0.55)
    label("board", "", 33, jade, skinX, skinZ + 4.39, 0.55)
    label("skinTitle", "", 28, pale, skinX, skinZ + 3.67, 0.59)
    label("skinValue", "", 33, brass, skinX, skinZ - 3.39, 0.55)
    Draft.show(s, nil, 1)
    -- Bring the printed tokens for the other pages into the table once.
    -- A keystroke only moves existing pieces and reads the local index.
    for _, family in ipairs(s.families) do
        if family.page ~= s.page and not objects["pool:" .. family.rows[1].id] then
            local row = variant(family)
            local data = Medal.crest(row, outerSize, false)
            data.Locked, data.Hands, data.Sticky, data.Snap, data.Grid = true, false, false, false, false
            data.DragSelectable = false
            data.Transform.posX, data.Transform.posY, data.Transform.posZ = table.unpack(Motion.below)
            Rack.store({choice=row.id, family=family, object=Rack.spawn(family, data)})
        end
    end
end

function Draft.add(s, slug)
    local choice = s.lookup[slug]
    if not choice then return false end
    local family = choice.family
    family.index, family.enabled = choice.index, true
    reveal(s, family)
    return true
end

function Draft.draw(s)
    local remaining = {}
    for _, family in ipairs(s.families) do
        if not family.enabled then table.insert(remaining, family) end
    end
    if #remaining == 0 then return Draft.message("Every faction is in the pool.") end
    local family = remaining[math.random(#remaining)]
    family.enabled = true
    reveal(s, family)
end

local function locate(object)
    if not object or object.isDestroyed() then return end
    local key = object.getGMNotes():match("^dz:draft:(.+)$")
    local item = key and objects[key]
    if item and item.object.getGUID() == object.getGUID() then return item end
end

function Draft.isSearch(object)
    local item = locate(object)
    return item and item.key == "search"
end

function Draft.destroy(s, object)
    local item = locate(object)
    if active ~= s or not item then return end
    -- A state change destroys the old object before delivering its replacement.
    item.guid = object.getGUID()
    Wait.frames(function()
        if active == s and objects[item.key] == item and item.object == object then Draft.create(s) end
    end, 2)
end

local function change(s, item, enabled, step)
    local family = item.family
    family.enabled = enabled
    if step ~= 0 then family.target = nil end
    family.index = (family.index - 1 + step) % #family.rows + 1
    if family.page == s.page then display(family, s.pages[s.page], true, step ~= 0 and 0 or nil, step < 0 and -1 or 1) end
    update(s)
    local row = variant(family)
    if step ~= 0 and (s.matches ~= 1 or s.search == "" or item.small) then
        local current = family.index .. " of " .. #family.rows
        write("help", short(row.variantName or "Original",16) .. "   ·   " .. current)
    end
end

-- Only the first turn follows a search hint. Turning back still visits the
-- adjacent state, and a native state selection always takes precedence.
local function turnVariant(s, item, step)
    local family = item.family
    if family.target then step = family.target - family.index end
    change(s, item, family.enabled, step)
end

function Draft.stateChanged(s, object, previous)
    if active ~= s or not previous or previous == "" then return end
    for _, item in pairs(objects) do
        if item.family and item.guid == previous then
            local family = item.family
            local index = object.getStateId()
            if not family.rows[index] then return end
            item.object, item.guid = object, object.getGUID()
            -- Restore this slot’s size, selection rim and position. Its previous
            -- state might have last been used as a small off-page token.
            change(s, item, family.enabled, index - family.index)
            return
        end
    end
end

-- The tray sits between the arcs. A wider circular hit area would make
-- dropping a small crest back on its own spot change pages.
function Draft.overRing(p)
    if p.x^2 + p.z^2 <= 15^2 then return true end
    local page = active and active.pages[active.page]
    if not page then return false end
    for i = page.inside + outer + 1, #page do
        local x, z, diameter = slot(page, i)
        if (p.x-x)^2 + (p.z-z)^2 <= (diameter/2 + 0.4)^2 then return true end
    end
    return false
end

function Draft.drop(s, color, object)
    local item = locate(object)
    if not item or item.arriving or item.parked or object.getLock() or Motion.busy(object) then return end
    if item.key == "skin" then
        Draft.skin(s)
        return home(item)
    end
    local p = object.getPosition()
    if not s.busy and item.family and Tabletop.participating(color) then
        if Draft.held() then home(item) return Draft.message("Set all crests down first.") end
        if math.abs(math.abs(p.x) - spotX) <= 2.04 and math.abs(p.z - spotZ) <= 2.46 then
            home(item)
            local side = p.x < 0 and 1 or 2
            local x = side == 1 and -spotX or spotX
            local row = variant(item.family)
            return Sheets.compare("draft:" .. side, row, color, {x + 0.08, 0.97, spotZ}, function(ready)
                local name = short(row.name, 16) .. "   /   " .. short(row.variantName or "Original", 14)
                write("sheet:" .. side, ready == nil and "Opening…" or ready and name or "")
            end)
        end
        local r2 = p.x * p.x + p.z * p.z
        if item.small then
            if Draft.overRing(p) then return reveal(s, item.family) end
            return home(item)
        end
        if r2 < 5.85^2 or not Draft.overRing(p) then return change(s, item, r2 < 5.85^2, 0) end
    end
    home(item)
end

function Draft.rotate(s, object, spin, flip, color, oldSpin, oldFlip)
    local item = locate(object)
    if not item or item.arriving or item.parked or object.getLock() or Motion.busy(object) then return end
    Wait.frames(function()
        if objects[item.key] == item and not object.isDestroyed() and not Motion.busy(object) then home(item) end
    end, 16)
    if s.busy or not Tabletop.participating(color) or
        (spin == oldSpin and flip == oldFlip) then return end
    if Draft.held() then return Draft.message("Set all crests down first.") end
    local key = item.key
    local step = flip == oldFlip and (spin - oldSpin) % 360 > 180 and -1 or 1
    if (key == "prev" or key == "next") and #s.pages == 1 then
        local single = s.matches == 1 and s.pages[1][1]
        if single and #single.rows > 1 then
            return turnVariant(s, objects["crest:1"], key == "prev" and -step or step)
        end
        return
    end
    local family = item.family
    if family then
        if flip ~= oldFlip then return change(s, item, not family.enabled, 0) end
        if #family.rows == 1 then return Draft.message("This faction has one variant.") end
        return turnVariant(s, item, step)
    end
    if key == "start" and flip == oldFlip then return Draft.draw(s) end
    if symbols[key] then return key, step end
end

return Draft
