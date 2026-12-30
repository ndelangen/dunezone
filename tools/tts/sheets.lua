local Sheets = {}
local open, requests, resolved = {}, {}, {}

local function path(id)
    if type(id) == "string" and #id == 32 and id:match("^[a-z0-9]+$") then
        return "/published/factions/" .. id .. "/sheet.pdf"
    end
end

-- The catalogue supplies the edition. Only this faction's publication can
-- supply its cache key. Older catalogues still have the canonical address.
local function draftUrl(row)
    local file = path(row.id)
    if not file then return end
    if row.sheet == nil then return "https://dune.zone" .. file end
    local prefix = file .. "?v="
    if type(row.sheet) == "string" and row.sheet:sub(1, #prefix) == prefix
        and row.sheet:sub(#prefix+1):match("^[%w%.~_%%%-]+$") then
        return "https://dune.zone" .. row.sheet
    end
end

-- Older publishers expose the current edition through the PDF's ETag.
local function current(url, done)
    WebRequest.head(url, function(response)
        if response.is_error or response.response_code ~= 200 then return done(nil) end
        local mime = response.getResponseHeader and response.getResponseHeader("Content-Type")
        if mime and mime ~= "" and not mime:lower():match("^application/pdf") then return done(nil) end
        local etag = response.getResponseHeader and response.getResponseHeader("ETag") or ""
        local version = etag:match('^"([%x%-]+)"$')
        done(version and (url .. "?v=" .. version) or url)
    end)
end

local function resolvedUrl(url, response)
    if response.is_error or response.response_code ~= 200 then return end
    local ok, data = pcall(JSON.decode, response.text)
    if not ok or type(data) ~= "table" or type(data.files) ~= "table" then return end
    local href = Files.resolve(url, data.files)
    if href ~= url then return href end
end

-- Resolve a sheet only when a reader opens it. Anyone opening the same
-- faction shares that request and the resulting file until the next load.
local function lookup(id, key, done, draft)
    local file = path(id)
    if not file then return done(nil) end
    if resolved[id] then return done(resolved[id]) end
    local request = requests[id] or {readers = {}}
    if draft and request.checkingEdition then return done(draft) end
    request.readers[key] = done
    if draft then request.previewUrl = draft end
    if requests[id] then return end
    requests[id] = request
    local url = "https://dune.zone" .. file
    local function finish(href)
        if requests[id] ~= request then return end
        requests[id] = nil
        for _, fn in pairs(request.readers) do fn(href) end
    end
    WebRequest.get("https://dune.zone/published/files/resolve?path=" .. file, function(response)
        if requests[id] ~= request then return end
        resolved[id] = resolvedUrl(url, response)
        if resolved[id] then return finish(resolved[id]) end
        -- The draft already has its edition. Private readers share a HEAD
        -- request for the latest copy, even if they joined a draft lookup.
        request.checkingEdition = true
        local preview = request.readers.draft
        if preview then
            request.readers.draft = nil
            preview(request.previewUrl)
        end
        if not next(request.readers) then return finish(nil) end
        current(url, finish)
    end)
end

local function protect(key, page)
    local seat = key:match("^shield:(%d+)$")
    if seat then Tabletop.onlyFor(page, seats[tonumber(seat)]) end
end

function Sheets.reading(key)
    local slot = open[key]
    return slot and (not slot.page or not slot.page.isDestroyed())
end

function Sheets.close(key)
    local slot = open[key]
    open[key] = nil
    if not slot then return false end
    local request = requests[slot.id]
    if request then request.readers[key] = nil end
    if slot.page then
        if slot.page.isDestroyed() then return false end
        slot.page.destruct()
    end
    return true
end

function Sheets.pageData(tag, name, url, pose, bookmark)
    local p, scale = pose.at, pose.scale
    return {
        Name = "Custom_PDF", Nickname = name, GMNotes = tag,
        Locked = true, Hands = false, Sticky = false, Snap = false, Grid = false, DragSelectable = false,
        CustomPDF = {PDFUrl = url, PDFPage = bookmark or 0},
        Transform = {posX = p[1], posY = p[2], posZ = p[3], rotX = pose.pitch or 0, rotY = pose.yaw, rotZ = 0,
            scaleX = scale, scaleY = 0.34 * scale, scaleZ = scale}
    }
end

function Sheets.page(tag, name, url, pose, bookmark)
    return spawnObjectData({data = Sheets.pageData(tag, name, url, pose, bookmark)})
end

-- Two factions can publish identical files. Keep the faction on the page
-- so a later edition still reaches the right reader after a reload.
local function spawnSheet(data, id)
    data.Memo = "dz:sheet:" .. id
    return spawnObjectData({data = data})
end

-- A slot owns both its pending request and its eventual physical page.
-- Replacing a preview never changes a faction choice or accepts a trade.
function Sheets.show(key, row, color, pose, changed)
    if Sheets.reading(key) and open[key].id == row.id then return end
    Sheets.close(key)
    local slot = {id = row.id, pose = pose}
    open[key] = slot
    local name = ((row.name .. "   /   " .. (row.variantName or "Original")):gsub("[%[%]<>%c]", ""))
    local function show(url)
        if open[key] ~= slot then return end
        if url then slot.page = spawnSheet(Sheets.pageData("dz:sheet:" .. key, name, url, pose), slot.id) end
        if slot.page then
            protect(key, slot.page)
        else
            open[key] = nil
            Tabletop.notify("Could not load the faction sheet for " .. name .. ". Try again later.", color)
        end
        if changed then changed(slot.page ~= nil) end
    end
    local draft = key == "draft" and draftUrl(row)
    if key == "draft" and not draft then return show(nil) end
    lookup(row.id, key, show, draft)
end

function Sheets.inspect(row, color, pose, changed)
    if open.draft and open.draft.id == row.id and Sheets.close("draft") then return changed(false) end
    Sheets.show("draft", row, color, pose, changed)
end

function Sheets.clear()
    open, requests = {}, {}
    for _, piece in ipairs(getObjects()) do
        if (piece.getGMNotes() or ""):match("^dz:sheet:") then piece.destruct() end
    end
end

-- Keep the open page while checking for a new edition. A failed request
-- must leave the saved copy usable, and closing it cancels any replacement.
local function restore(key, page)
    protect(key, page)
    local saved = page.getData()
    local pdf = saved.CustomPDF
    local id = (saved.Memo or ""):match("^dz:sheet:([a-z0-9]+)$")
        or pdf and (pdf.PDFUrl or ""):match("^https://dune%.zone/published/factions/([a-z0-9]+)/sheet%.pdf")
    local slot = {id = id, page = page}
    open[key] = slot
    lookup(id, key, function(url)
        if not url or open[key] ~= slot or page.isDestroyed() or not pdf or url == pdf.PDFUrl then return end
        local data = page.getData()
        data.GUID, data.CustomPDF.PDFUrl = nil, url
        local replacement = spawnSheet(data, id)
        if replacement then
            protect(key, replacement)
            slot.page = replacement
            page.destruct()
        end
    end)
end

function Sheets.restore()
    open, requests, resolved = {}, {}, {}
    for _, piece in ipairs(getObjects()) do
        local key = (piece.getGMNotes() or ""):match("^dz:sheet:(shield:%d+)$")
        if key then restore(key, piece) end
    end
end

return Sheets
