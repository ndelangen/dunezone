local Plan = {}
local play, rows = {}, {}

-- Register the same art regardless of the choice. Neither the order of the
-- deck nor the contents of a private case determine the image requests.
function Plan.prepare(pieces)
    local prints, seen = {cards = {}, leaders = {}}, {}
    local function collect(piece)
        local tag = piece.GMNotes or ""
        local seat = tonumber(tag:match("^dz:leader:(%d+)$"))
        if seat and piece.CustomImage then
            local owner = seats[seat]
            local list = prints.leaders[owner] or {}
            list[#list+1] = piece.CustomImage.ImageURL
            prints.leaders[owner] = list
        elseif piece.Name == "Custom_Model_Bag" and tag == "dz:case" then
            for _, member in ipairs(piece.ContainedObjects or {}) do collect(member) end
        elseif piece.CustomDeck and tag ~= "dz:traitors" and not tag:match("^dz:alliance:")
            and not tag:match("^dz:supply:storm") and not tag:match("^dz:supply:spice") then
            for _, sheet in pairs(piece.CustomDeck) do
                local url = sheet.FaceURL
                if url and not seen[url] then
                    seen[url] = true
                    prints.cards[#prints.cards+1] = url
                end
            end
        end
    end
    for _, piece in ipairs(pieces) do collect(piece) end
    table.sort(prints.cards)
    return prints
end

local function catalogue(owner, prints)
    local names, assets, faces = {}, {}, {}
    local prefix = api .. "images/"
    local function register(url)
        if not url or url:sub(1, #prefix) ~= prefix then return end
        if names[url] then return names[url] end
        local name = "plan" .. (#assets + 1)
        local art = url
        local path = url:match("^[^?]+")
        if path and (path:match("/card%.png$") or path:find("/faction%-troops/") or path:find("/leaders/")) then
            art = url .. (url:find("?",1,true) and "&" or "?") .. "shape=plan"
        end
        assets[#assets+1] = {name = name, url = art}
        names[url] = name
        return name
    end
    for _, url in ipairs(prints.leaders[owner] or {}) do register(url) end
    for _, url in ipairs(prints.cards or {}) do register(url) end
    for _, piece in ipairs(getObjects()) do
        local color, index = Forces.identify(piece)
        if owner == color and index and index > 0 then
            local face = piece.getData().CustomImage
            if face then faces[index] = register(face.ImageURL) end
        end
    end
    return names, assets, faces
end

-- The wheel uses 100 canvas units per inch. The crest well on its front
-- is 1.60 inches across. Fan the cards behind the rim, clear of the dial.
local function preview(row, contents)
    local leaders, cards, xml = {}, {}, {}
    for _, piece in ipairs(contents) do
        local seat = tonumber((piece.GMNotes or ""):match("^dz:leader:(%d+)$"))
        if seat and seats[seat] == row.owner and piece.CustomImage then
            leaders[#leaders+1] = row.names[piece.CustomImage.ImageURL]
        elseif piece.Name == "CardCustom" and piece.CardID and piece.CustomDeck then
            local key = math.floor(piece.CardID / 100)
            local sheet = piece.CustomDeck[tostring(key)] or piece.CustomDeck[key]
            if sheet then cards[#cards+1] = row.names[sheet.FaceURL] end
        end
    end
    local function image(name, x, y, depth, width, height, angle)
        xml[#xml+1] = string.format(
            '<Image visibility="%s" image="%s" position="%.1f %d %d" rotation="0 0 %.1f" width="%d" height="%d" raycastTarget="false"/>',
            row.owner, name, x, y, depth, angle, width, height)
    end
    for i, card in ipairs(cards) do
        local offset = (i - (#cards + 1) / 2) / math.max(1, (#cards - 1) / 3)
        image(card, offset * 98, 295, -7, 120, 168, -offset * 14)
    end
    local step = math.min(40, 100 / math.max(#leaders, 1))
    for i = #leaders, 1, -1 do
        image(leaders[i], 88 + (i - 1 - (#leaders - 1) / 3) * step, -64, -13, 160, 160, 0)
    end
    return table.concat(xml)
end

local function ownerOf(object)
    local tag = object.getGMNotes() or ""
    return tag:match("^dz:wheel:(%a+):%w+$") or tag:match("^dz:plan:(%a+):%w+$")
end

local function rowFor(owner)
    if not rows[owner] then rows[owner] = {owner = owner, ink = ""} end
    return rows[owner]
end

local function prepare(row)
    if not row.names then row.names, row.assets, row.faces = catalogue(row.owner, play.previews) end
end

-- Only public reveals attach physical troop faces. Before then, publish the
-- same set of textures for every plan and show the selected faces to the owner.
function Plan.troop(owner, index, x, y)
    if not play.previews then return "" end
    local row = rowFor(owner)
    prepare(row)
    local face = row.faces[index]
    if not face then return "" end
    return string.format(
        '<Image visibility="%s" image="%s" position="%d %d -17" width="46" height="46" raycastTarget="false"/>',
        owner, face, x, y)
end

local function render(row)
    if row.paused and not row.public then return row.wheel.UI.setXml("") end
    local xml = row.ink .. (row.art or "")
    if row.assets then
        row.wheel.UI.setXml(xml, row.assets)
        row.assets = nil
    else
        row.wheel.UI.setXml(xml)
    end
end

local function stop(row)
    row.actor, row.pending = nil, nil
    if row.art and not row.wheel.isDestroyed() then row.wheel.UI.setXml(row.paused and "" or row.ink) end
    row.art = nil
end

-- A moved or resized shield can still cover the case but leave the return
-- spot exposed. Check the footprint against the live hidden zone.
function Plan.covers(zone, spot, inset)
    local p, size = zone.getPosition(), zone.getScale()
    local angle = math.rad(zone.getRotation().y)
    local dx, dz = spot.x - p.x, spot.z - p.z
    return math.abs(dx * math.cos(angle) - dz * math.sin(angle)) + inset < size.x/2
        and math.abs(dx * math.sin(angle) + dz * math.cos(angle)) + inset < size.z/2
end

function Plan.zoneOf(object)
    if not object or object.isDestroyed() or (object.held_by_color and object.held_by_color ~= "") then return end
    local shield
    for _, zone in ipairs(object.getZones()) do
        if zone.getGMNotes() == "dz:private" then
            if shield or zone.isDestroyed() then return end
            shield = zone
        end
    end
    return shield
end

local function ready(row, dial)
    if not row.actor or row.actor ~= Seating.occupant(row.owner) then return false end
    if dial and (dial.revealed or dial.seal or dial.opening) then return false end
    local zone, shield = Plan.zoneOf(row.wheel), Plan.zoneOf(row.case)
    if not zone or not shield or zone.getGUID() ~= shield.getGUID() or not row.case.getLock() then return false end
    local data = zone.getData()
    return data.Name == "FogOfWarTrigger" and data.FogColor == row.owner and not data.FogReverseHiding
end

local function refresh(row)
    local dial = play.wheels and play.wheels[row.owner]
    if not play.previews or not ready(row, dial) then return stop(row) end
    local contents = row.case.getData().ContainedObjects or {}
    local art = ""
    if #contents > 0 then
        prepare(row)
        art = preview(row, contents)
    end
    row.art = art
    render(row)
end

function Plan.start(game)
    play, rows = game, {}
    -- A saved seat may have a different player after loading. A passive
    -- repaint during a countdown reset must keep that seat's plan hidden.
    for owner, dial in pairs(game.wheels or {}) do
        if not dial.revealed then rowFor(owner).paused = true end
    end
    for _, object in ipairs(getObjects()) do
        local tag = object.getGMNotes() or ""
        if tag:match("^dz:wheel:") or tag:match("^dz:dial:") then object.UI.setXml("") end
    end
end

function Plan.paint(wheel, owner, dial, ink)
    local row = rowFor(owner)
    row.wheel, row.ink = wheel, ink
    row.public = not not (dial and (dial.revealed or dial.seal or dial.opening))
    if row.author and not row.public and row.author ~= Seating.occupant(owner) then
        row.paused = true
        Forces.show(owner, nil)
    end
    if row.actor then
        if ready(row, dial) then return render(row) end
        row.actor, row.pending, row.art = nil, nil, nil
    end
    render(row)
end

function Plan.hide(object)
    if object.getGMNotes() == "dz:private" then return Plan.hideAll() end
    local row = rows[ownerOf(object)]
    if row then stop(row) end
end

function Plan.hideAll()
    for _, row in pairs(rows) do stop(row) end
end

-- A color can be reassigned before another player touches the dial. Revoke
-- that color's labels as well as the card fan until the new owner acts.
function Plan.seatChange(color)
    for owner, row in pairs(rows) do
        local occupant = Seating.occupant(owner)
        if color == owner or row.author ~= occupant or (row.actor and row.actor ~= occupant) then
            local dial = play.wheels and play.wheels[owner]
            if dial and not dial.revealed then
                row.paused = true
                if not row.public and row.wheel and not row.wheel.isDestroyed() then row.wheel.UI.setXml("") end
                Forces.show(owner, nil)
            end
            stop(row)
        end
    end
end

-- Only an owner's input can resume a plan. Zone and container events
-- refresh an existing preview once the case settles.
function Plan.change(object, color)
    local owner = ownerOf(object)
    if not owner or play.queue then return end
    local row = rowFor(owner)
    if color then
        if color ~= owner or row.public then return stop(row) end
        row.actor = Seating.occupant(owner)
        if not row.actor then return stop(row) end
        row.author = row.actor
        if object.getGMNotes():match("^dz:plan:") then row.case = object else row.wheel = object end
        if row.paused then
            row.paused = nil
            if row.wheel and not row.wheel.isDestroyed() then render(row) end
            Forces.show(owner, play.wheels and play.wheels[owner], play.dials and play.dials[owner])
        end
    end
    if not play.previews or not row.actor or row.pending then return end
    local event = {}
    row.pending = event
    Wait.frames(function()
        if rows[owner] ~= row or row.pending ~= event then return end
        row.pending = nil
        if not row.case or row.case.isDestroyed() or not row.wheel or row.wheel.isDestroyed() then
            for _, piece in ipairs(getObjects()) do
                if ownerOf(piece) == owner then
                    if piece.getGMNotes():match("^dz:wheel:") then row.wheel = piece else row.case = piece end
                end
            end
        end
        refresh(row)
    end, 1)
end

return Plan
