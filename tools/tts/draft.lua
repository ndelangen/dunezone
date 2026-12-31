local Draft = {}
local objects, active = {}, nil
local brass, pale = "#CEAF72", "#EAE0BD"
local spotX, spotZ = -DraftLayout.sideX, DraftLayout.sideZ
local function variant(family)
    return family.rows[family.index]
end

-- Search includes every variant. Browsing never changes a choice in the draw.
-- Limit Lua's locale-sensitive lower() to ASCII so it cannot change UTF-8 lead bytes.
local accents = {}
for letter, group in pairs({
    a="ÀÁÂÃÄÅàáâãäå", c="Çç", e="ÈÉÊËèéêë", i="ÌÍÎÏìíîï", n="Ññ",
    o="ÒÓÔÕÖØòóôõöø", u="ÙÚÛÜùúûü", y="ÝŸýÿ", ae="Ææ", oe="Œœ",
    [""]="̧̀́̂̃̈̊" -- Combining marks in pasted, decomposed names.
}) do
    for _, ch in Lettering.characters(group) do accents[ch] = letter end
end
local function words(value)
    local folded = {}
    for _, ch in Lettering.characters(value) do
        if ch:match("^[A-Z]$") then ch = ch:lower()
        elseif ch:match("^[%z\1-\127]$") and not ch:match("^[a-z0-9]$") then ch = " " end
        folded[#folded+1] = accents[ch] or ch
    end
    return table.concat(folded):gsub(" +", " "):match("^ *(.-) *$")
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
        -- Two published editions can share a label. The slug identifies one.
        if name.slug == term then rank = 3
        elseif name.label == term or name.edition == term then rank = 2
        elseif name.label:find(term, 1, true) or name.slug:find(term, 1, true) then rank = 1 end
        if rank > score or (rank > 0 and rank == score and i == family.index) then
            best, score = i, rank
        end
    end
    return best
end

local function paginate(s, query, number)
    s.search = Lettering.short(query:gsub("[%z\1-\31\127%[%]<>]", ""), 64)
    local term, visible, linked = words(s.search), {}, 0
    if term == "" then
        number = number or s.browsePage
        s.search, s.browsePage = "", nil
    end
    for _, family in ipairs(s.families) do
        family.page, family.slot = nil, nil
        local match = (s.allFactions or s.search ~= "" or family.linked) and searchMatch(family, term)
        family.target = match ~= family.index and match or nil
        if match then
            visible[#visible + 1] = family
            if family.linked then linked = linked + 1 end
        end
    end
    s.pages, s.matches = {}, #visible
    local offset = 0
    repeat
        -- Keep four rows of ten alternatives on the first page when a
        -- ruleset starts with fewer than twelve linked families.
        local capacity = DraftLayout.pageSize
        if offset == 0 and linked > 0 and term == "" then capacity = math.min(capacity, linked + 40) end
        local page = {}
        s.pages[#s.pages+1] = page
        for i = 1, math.min(capacity, #visible - offset) do
            local family = visible[offset + i]
            page[i], family.page, family.slot = family, #s.pages, i
        end
        offset = offset + #page
    until offset == #visible
    s.page = math.max(1, math.min(number or 1, #s.pages))
end

-- Keep one physical crest per family. A variant change never gives a family extra chances.
-- The catalogue groups variants by ID. The table also merges aliases,
-- which can bring a seemingly unrelated crest into a visible family.
function Draft.hasArtwork(data)
    if not data.factions or not data.files then return false end
    for _, family in ipairs(runtime.draftCatalogue(data.factions).families) do
        if family.linked then
            for _, row in ipairs(family.rows) do
                if not data.files[row.token] then return false end
            end
        end
    end
    return true
end

function Draft.landed()
    for _, item in pairs(objects) do
        if item.arriving and not item.object.isDestroyed() then return false end
    end
    return true
end

function Draft.prepare(s, saved)
    s.allFactions = saved ~= nil and saved.allFactions == true
    s.browsePage = saved and saved.browsePage
    local catalogue = runtime.draftCatalogue(s.rules.factions, saved)
    s.families, s.lookup = catalogue.families, catalogue.lookup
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
    if s.fetchingCrests then
        for _, family in ipairs(s.families) do
            if family.enabled and not family.linked then return Draft.message("Loading selected factions") end
        end
    end
    local list = pool(s)
    if #list < #seats then
        Draft.message("Add " .. (#seats - #list) .. " more or click Add random.")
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
    return Lettering.short(name, limit, true)
end

local function remove(key, delay)
    local item = objects[key]
    objects[key] = nil
    if not item or item.object.isDestroyed() then return end
    if item.choice then Rack.store(item, delay) else item.object.destruct() end
end

-- Single-face crests travel from the draw to the seat. A stateful crest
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
    if entering then data.Locked, t.posY = true, -3 end
    local choice = family and variant(family).id
    -- Only visible families need art. Reuse a crest when a search or page brings it back.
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
    if family or data.Locked then object.interactable = not data.Locked end
    return item
end

local function label(key, text, size, color, x, z, y, angle)
    if key == "inspect" then
        local heading = Lettering.caption(text, 7.8, 0.0056, x, z)
        if heading then return put(key, heading, x, heading.Transform.posY, z, angle) end
    end
    put(key, {
        Name = "3DText", Locked = true, Tooltip = false,
        Text = {Text = text, fontSize = size, colorstate = Pieces.tint(color)},
        Transform = {rotX = 90, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
    }, x, y or 0.9, z, angle)
end

local function line(key, text, style, x, z)
    label(key, text, style.size, style.ink, x, z, .55)
end

local function write(key, text)
    local item = objects[key]
    if item and not item.object.isDestroyed() then item.object.TextTool.setValue(text) end
end

function Draft.message(text)
    write("status", text)
end

local symbols = {
    prev = "generic/arrowhead-triangle", next = "generic/arrowhead-triangle",
    rule = "icon/tools", skin = "icon/landscape", supply = "icon/treachery", count = "icon/hand"
}

local function control(key, title, x, z)
    local data = Medal.mark("/vector/" .. symbols[key] .. ".svg", 1.75, "#D5C49C")
    data.Nickname = title
    data.Description = "Turn left or right to browse. Flip to advance."
    if key == "prev" or key == "next" then
        data.Description = "Q goes back. E goes forward. Press F to follow the arrow."
    end
    if key == "rule" then data.Description = "Flip to return to the rulesets." end
    if key == "supply" then data.Description = "Press Q or E to choose a ruleset to borrow from." end
    if key == "count" then data.Description = "Type a seat count from 2 to 16, or press Q or E." end
    return put(key, data, x, DraftLayout.controlY, z, key == "prev" and -90 or key == "next" and 90 or 0)
end

local function held(item)
    return not item.object.isDestroyed() and item.object.held_by_color and item.object.held_by_color ~= ""
end

local skinX, skinZ = -10.8, 13.48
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
        put("skin", Terrain.sample(model, skin), skinX, DraftLayout.controlY, skinZ)
    else
        control("skin", "Flip to change map skin", skinX, skinZ)
    end
    objects.skin.model, objects.skin.skin = model, skin
end

function Draft.skin(s)
    if active ~= s then return end
    local old = objects.skin
    if old and held(old) then return end
    local preview = s.preview
    local model
    if preview and preview.source == s.board and (not s.skin or preview.ready[s.skin]) then
        model = preview.model
    end
    write("skinValue", s.board and short(s.skin and s.skin.name or "Classic", 15) or "No map")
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

local function arrows(plan, single)
    for _, key in ipairs({"prev", "next"}) do
        local item = objects[key]
        if not plan.arrowX then
            if not item.parked then Motion.park(item.object) end
            item.parked = true
        else
            local x = key == "prev" and -plan.arrowX or plan.arrowX
            if item.parked or item.p[1] ~= x or item.p[3] ~= plan.arrowZ then
                item.p = {x, DraftLayout.controlY, plan.arrowZ}
                item.parked = false
                Motion.unpark(item.object, item.p, {0, item.yaw, 0})
                item.object.setLock(false)
                item.object.interactable = true
            end
            item.object.setName((key == "prev" and "Previous " or "Next ") .. (single and "variant" or "page"))
        end
    end
end

local function update(s, plan)
    local count = plan.count
    local searching = s.search ~= ""
    local single = s.matches == 1 and searching and s.pages[1][1]
    arrows(plan, single)
    local page = #s.pages > 1 and (s.page .. " / " .. #s.pages) or ""
    if s.matches == 0 then page = searching and "No matches" or "No linked factions" end
    write("page", page)
    write("toggle", s.allFactions and not searching and "Show linked only" or "Show all factions")
    local heading = objects.ruleHeading
    local hideHeading = not not single
    if heading and heading.parked ~= hideHeading then
        heading.parked = hideHeading
        if heading.parked then Motion.park(heading.object)
        else Motion.unpark(heading.object, heading.p, {0,0,0}) end
    end
    write("title", single and short(variant(single).name, 23) or heading and "" or short(s.rules.ruleset.name, 23))
    Draft.skin(s)
    local supply = objects.supply
    if supply then
        local source = s.supplement and s.supplement.ruleset.name
        write("supplyValue", source and "From " .. short(source, 15) or supply.object.getName())
    end
    write("empty", count == 0 and "Your picks appear here" or "")
    write("countValue", #seats .. " seats")
    local status = count .. " in the draw   ·   " .. #seats .. " seats"
    if count > plan.shown then status = status .. "   ·   " .. plan.shown .. " shown" end
    write("status", status)
    local gesture = "Press Q or E over a crest to switch variants."
    local info = ""
    if single then
        local row = variant(single)
        info = short(row.variantName or "Original", 24) .. "   ·   " .. single.index .. " / " .. #single.rows
        if single.enabled then info = "Already in the draw\n" .. info end
        if single.target then
            local target = single.rows[single.target]
            gesture = "Q or E   ·   Turn for " .. short(target.variantName or "Original", 16) .. "   ·   State " .. single.target
        end
    end
    write("gesture", gesture)
    write("detail", info)
    objects.detail.object.setPosition({0,0.55,single and single.enabled and DraftLayout.focusZ or -8.45})
end

-- Keep entrance motion local to this object. A fast page turn invalidates
-- every stale callback, and picking up a piece gives control to the player.
local function arrive(item, delay, spin)
    local o, p, yaw = item.object, item.p, item.yaw
    -- A single search result turns on a wider edge than a row of choices.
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

local function display(tile, highlight, delay, direction)
    local family, key = tile.family, tile.key
    local row = variant(family)
    local data = Medal.crest(row, tile.diameter, family.enabled)
    if tile.offPage then data.Nickname = "In the draw   /   " .. data.Nickname end
    data.Description = (family.enabled and "Click, flip or drag down to remove." or "Click, flip or drag to the top row to add.") ..
        (#family.rows > 1 and "\nPress Q or E to change variants. " .. family.index .. " / " .. #family.rows or "") ..
        "\nDrop on the eye to read the faction sheet." ..
        "\nhttps://dune.zone/factions/" .. row.slug
    local entering = delay and Time and Time.time
    local item = put(key, data, tile.x, 0.65, tile.z, 180, family, entering)
    item.small, item.diameter = tile.offPage, tile.diameter
    if entering then arrive(item, delay, direction or 1) end
    if highlight then item.object.highlightOn(Pieces.tint(brass), 1.6) end
    return item
end

-- Selection names belong to the row. Search hints follow the matching
-- crest, including one that was already in the draw.
local function captions(s, plan)
    local used = {}
    local function caption(key, text, x, z, size)
        used[key] = true
        if not objects[key] then label(key, text, size, pale, x, z, 0.55)
        else
            objects[key].object.setPosition({x,0.55,z})
            write(key, text)
        end
    end
    for _, tile in pairs(plan.byKey) do
        local family = tile.family
        local row = variant(family)
        local hint = s.search ~= "" and s.matches > 1 and s.matches <= 8 and not tile.offPage
        local y = tile.z - tile.diameter/2 - .56
        if hint and (tile.name or not family.enabled) then
            local edition = short(row.variantName or "Original", 16)
            if family.target then edition = "Turn for " .. short(family.rows[family.target].variantName or "Original", 12) end
            caption("caption:" .. family.slot, short(row.name,16) .. "\n" .. edition, tile.x, y - .12, 25)
        elseif tile.name then
            local limit = math.min(17,math.floor(tile.diameter * 4.65))
            caption("picked:" .. tile.name, short(row.name, limit), tile.x, y, plan.count > 10 and 25 or 32)
        end
    end
    for key in pairs(objects) do
        if not used[key] and (key:match("^caption:") or key:match("^picked:")) then remove(key) end
    end
end

local function grow(item, i)
    local o = item.object
    local radius = o.getScale().x
    local target = item.p
    o.setScale({radius*0.55, 1, radius*0.55})
    Motion.run((i-1)*0.005, 0.19, function(t)
        if objects[item.key] ~= item or item.p ~= target or o.isDestroyed() then return false end
        if held(item) then o.setScale({radius, 1, radius}) return false end
        local r = radius * (0.55 + 0.45*t)
        o.setScale({r, 1, r})
    end)
end

local function moved(item, tile)
    return item.p[1] ~= tile.x or item.p[3] ~= tile.z or item.diameter ~= tile.diameter
end

function Draft.show(s, highlight, direction, filtering, changed)
    local plan = DraftLayout.plan(s)
    -- Search, pasted links and random picks still work during the second
    -- request. Wait to build their physical crests so saves use pinned art.
    s.waitingForCrests = nil
    if s.fetchingCrests then
        for key, tile in pairs(plan.byKey) do
            if not tile.family.linked then
                plan.byKey[key] = nil
                s.waitingForCrests = true
            end
        end
    end
    Rack.finishExits()
    local visible, removed = {}, {}
    -- Return displaced crests to the rack before filling the new slots.
    for key, item in pairs(objects) do
        if item.family then
            local tile = plan.byKey[key]
            visible[item.family] = true
            if not tile or tile.family ~= item.family or item.object.isDestroyed() or
                item.choice ~= variant(item.family).id or item.family == changed or
                (item.arriving and (filtering or moved(item, tile))) or
                (filtering and Motion.busy(item.object)) then
                removed[#removed + 1] = item
            end
        end
    end
    for _, item in ipairs(removed) do
        local delay = nil
        local o = item.object
        if not item.arriving and not o.isDestroyed() and not Motion.busy(o) and
            not item.family.enabled and item.family.page ~= s.page and DraftLayout.clearOfResults(o, plan) then
            local index = tonumber(item.key:match("crest:(%d+)")) or 1
            delay = (direction == -1 and DraftLayout.pageSize-index or index-1) * 0.004
        end
        remove(item.key, delay)
    end
    for key, tile in pairs(plan.byKey) do
        local family = tile.family
        local i = family.slot or 1
        local item = objects[key]
        if not item then
            local delay = nil
            if direction and not visible[family] then
                local n = #s.pages[s.page]
                delay = (direction > 0 and i-1 or n-i) * math.min(0.033, 1.12 / math.max(n,1))
                if #removed > 0 then delay = delay + Rack.exitDuration end
            end
            item = display(tile, family == highlight, delay, direction)
            if filtering and plan.choices > 1 and not visible[family] then grow(item, i) end
        elseif moved(item, tile) then
            item.p, item.diameter = {tile.x, 0.65, tile.z}, tile.diameter
            local r = tile.diameter/2
            item.object.setScale({r,1,r})
            if filtering then Motion.unpark(item.object, item.p, {0,180,0}) else home(item) end
        elseif family == highlight then
            item.object.highlightOn(Pieces.tint(brass), 1.6)
            home(item)
        end
    end
    captions(s, plan)
    update(s, plan)
    if s.waitingForCrests then Draft.message("Loading more factions") end
end

function Draft.artworkLoaded(s)
    s.fetchingCrests = nil
    if active == s and s.waitingForCrests then Draft.show(s) end
end

local function reveal(s, family)
    local reset = s.search ~= "" or (not family.linked and not s.allFactions)
    if reset then
        if not family.linked then s.allFactions = true end
        paginate(s, "")
        objects.search.object.editInput({index=0, value=""})
    end
    local changed = reset or s.page ~= family.page
    s.page = family.page
    Draft.show(s, family, changed and 1 or nil, false, family)
end

function Draft.toggleScope(s)
    if active ~= s or s.busy or Draft.held() then return end
    local page = s.allFactions and s.browsePage or 1
    s.allFactions = s.search ~= "" or not s.allFactions
    paginate(s, "", page)
    objects.search.object.editInput({index=0,value=""})
    Draft.show(s, nil, nil, true)
end

function Draft.search(s, value, editing)
    if active ~= s or s.busy or Draft.held() then return end
    if value ~= s.search then
        -- Keep the catalogue page while players edit the query or page through results.
        if s.search == "" then s.browsePage = s.page end
        paginate(s, value)
        Draft.show(s, nil, nil, true)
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
    active, objects, samples = nil, {}, {}
    Rack.clear()
    Sheets.clear()
    for _, object in ipairs(getObjects()) do
        if (object.getGMNotes() or ""):match("^dz:draft") then object.destruct() end
    end
end

local function inspection()
    label("inspect", "Faction sheet", 37, brass, spotX, spotZ + 7.24, 0.55)
    local eye = Medal.mark("/vector/icon/eye.svg", 2.9, brass)
    eye.Locked, eye.Tooltip = true, false
    put("eye", eye, spotX, DraftLayout.controlY, spotZ)
    line("read", "Drop a crest here", Lettering.instruction, spotX, spotZ - 2.28)
    line("sheet", "", Lettering.status, spotX, spotZ - 6.72)
end

-- Only the original ruleset determines whether a source selector is needed.
-- Leave it available while borrowing so players can change their choice.
local function missing(s)
    local rules = s.rules
    local slots = {}
    for _, entry in ipairs(rules.slots) do
        slots[entry.slot] = not (s.failedDecks and s.failedDecks[entry.slot])
    end
    if not rules.board then
        if not slots.spice or not slots.treachery then return "Borrow map and decks" end
        return "Borrow a map"
    end
    if not slots.spice and not slots.treachery then return "Borrow decks" end
    if not slots.spice then return "Borrow Spice deck" end
    if not slots.treachery then return "Borrow Treachery deck" end
    if s.borrowDecks then return "Borrow decks" end
end

function Draft.prepareTable(s)
    Draft.clear()
    active = s
    inspection()
    local heading = Lettering.caption(s.rules.ruleset.name, 9.6, 0.013, 0, 15.15)
    if heading then put("ruleHeading", heading, 0, heading.Transform.posY, 15.15).parked = false end
    line("title", "", Lettering.heading, 0, 15.15)
    line("choose", "Click or flip a crest to add or remove it.", Lettering.instruction, 0, 13.68)
    line("gesture", "", Lettering.instruction, 0, 12.52)
    line("status", "", Lettering.status, 0, 10.96)
    line("empty", "", Lettering.status, 0, DraftLayout.drawZ)
end

local function action(key, title, caption, x, z, width)
    local tile = put(key, Flat.shape(x, z, width, key=="start"), x, Flat.y, z)
    Flat.enable(tile.object)
    local data = Flat.caption(caption, x, z)
    put(title, data, x, data.Transform.posY, data.Transform.posZ)
end

function Draft.controls(s)
    local x = 12.35
    action("start", "startTitle", "Start", x, 13.64, 5.2)
    action("random", "randomTitle", "Add random", x, 12.02, 5.2)
    control("prev", "Previous factions", -16.25, DraftLayout.searchZ)
    control("next", "More factions", 16.25, DraftLayout.searchZ)
    line("page", "", Lettering.status, 0, DraftLayout.searchZ - 1.08)
    line("detail", "", Lettering.status, 0, DraftLayout.focusZ)
    local sx, sz = DraftLayout.searchX, DraftLayout.searchZ
    local input = put("search", Lettering.support(sx, sz), sx, -.65, sz)
    DraftLayout.field(input.object, s.search)
    action("scope", "toggle", "Show all factions", DraftLayout.switchX, sz, 7.55)
    control("rule", "Change ruleset", -DraftLayout.sideX, skinZ)
    line("ruleValue", "Rulesets", Lettering.status, -DraftLayout.sideX, 11.49)
    control("count", "Seats", -16.35, skinZ)
    line("countValue", "", Lettering.status, -16.35, 11.49)
    line("skinValue", "", Lettering.status, skinX, 11.49)
    local request = missing(s)
    if request then
        control("supply", request, DraftLayout.sideX, skinZ)
        line("supplyValue", "", Lettering.status, DraftLayout.sideX, 11.49)
    end
end

function Draft.create(s)
    Draft.prepareTable(s)
    Draft.controls(s)
    Draft.show(s, nil, 1)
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
    local remaining, linked = {}, {}
    for _, family in ipairs(s.families) do
        if not family.enabled then
            remaining[#remaining+1] = family
            if family.linked then linked[#linked+1] = family end
        end
    end
    if #remaining == 0 then return Draft.message("Every faction is in the pool.") end
    if not s.allFactions and #linked > 0 then remaining = linked end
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

function Draft.isControl(object, key)
    local item = locate(object)
    return item and item.key == key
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
    Draft.show(s, family, nil, false, family)
    local row = variant(family)
    if step ~= 0 and (s.matches ~= 1 or s.search == "" or item.small) then
        local current = family.index .. " of " .. #family.rows
        write("gesture", short(row.name,18) .. "   ·   " .. short(row.variantName or "Original",16) .. "   ·   " .. current)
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

-- A quick lift and release is a click. Leave the whole crest available for
-- dragging to the sheet or across rows, including on keyboards without F.
function Draft.pick(color, object)
    local item = locate(object)
    if not item or not item.family or item.arriving or Motion.busy(object) then return end
    -- A group pickup sends one event per crest, then separate drops.
    -- Even the last one released is part of the drag.
    local group = false
    for _, other in pairs(objects) do
        if other ~= item and other.family and held(other) and other.object.held_by_color == color then
            other.press = nil
            group = true
        end
    end
    if group then item.press = nil return end
    local p = object.getPosition()
    item.press = {color=color, x=p.x, z=p.z, at=Time.time}
end

function Draft.drop(s, color, object)
    local item = locate(object)
    if not item then return end
    local press = item.press
    item.press = nil
    if item.arriving or item.parked or object.getLock() or Motion.busy(object) then return end
    if item.key == "skin" then
        Draft.skin(s)
        return home(item)
    end
    local p = object.getPosition()
    if not s.busy and item.family and Tabletop.participating(color) then
        if Draft.held() then home(item) return Draft.message("Set all crests down first.") end
        if math.abs(p.x - spotX) <= 4.4 and math.abs(p.z - spotZ) <= 6.1 then
            home(item)
            local row = variant(item.family)
            Sheets.inspect(row, color, {at={spotX, 1.21, spotZ}, yaw=180, scale=DraftLayout.sheetScale}, function(ready)
                local name = short(row.name, 16) .. "   /   " .. short(row.variantName or "Original", 14)
                write("sheet", ready and name or "")
            end)
            return
        end
        if press and press.color == color and Time.time - press.at <= .42
            and (p.x-press.x)^2 + (p.z-press.z)^2 < .56^2 then
            return change(s, item, not item.family.enabled, 0)
        end
        local start = objects.start.p
        if (p.x-start[1])^2 + (p.z-start[3])^2 < 2^2 then
            if item.small then return reveal(s, item.family) end
            if not item.family.enabled then return change(s,item,true,0) end
        elseif p.z < DraftLayout.searchZ and item.family.enabled then
            return change(s, item, false, 0)
        elseif math.abs(p.z-DraftLayout.drawZ) < 3.2 and math.abs(p.x) <= 17 and not item.family.enabled then
            return change(s, item, true, 0)
        end
    end
    home(item)
end

function Draft.rotate(s, object, spin, flip, color, oldSpin, oldFlip)
    local item = locate(object)
    if not item or item.arriving or item.parked or object.getLock() or Motion.busy(object) then return end
    Wait.frames(function()
        if objects[item.key] == item and not object.isDestroyed() and not Motion.busy(object) then home(item) end
    end, 16)
    item.press = nil
    if s.busy or not Tabletop.participating(color) or
        (spin == oldSpin and flip == oldFlip) then return end
    if Draft.held() then return Draft.message("Set all crests down first.") end
    local key = item.key
    local step = flip == oldFlip and (spin - oldSpin) % 360 > 180 and -1 or 1
    if key == "supply" and flip ~= oldFlip and s.failedExtra then return key, 0 end
    if flip ~= oldFlip and key == "prev" then step = -1 end
    if (key == "prev" or key == "next") and #s.pages == 1 then
        local single = s.matches == 1 and s.pages[1][1]
        if single and #single.rows > 1 and objects["crest:1"] then
            if flip ~= oldFlip then return change(s, objects["crest:1"], single.enabled, step) end
            return turnVariant(s, objects["crest:1"], step)
        end
        return
    end
    local family = item.family
    if family then
        if flip ~= oldFlip then return change(s, item, not family.enabled, 0) end
        if #family.rows == 1 then return Draft.message("This faction has one variant.") end
        return turnVariant(s, item, step)
    end
    if key == "start" and flip ~= oldFlip then return "start" end
    if symbols[key] then return key, step end
end

return Draft
