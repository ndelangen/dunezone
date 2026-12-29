local Rulebooks = {}
local readers, pending, queue, shelf = {}, {}, {}, nil
local onPublished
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
    local function deliver(books)
        if books and #books > 0 then
            -- A draft can inherit the welcome screen's in-flight lookup.
            rule.books = books
            if shelf == rule and onPublished then
                local present = onPublished
                onPublished = nil
                present(books)
            end
        end
        if done then done(books) end
    end
    if rule.books and #rule.books > 0 then return deliver(rule.books) end
    local slug = rule.slug
    if type(slug) ~= "string" or not slug:match("^[a-z0-9%-]+$") then return deliver(nil) end
    local request = pending[slug]
    if request then
        request[key] = deliver
        return
    end
    request = {[key] = deliver}
    pending[slug] = request
    get("rulebooks/" .. slug, function(result)
        if pending[slug] ~= request then return end
        pending[slug] = nil
        local books
        if result and type(result.books) == "table" then
            local seen = {}
            books = {}
            for _, row in ipairs(result.books) do
                local link = url(row)
                if link and not seen[link] then
                    seen[link] = true
                    books[#books+1] = row
                end
            end
        end
        for _, fn in pairs(request) do fn(books) end
    end)
end

-- Retry a failed automatic lookup once. An empty list can be valid while
-- the publisher prints the first edition. In either case the next private
-- lookup can still supply the case, even if its reader closed meanwhile.
local function preload(rule, get, present)
    if not rule.slug then return end
    onPublished = present
    editions(rule, "automatic", get, function(books)
        if books or onPublished ~= present then return end
        Wait.time(function()
            if onPublished == present then editions(rule, "automatic", get) end
        end, 2)
    end)
end

local function description(rule, item)
    local name = item.name:gsub("[%[%]<>%c]", ""):gsub("%s+", " ")
    local hint = "Point here and type a page number."
    if rule.slug and type(item.slug) == "string" and item.slug:match("^[a-z0-9%-]+$") then
        hint = hint .. "\nhttps://dune.zone/rulesets/" .. rule.slug .. "/rulebooks/" .. item.slug
    end
    return name .. "   /   Edition " .. item.edition, hint, name
end

local function packBooks(game, rule, get)
    preload(rule, get, function(books)
        -- A copy may have left the case for another bag. Remember deliveries
        -- on the saved table independently of each reader's bookmarks.
        rule.packedBooks = rule.packedBooks or {}
        local copies, seen = {}, {}
        for _, item in ipairs(books) do
            local link = url(item)
            if link and not rule.packedBooks[link] and not seen[link] then
                seen[link] = true
                local title, hint, _ = description(rule, item)
                local pose = {at = {0, 1.15, 0}, yaw = 180, scale = 1}
                local data = Sheets.pageData("dz:book", title, link, pose)
                data.Description, data.Locked, data.DragSelectable = hint, false, true
                copies[#copies+1] = data
            end
        end
        if #copies > 0 then
            SharedCase.books(game.queue, copies, Decks.stage(game) ~= "all", rule.packedBooks)
        end
    end)
end

local function releaseVolume(reader, volume)
    if volume.label and not volume.label.isDestroyed() then volume.label.destruct() end
    local page = volume.page
    if page.isDestroyed() then return end
    local data = page.getData().CustomPDF
    if data and data.PDFUrl ~= guideUrl then reader.marks[data.PDFUrl] = data.PDFPage end
    return page
end

local function close(reader)
    reader.request, reader.guide, reader.job = nil, nil, nil
    if reader.stage == "welcome" then Welcome.reading() end
    local volumes = reader.volumes
    reader.volumes, reader.slug = {}, nil
    for _, volume in pairs(volumes) do
        local page = releaseVolume(reader, volume)
        if page then page.destruct() end
    end
end

-- Leave a line beneath each PDF for its title. The private shelf spans
-- the player's wing, with its first row on the far side of the hand.
local function layout(reader, count)
    local seat, welcome = reader.seat, reader.stage == "welcome"
    local width, depth = 6.7, 7.3
    if seat then width, depth = Tabletop.privateWidth(#seats) - .6, 9.2
    elseif reader.stage == "draft" then width, depth = 9.25, 20
    elseif welcome then width, depth = 28.5, 8.6 end
    local best, columns = 0, 1
    for n = 1, count do
        local scale = math.min(width / (4.52 * n), depth / (5.18 * math.ceil(count/n)))
        if scale > best then best, columns = scale, n end
    end
    local scale = math.min(best, seat and 0.88 or welcome and 1.53 or reader.stage == "draft" and 2 or 0.93)
    return {columns = columns, scale = scale, rows = math.ceil(count/columns), count = count}
end

local function pose(reader, index, grid)
    local guide = not grid
    grid = grid or layout(reader, 1)
    local columns, scale = grid.columns, grid.scale
    local row = math.floor((index-1)/columns)
    local length = math.min(grid.count - row*columns, columns)
    local across = ((index-1) % columns - (length-1)/2) * 4.52 * scale
    local up = ((grid.rows-1)/2 - row) * 5.18 * scale
    local seat = reader.seat
    if seat then
        local unit = Tabletop.scale(#seats)
        local yaw = 180 - (seat-1)*360/#seats
        if guide then
            local at = Tabletop.station(#seats, seat, -2.95, 4.12)
            return {at = {at.x, 0.51 + 2.12*unit, at.z}, yaw = yaw, pitch = 76, scale = scale * unit}
        end
        local at = Tabletop.station(#seats, seat, across, -Tabletop.handEdge - 1.1 - (2.2 + row * 5.18) * scale)
        return {at = {at.x, 0.74, at.z}, yaw = yaw, scale = scale * unit}
    end
    local x, z = 14.37, -13.6
    if reader.stage == "draft" then x, z = DraftLayout.sideX, DraftLayout.sideZ end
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
    local link = url(item)
    if not link then return end
    local title, hint, name = description(rule, item)
    local key = suffix(reader, index)
    local existing = reader.volumes[index]
    local page = existing and existing.page or Sheets.page("dz:reader:" .. key, title, link, book, reader.marks[link])
    if not page then return end
    if existing then page.setGMNotes("dz:reader:" .. key) end
    place(reader, index, page, book)
    page.setDescription(hint)
    local angle = math.rad(180 - book.yaw)
    local x = book.at[1] + math.sin(angle)*2.26*book.scale
    local z = book.at[3] - math.cos(angle)*2.26*book.scale
    if #name > 32 then name = name:sub(1,31):gsub("[\194-\244][\128-\191]*$", "") .. "…" end
    -- TTS sizes TextTool letters in points, independently of the object scale.
    local size = math.max(1, math.floor(book.scale * math.min(30, 400 / math.max(1, #name))))
    local label = spawnObjectData({data = {
        Name = "3DText", GMNotes = "dz:booknav:" .. key,
        Locked = true, Hands = false, Tooltip = false, DragSelectable = false,
        Transform = {posX = x, posY = 0.54, posZ = z, rotX = 90, rotY = book.yaw - 180,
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
        if #work == 0 then return end
        local job = table.remove(work, 1)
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

local function chapter(reader)
    local play = reader.play
    if not play then return reader.stage end
    local opening = play.opening
    local step = opening and opening.steps[opening.index]
    if step then return "setup", step.text end
    local phase = Phase.at(play)
    if not phase then return "setup" end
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
    local hint = reader.seat and "Right-click the Worthless symbol to close the guide or open the rulebooks."
        or "Press Q or E on the lamp for published rules. Flip it to close."
    page.setDescription(instruction or "Type a page number here. " .. hint)
end

local function read(reader, rule, direction, color, get)
    local welcome = reader.stage == "welcome"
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
            if not welcome then
                guide(reader, chapter(reader))
                if reader.guide then reader.guide = "fallback" end
            end
            local message = books and "No rulebook PDF is published for " or "Could not load the rulebooks for "
            return Tabletop.notify(message .. rule.name .. ". Visit https://dune.zone/rulesets/" .. rule.slug, color)
        end
        if welcome then Welcome.reading(rule.name) end
        openBooks(reader, rule)
    end)
end

function Rulebooks.preview(object, request, color, get)
    local reader = readers.public
    if not reader or reader.stage ~= "welcome" then return end
    reader.source = object
    read(reader, request.rule, request.direction, color, get)
end

local function home(reader)
    Motion.home(reader.token, reader.position, {0, 0, 0})
end

-- Place the shared lamp between two trade paths.
function Rulebooks.tradeLamp()
    local angle = (math.floor(#seats / 6) + 0.5) * 2 * math.pi / #seats
    return {x = 18.5 * math.sin(angle), z = -18.5 * math.cos(angle)}
end

local function token(reader)
    if not shelf then return end
    local p = Rulebooks.tradeLamp()
    local y = 0.63
    reader.position = {p.x, y, p.z}
    local data = Medal.control("/vector/generic/lamp-of-knowledge.svg", 1.75, "#20232B", "#D5C49C")
    data.GMNotes, data.DragSelectable = "dz:rulebook:public", false
    local t = data.Transform
    t.posX, t.posY, t.posZ, t.rotY = p.x, y, p.z, 0
    reader.token = spawnObjectData({data = data})
    local hint = "Drop in the ring for help."
    reader.token.setName("Rules token")
    if shelf.slug then
        hint = "Turn or flip to show all rulebooks. Repeat to close them.\n" .. hint .. "\nhttps://dune.zone/rulesets/" .. shelf.slug
    else
        hint = "Flip to open or close the table guide.\n" .. hint
    end
    reader.token.setDescription(hint)
end

function Rulebooks.start(stage, rule, game, get)
    local play = stage == "play"
    -- Older games have only a title. Keep the table guide available without guessing a URL.
    if play and not rule then rule = {name = game.title or "Table guide"} end
    local loading = rule and pending[rule.slug]
    readers, pending, queue, shelf, onPublished = {}, {}, {}, rule, nil
    if loading then pending[rule.slug] = loading end
    local pages = {}
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes() or ""
        if tag:match("^dz:rulebook:%w+$") or tag:match("^dz:binding:") or tag:match("^dz:booknav:") then
            -- Older saves had a separate lamp at each seat.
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
        if stage == "swap" then token(reader) end
        if stage == "draft" then
            preload(rule, get, function() openBooks(reader, rule) end)
        end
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
    if play then packBooks(game, rule, get) end
end

local function identify(object)
    local reader = readers.public
    if reader and reader.token == object then return reader end
end

local function mayRead(color)
    return Player[color] and (Player[color].host or Player[color].seated)
end

-- The case opens the menu. The viewer owns the PDFs and bookmarks.
local function privateReader(color)
    if not color then return end
    for index, owner in ipairs(seats) do
        if owner == color then return readers[tostring(index)] end
    end
end

function Rulebooks.toggle(color, get)
    local rule = shelf
    if not rule then return end
    local reader = privateReader(color)
    if not reader then return end
    -- If no books were published, choosing the same menu item closes the guide.
    local switch = rule.slug and reader.guide ~= "fallback"
    read(reader, rule, switch, color, get)
end

function Rulebooks.toggleGuide(color)
    local reader = privateReader(color)
    if not reader then return end
    if reader.guide then return close(reader) end
    guide(reader, chapter(reader))
end

function Rulebooks.drop(object, color)
    local reader = identify(object)
    if not reader then return end
    local p = object.getPosition()
    if mayRead(color) and p.x^2 + p.z^2 <= 15^2 then
        guide(reader, chapter(reader))
    end
    home(reader)
    return true
end

function Rulebooks.rotate(object, color, spin, flip, oldSpin, oldFlip, get)
    local reader = identify(object)
    if not reader then return end
    Wait.frames(function() home(reader) end,16)
    if not mayRead(color) then return true end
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
    local owner = key and readers[key]
    if owner then
        for index, volume in pairs(owner.volumes) do
            if volume.page == object then
                if owner.stage ~= "draft" then return close(owner) end
                owner.volumes[index] = nil
                releaseVolume(owner, volume)
                return Wait.frames(function()
                    local rule = shelf
                    if not rule then return end
                    if readers.public ~= owner or not rule.books or owner.slug ~= rule.slug or owner.volumes[index] then return end
                    showBook(owner, {rule = rule, index = index, grid = layout(owner, #rule.books)})
                end, 1)
            end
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
