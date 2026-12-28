local Rulebooks = {}
local readers, pending, queue, shelf = {}, {}, {}, nil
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
    reader.request, reader.guide, reader.job = nil, nil, nil
    if reader.stage == "welcome" then Welcome.reading() end
    local volumes = reader.volumes
    reader.volumes, reader.slug = {}, nil
    for _, volume in pairs(volumes) do
        if volume.label and not volume.label.isDestroyed() then volume.label.destruct() end
        local page = volume.page
        if not page.isDestroyed() then
            local data = page.getData().CustomPDF
            if data and data.PDFUrl ~= guideUrl then reader.marks[data.PDFUrl] = data.PDFPage end
            page.destruct()
        end
    end
end

-- Keep the printed rules together, leaving room for the faction sheet on the right.
-- A stock PDF is four inches wide. Reserve a line beneath each for its title.
local function layout(reader, count)
    local seat, welcome = reader.seat, reader.stage == "welcome"
    local width, depth = 6.7, 7.3
    if seat then width, depth = 5.85, 4.65
    elseif welcome then width, depth = 28.5, 8.6 end
    local best, columns = 0, 1
    for n = 1, count do
        local scale = math.min(width / (4.52 * n), depth / (5.18 * math.ceil(count/n)))
        if scale > best then best, columns = scale, n end
    end
    local scale = math.min(best, seat and 0.88 or welcome and 1.53 or 0.93)
    return {columns = columns, scale = scale, rows = math.ceil(count/columns), count = count}
end

local function pose(reader, index, grid)
    grid = grid or layout(reader, 1)
    local columns, scale = grid.columns, grid.scale
    local row = math.floor((index-1)/columns)
    local length = math.min(grid.count - row*columns, columns)
    local across = ((index-1) % columns - (length-1)/2) * 4.52 * scale
    local up = ((grid.rows-1)/2 - row) * 5.18 * scale
    local seat = reader.seat
    if seat then
        local unit = Tabletop.scale(#seats)
        local at = Tabletop.station(#seats, seat, -2.95 + across, 4.12 + up * 0.24)
        return {at = {at.x, 0.51 + (2.12 + up * 0.97)*unit, at.z},
            yaw = 180 - (seat-1)*360/#seats, pitch = 76, scale = scale * unit}
    end
    local x, z = 14.37, -13.6
    if reader.stage == "draft" then x = 17.8 end
    if reader.stage == "welcome" then x, z = 0, Welcome.bannerZ() + 0.34 end
    return {at = {x + across, 0.74, z + up}, yaw = 180, scale = scale}
end

local function protect(reader, piece)
    if reader.seat then Tabletop.onlyFor(piece, seats[reader.seat]) end
end

local function suffix(reader, index)
    return reader.key .. (index == 1 and "" or ":" .. index)
end

local function place(reader, index, page, book)
    page.setPosition(book.at)
    page.setRotation({book.pitch or 0, book.yaw, 0})
    page.setScale({book.scale, 0.34 * book.scale, book.scale})
    protect(reader, page)
    reader.volumes[index] = {page = page}
end

local function showBook(reader, job)
    local rule, index = job.rule, job.index
    local item, book = rule.books[index], pose(reader, index, job.grid)
    local name = item.name:gsub("[%[%]<>%c]", ""):gsub("%s+", " ")
    local title = name .. "   /   Edition " .. item.edition
    local link = url(item)
    if not link then return end
    local key = suffix(reader, index)
    local existing = reader.volumes[index]
    local page = existing and existing.page or Sheets.page("dz:reader:" .. key, title, link, book, reader.marks[link])
    if not page then return end
    if existing then page.setGMNotes("dz:reader:" .. key) end
    place(reader, index, page, book)
    local hint = "Point here and type a page number."
    if rule.slug and type(item.slug) == "string" and item.slug:match("^[a-z0-9%-]+$") then
        hint = hint .. "\nhttps://dune.zone/rulesets/" .. rule.slug .. "/rulebooks/" .. item.slug
    end
    page.setDescription(hint)
    local x, y, z = book.at[1], 0.54, book.at[3] - 2.26 * book.scale
    if reader.seat then
        local angle = math.rad(180 - book.yaw)
        x, y, z = x - math.sin(angle)*0.65*book.scale, book.at[2]+2.72*book.scale,
            book.at[3] + math.cos(angle)*0.65*book.scale
    end
    if #name > 32 then name = name:sub(1,31):gsub("[\194-\244][\128-\191]*$", "") .. "…" end
    -- TTS sizes TextTool letters in points, independently of the object scale.
    local size = math.max(1, math.floor(book.scale * math.min(30, 400 / math.max(1, #name))))
    local label = spawnObjectData({data = {
        Name = "3DText", GMNotes = "dz:booknav:" .. key,
        Locked = true, Hands = false, Tooltip = false, DragSelectable = false,
        Transform = {posX = x, posY = y, posZ = z, rotX = 90 - (book.pitch or 0), rotY = book.yaw - 180,
            rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1},
        Text = {Text = name, fontSize = size, colorstate = Pieces.tint("#E4C683")}
    }})
    label.interactable = false
    reader.volumes[index].label = label
    protect(reader, label)
end

-- Share the frame budget across seats. Each reader gets one PDF and title
-- before anyone gets a second. Closing a reader invalidates its queued job.
local function batch(work)
    if work ~= queue then return end
    for _ = 1, 4 do
        local job = table.remove(work, 1)
        if not job then return end
        local reader = job.reader
        if reader.job == job then
            showBook(reader, job)
            job.index = job.index + 1
            if job.index <= job.grid.count then work[#work + 1] = job
            else reader.job = nil end
        end
    end
    if #work > 0 then Wait.frames(function() batch(work) end, 1) end
end

local function openBooks(reader, rule)
    local job = {reader = reader, rule = rule, grid = layout(reader, #rule.books), index = 1}
    reader.slug, reader.job = rule.slug, job
    local work = queue
    work[#work + 1] = job
    if #work == 1 then Wait.frames(function() batch(work) end, 1) end
end

local function chapter(reader, coin)
    local play = reader.play
    if not play then return reader.stage end
    local opening = play.opening
    local step = opening and opening.steps[opening.index]
    if step then
        local entry = coin and Phase.at(play, coin) or step
        return "setup", entry.text
    end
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
    reader.request = nil
    local index = guidePages[id] or guidePages.setup
    local page = reader.guide and reader.volumes[1] and reader.volumes[1].page
    if not page or page.isDestroyed() or page.getData().CustomPDF.PDFPage ~= index then
        close(reader)
        local book = pose(reader, 1)
        page = Sheets.page("dz:reader:" .. reader.key, "Table guide", guideUrl, book, index)
        if not page then return end
        reader.guide = true
        place(reader, 1, page, book)
    end
    page.setDescription(instruction or "Type a page number here. Press Q or E on the lamp for published rules. Flip it to close.")
end

local function read(reader, rule, direction, color, get)
    local welcome = reader.token == nil
    if (rule.slug and (reader.slug == rule.slug or reader.request == rule.slug)) or (reader.guide and not direction) then
        return close(reader)
    end
    if not rule.slug then return guide(reader, chapter(reader)) end
    close(reader)
    reader.request = rule.slug
    editions(rule, reader.key, get, function(books)
        if reader.request ~= rule.slug or readers[reader.key] ~= reader then return end
        reader.request = nil
        if not books or #books == 0 then
            if not welcome then guide(reader, chapter(reader)) end
            local message = books and "No rulebook PDF is published for " or "Could not load the rulebooks for "
            return Tabletop.notify(message .. rule.name .. ". Visit https://dune.zone/rulesets/" .. rule.slug, color)
        end
        if welcome then Welcome.reading(rule.name) end
        openBooks(reader, rule)
    end)
end

function Rulebooks.preview(object, request, color, get)
    local reader = readers.public
    if not reader or reader.token then return end
    reader.source = object
    read(reader, request.rule, request.direction, color, get)
end

local function home(reader)
    Motion.home(reader.token, reader.position, {0, reader.yaw, 0})
end

-- Place the shared lamp between two trade paths.
function Rulebooks.tradeLamp()
    local angle = (math.floor(#seats / 6) + 0.5) * 2 * math.pi / #seats
    return {x = 18.5 * math.sin(angle), z = -18.5 * math.cos(angle)}
end

local function token(reader, existing)
    if not shelf then return end
    local seat = reader.seat
    local scale = seat and Tabletop.scale(#seats) or 1
    local p = seat and Tabletop.station(#seats, seat, -6.14, -3.49) or Draft.lamp
    if reader.stage == "swap" then p = Rulebooks.tradeLamp() end
    local y = 0.63
    reader.position = {p.x, y, p.z}
    reader.yaw = seat and -(seat - 1) * 360 / #seats or 0
    if existing then
        reader.token = existing
        home(reader)
    else
        local data = Medal.control("/vector/generic/lamp-of-knowledge.svg", seat and 1.36 * scale or 1.75,
            "#20232B", "#D5C49C")
        data.GMNotes, data.DragSelectable = "dz:rulebook:" .. reader.key, false
        local t = data.Transform
        t.posX, t.posY, t.posZ, t.rotY = p.x, y, p.z, reader.yaw
        reader.token = spawnObjectData({data = data})
    end
    local hint = seat and "Drop on a phase or your shield for help. Drop on your wheel for dialing or your faction token for payments."
        or "Drop in the ring for help."
    reader.token.setName("Rules token")
    if shelf.slug then
        hint = "Turn or flip to show all rulebooks. Repeat to close them.\n" .. hint .. "\nhttps://dune.zone/rulesets/" .. shelf.slug
    else
        hint = "Flip to open or close the table guide.\n" .. hint
    end
    reader.token.setDescription(hint)
end

function Rulebooks.start(stage, rule, game)
    local play = stage == "play"
    -- Older games have only a title. Keep the table guide available without guessing a URL.
    if play and not rule then rule = {name = game.title or "Table guide"} end
    local shared = stage ~= "welcome" and not play and shelf == rule
    readers, pending, queue, shelf = {}, {}, {}, rule
    local pages, tokens = {}, {}
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes() or ""
        local key = tag:match("^dz:rulebook:(%w+)$")
        local mesh = key and piece.getData().CustomMesh
        if key and not tokens[key] and mesh and (mesh.MeshURL or ""):find("/obj/medal/face.obj", 1, true)
            and ((play and seats[tonumber(key)]) or (shared and key == "public")) then
            tokens[key] = piece
        elseif key or tag:match("^dz:binding:") or tag:match("^dz:booknav:") then
            piece.destruct()
        elseif tag:match("^dz:reader:") then
            local seat = tonumber(tag:match("^dz:reader:(%d+)"))
            local pdf = piece.getData().CustomPDF
            if play and seat and seats[seat] and pdf and pdf.PDFUrl then
                pages[seat] = pages[seat] or {}
                if pages[seat][pdf.PDFUrl] then piece.destruct() else pages[seat][pdf.PDFUrl] = piece end
            else piece.destruct() end
        end
    end
    for i = 1, play and #seats or 1 do
        local key = play and tostring(i) or "public"
        local reader = {key = key, seat = play and i or nil, marks = {}, volumes = {}, stage = stage, play = game}
        if play then
            rule.bookmarks = rule.bookmarks or {}
            local color = seats[i]
            local marks = rule.bookmarks[color] or {}
            rule.bookmarks[color] = marks
            reader.marks = marks
        end
        readers[key] = reader
        if stage ~= "welcome" then token(reader, tokens[key]) end
        local saved = pages[i]
        if saved then
            local guidePage = saved[guideUrl]
            if guidePage then
                reader.guide, saved[guideUrl] = true, nil
                place(reader, 1, guidePage, pose(reader, 1))
            else
                -- A previous save may contain just one volume. Keep its page
                -- and GUID and put the rest of that edition beside it.
                -- Restore privacy and ownership immediately, even for later batches.
                for index, item in ipairs(rule.books or {}) do
                    local link = url(item)
                    local page = saved[link]
                    if page then
                        protect(reader, page)
                        reader.volumes[index], saved[link] = {page = page}, nil
                    end
                end
                if next(reader.volumes) then openBooks(reader, rule) end
            end
            for _, extra in pairs(saved) do extra.destruct() end
        end
    end
end

local function identify(object)
    local key = (object.getGMNotes() or ""):match("^dz:rulebook:(%w+)$")
    local reader = key and readers[key]
    if reader and reader.token == object then return reader end
end

local function mayRead(reader, color)
    if reader.seat then return seats[reader.seat] == color end
    return Player[color] and (Player[color].host or Player[color].seated)
end

local function target(reader, p)
    if not reader.seat then
        if p.x^2 + p.z^2 <= 15^2 or (reader.stage == "draft" and Draft.overRing(p)) then return chapter(reader) end
        return
    end
    local seat, scale = reader.seat, Tabletop.scale(#seats)
    local closest, distance = nil, math.huge
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes() or ""
        local range = 0
        if tag:match("^dz:phase:%d+$") then range = 1.05
        elseif tag == "dz:shield:" .. seat then range = 2.1 * scale
        elseif tag == "dz:faction:" .. seat then range = piece.getScale().x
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
    local key = (object.getGMNotes() or ""):match("^dz:reader:(%w+)")
    if key and readers[key] then
        for _, volume in pairs(readers[key].volumes) do
            if volume.page == object then close(readers[key]) break end
        end
    end
    local reader = identify(object)
    if reader then
        Wait.frames(function()
            if readers[reader.key] == reader then token(reader) end
        end,1)
    end
end

return Rulebooks
