local Rulebooks = {}
local readers, pending, shelf = {}, {}, nil
local guideUrl = "https://dune.zone/obj/books/table-guide.pdf" .. mediaVersion

local function url(entry)
    if type(entry) ~= "table" or type(entry.name) ~= "string" or type(entry.id) ~= "string"
        or #entry.id ~= 32 or not entry.id:match("^[a-z0-9]+$") or type(entry.edition) ~= "number"
        or entry.edition < 1 or entry.edition % 1 ~= 0 or entry.edition > 9007199254740991 then return end
    return "https://dune.zone/published/rulebooks/" .. entry.id .. "/editions/" .. string.format("%.0f", entry.edition)
        .. "/rulebook.pdf"
end

-- One read per ruleset, including simultaneous requests from different seats.
-- A started table keeps the editions its players consulted, even across a save.
local function editions(rule, key, get, done)
    if rule.books and #rule.books > 0 then return done(rule.books) end
    local slug = rule.slug
    if type(slug) ~= "string" or not slug:match("^[a-z0-9%-]+$") then return done(nil) end
    local request = pending[slug]
    if request then
        request[key] = done
        return
    end
    request = {[key] = done}
    pending[slug] = request
    get("rulebooks/" .. slug, function(result)
        if pending[slug] ~= request then return end
        pending[slug] = nil
        local books
        if result and type(result.books) == "table" then
            books = {}
            for _, row in ipairs(result.books) do
                if url(row) then books[#books+1] = row end
            end
            -- The publisher may still be printing the first edition. Only
            -- the Worker's short cache should retain an empty catalogue.
            if #books > 0 then rule.books = books end
        end
        for _, fn in pairs(request) do fn(books) end
    end)
end

local function close(reader)
    reader.request, reader.guide = nil, nil
    if reader.binding and not reader.binding.isDestroyed() then reader.binding.destruct() end
    reader.binding = nil
    local page = reader.page
    reader.page = nil
    if not page or page.isDestroyed() then return end
    local data = page.getData().CustomPDF
    if data and data.PDFUrl ~= guideUrl then reader.marks[data.PDFUrl] = data.PDFPage end
    page.destruct()
end

local function pose(seat, welcome)
    if not seat then
        if welcome then return {at = {10, 0.96, 10.36}, yaw = 180, scale = 1.65} end
        return {at = {13.29, 0.74, -13.07}, yaw = 180, scale = 0.93}
    end
    local scale = Tabletop.scale(#seats)
    local p = Tabletop.station(#seats, seat, -5.96, 4.26)
    return {at = {p.x, 0.51 + 1.99 * scale, p.z}, yaw = 180 - (seat-1)*360/#seats, pitch = 76,
        scale = 0.925 * scale}
end

local function protect(reader)
    local page = reader.page
    if reader.seat then Tabletop.onlyFor(page, seats[reader.seat]) end
    -- Let the native PDF report its actual trim size. A square book and a
    -- tall expansion both sit inside the same leather and brass binding.
    Wait.condition(function()
        if readers[reader.key] ~= reader or reader.page ~= page or page.isDestroyed() then return end
        local b = page.getBoundsNormalized().size
        local scale = page.getScale().z
        local p, r = page.getPosition(), page.getRotation()
        local tilt, heading = math.rad(r.x or 0), math.rad(r.y)
        local depth = 0.11 * scale
        local data = Welcome.binding({
            posX=p.x - depth*math.sin(tilt)*math.sin(heading),
            posY=p.y - depth*math.cos(tilt),
            posZ=p.z - depth*math.sin(tilt)*math.cos(heading),
            rotX=-(r.x or 0), rotY=r.y-180, rotZ=0,
            scaleX=b.x/5.97, scaleY=0.36*scale, scaleZ=b.z/7.19
        })
        data.GMNotes, data.Locked, data.Tooltip = "dz:binding:" .. reader.key, true, false
        data.Snap, data.Grid, data.DragSelectable = false, false, false
        local binding = spawnObjectData({data=data})
        if binding then
            reader.binding = binding
            binding.interactable = false
            if reader.seat then Tabletop.onlyFor(binding, seats[reader.seat]) end
        end
    end, function()
        -- The loader first supplies a two-inch square placeholder, even when
        -- loading_custom is already false. Published PDFs are four inches tall.
        return page.isDestroyed() or page.getBoundsNormalized().size.z >= 3.95 * page.getScale().z
    end, 30)
end

local function chapter(reader, coin)
    local play = reader.play
    if not play then return reader.stage end
    local opening = play.opening
    local step = opening and opening.steps[opening.index]
    if not coin and step and step.kind ~= "storm" then return "setup", step.text end
    local phase = Phase.at(play, coin)
    if not phase then
        if not coin then return "setup" end
        return
    end
    if phase.before then
        local label = phase.label:gsub("[%[%]<>%c]", "")
        local hint = ((phase.instructions or ""):gsub("[%[%]<>%c]", " "))
        return "setup", label .. "\n" .. hint
    end
    return phase.id
end

local function guide(reader, id, instruction)
    if not id then return end
    close(reader)
    local page = Sheets.page("dz:reader:" .. reader.key, "Table guide", guideUrl,
        pose(reader.seat, false), guidePages[id] or guidePages.setup)
    if not page then return end
    reader.guide, reader.page = true, page
    page.setDescription(instruction or "Type a page number here. Turn the small book for published rules. Flip it to close.")
    protect(reader)
end

local function read(reader, rule, direction, color, get)
    local welcome = reader.book == nil
    local visible = reader.page and not reader.page.isDestroyed() and not reader.guide and reader.slug == rule.slug
    if not direction and (visible or reader.guide or reader.request) then return close(reader) end
    if not rule.slug then return guide(reader, chapter(reader)) end
    local request = {}
    reader.request = request
    editions(rule, reader.key, get, function(books)
        if reader.request ~= request or readers[reader.key] ~= reader then return end
        close(reader)
        if welcome then Welcome.reading() end
        if not books or #books == 0 then
            if not welcome then guide(reader, chapter(reader)) end
            local message = books and "No rulebook PDF is published for " or "Could not load the rulebooks for "
            return printToColor(message .. rule.name .. ". Visit https://dune.zone/rulesets/" .. rule.slug, color)
        end
        local index = 1
        if visible and direction then
            index = reader.index + direction
            -- Welcome books use F to start. Turning past either end closes the preview.
            if welcome and (index < 1 or index > #books) then return end
            index = (index-1) % #books + 1
        elseif direction == -1 then
            index = #books
        elseif not direction and reader.slug == rule.slug and books[reader.index] then
            index = reader.index
        end
        local item = books[index]
        local link = url(item)
        if not link then return end
        reader.index, reader.slug = index, rule.slug
        local title = item.name:gsub("[%[%]<>%z\001-\031\127]", "") .. "   /   Edition " .. item.edition
        local page = Sheets.page("dz:reader:" .. reader.key, title, link, pose(reader.seat, welcome), reader.marks[link])
        if page then
            reader.page = page
            reader.marks.last = index
            protect(reader)
            if welcome then
                local name = #item.name > 31 and rule.name or item.name
                Welcome.reading(name .. "     /     " .. index .. " of " .. #books .. "     /     Type a page number on the open book.")
            end
            local hint = "Book " .. index .. " of " .. #books .. ". Type a page number here. Turn the cover to change books."
            if type(item.slug) == "string" and item.slug:match("^[a-z0-9%-]+$") then
                hint = hint .. "\nhttps://dune.zone/rulesets/" .. rule.slug .. "/rulebooks/" .. item.slug
            end
            page.setDescription(hint)
        end
    end)
end

function Rulebooks.preview(object, request, color, get)
    local reader = readers.public
    if not reader or reader.book then return end
    reader.source = object
    read(reader, request.rule, request.direction, color, get)
end

local function cover(reader)
    if not shelf then return end
    local seat = reader.seat
    local scale = seat and Tabletop.scale(#seats) or 1
    local p = seat and Tabletop.station(#seats, seat, 6.15, 4.6) or {x=16.27,z=-8.82}
    local size = (seat and 0.225 or 0.41) * scale
    local angle = seat and -(seat-1)*360/#seats or 0
    local data = Welcome.volume(shelf, shelf.index or 1, {
        posX=p.x, posY=0.55 + 0.45*size, posZ=p.z, rotX=0, rotY=angle, rotZ=0,
        scaleX=size, scaleY=size, scaleZ=size
    }, shelf.slug and "RULES" or "GUIDE")
    data.GMNotes = "dz:rulebook:" .. reader.key
    data.Hands, data.Sticky, data.Grid, data.Snap, data.DragSelectable = false,false,false,false,false
    local hint = seat and "Drop on a phase for help, on your shield for the current step, on your wheel for dialing or on your faction token for payments."
        or "Drop near the middle of the table for the guide."
    if shelf.slug then
        data.Description = "Flip to open or close. Turn to switch rulebooks. " .. hint .. "\nhttps://dune.zone/rulesets/" .. shelf.slug
    else
        data.Description = "Flip to open or close the table guide. " .. hint
    end
    reader.pose = data.Transform
    reader.book = spawnObjectData({data=data})
end

function Rulebooks.start(stage, rule, game)
    local play = stage == "play"
    -- Older games have only a title. Keep the table guide available without guessing a URL.
    if play and not rule then rule = {name = game.title or "Table guide"} end
    readers, pending, shelf = {}, {}, rule
    local pages = {}
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes() or ""
        if tag:match("^dz:rulebook:") or tag:match("^dz:binding:") then
            piece.destruct()
        elseif tag:match("^dz:reader:") then
            local seat = tonumber(tag:match("^dz:reader:(%d+)$"))
            if play and seat and seats[seat] and not pages[seat] then pages[seat] = piece
            else piece.destruct() end
        end
    end
    for i = 1, play and #seats or 1 do
        local key = play and tostring(i) or "public"
        local reader = {key = key, seat = play and i or nil, marks = {}, stage = stage, play = game}
        if play then
            rule.bookmarks = rule.bookmarks or {}
            local color = seats[i]
            local marks = rule.bookmarks[color] or {}
            rule.bookmarks[color] = marks
            reader.marks, reader.index, reader.slug = marks, marks.last, rule.slug
        end
        readers[key] = reader
        if stage ~= "welcome" then cover(reader) end
        local page = pages[i]
        if page then
            local pdf = page.getData().CustomPDF
            if pdf and pdf.PDFUrl == guideUrl then
                reader.guide, reader.page = true, page
                protect(reader)
            end
            for index, book in ipairs(rule.books or {}) do
                if pdf and pdf.PDFUrl == url(book) then
                    reader.index, reader.slug, reader.page = index, rule.slug, page
                    protect(reader)
                    break
                end
            end
            if not reader.page then page.destruct() end
        end
    end
end

local function identify(object)
    local key = (object.getGMNotes() or ""):match("^dz:rulebook:(%w+)$")
    local reader = key and readers[key]
    if reader and reader.book == object then return reader end
end

local function home(reader)
    local book, p = reader.book, reader.pose
    if book.isDestroyed() or (book.held_by_color and book.held_by_color ~= "") then return end
    book.setRotationSmooth({0,p.rotY,0},false,true)
    book.setPositionSmooth({p.posX,p.posY,p.posZ},false,false)
end

local function mayRead(reader, color)
    if reader.seat then return seats[reader.seat] == color end
    return Player[color] and (Player[color].host or Player[color].seated)
end

local function target(reader, p)
    if not reader.seat then
        if p.x^2 + p.z^2 <= 15^2 then return chapter(reader) end
        return
    end
    local seat, scale = reader.seat, Tabletop.scale(#seats)
    local closest, distance = nil, math.huge
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes() or ""
        local range = 0
        if tag:match("^dz:phase:%d+$") then range = 1.05
        elseif tag == "dz:shield:" .. seat then range = 2.1 * scale
        elseif tag == "dz:faction:" .. seat then range = 1.2 * scale
        elseif tag:match("^dz:wheel:(%a+):") == seats[seat] then range = 2.4 * scale end
        if range > 0 then
            local at = piece.getPosition()
            local d = (at.x - p.x)^2 + (at.z - p.z)^2
            if d <= range^2 and d < distance then closest, distance = piece, d end
        end
    end
    if not closest then return end
    local tag = closest.getGMNotes()
    if tag:match("^dz:wheel:") then return "dialing" end
    if tag:match("^dz:faction:") then return "payments" end
    if tag:match("^dz:shield:") then return chapter(reader) end
    return chapter(reader, closest)
end

function Rulebooks.drop(object, color)
    local reader = identify(object)
    if not reader then return end
    if mayRead(reader, color) then guide(reader, target(reader, object.getPosition())) end
    home(reader)
    return true
end

function Rulebooks.rotate(object, color, spin, flip, oldSpin, oldFlip, get)
    local reader = identify(object)
    if not reader then return end
    Wait.frames(function() home(reader) end,16)
    if not mayRead(reader, color) then return true end
    local direction
    if flip == oldFlip then
        if spin == oldSpin then return true end
        direction = (spin - oldSpin) % 360 > 180 and -1 or 1
    end
    read(reader, shelf, direction, color, get)
    return true
end

function Rulebooks.destroy(object)
    if readers.public and readers.public.source == object then close(readers.public) end
    local key = (object.getGMNotes() or ""):match("^dz:reader:(%w+)$")
    if key and readers[key] and readers[key].page == object then
        readers[key].page = nil
        close(readers[key])
    end
    local reader = identify(object)
    if reader then
        Wait.frames(function()
            if readers[reader.key] == reader then cover(reader) end
        end,1)
    end
end

return Rulebooks
