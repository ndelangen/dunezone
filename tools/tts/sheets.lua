local Sheets = {}
local open, requests = {}, {}

-- TTS caches a book by URL. Check the publisher's current PDF revision when
-- reopening a sheet. Readers asking at the same time share one HEAD request.
local function lookup(id, key, done)
    if type(id) ~= "string" or #id ~= 32 or not id:match("^[a-z0-9]+$") then return done(nil) end
    local request = requests[id]
    if request then
        request[key] = done
        return
    end
    request = {[key] = done}
    requests[id] = request
    local url = "https://dune.zone/published/factions/" .. id .. "/sheet.pdf"
    WebRequest.head(url, function(response)
        if requests[id] ~= request then return end
        requests[id] = nil
        local href
        if not response.is_error and response.response_code == 200 then
            local mime = response.getResponseHeader and response.getResponseHeader("Content-Type")
            if not mime or mime == "" or mime:lower():match("^application/pdf") then
                local etag = response.getResponseHeader and response.getResponseHeader("ETag") or ""
                local version = etag:match('^"([%x%-]+)"$')
                href = version and (url .. "?v=" .. version) or url
            end
        end
        for _, fn in pairs(request) do fn(href) end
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
    if slot.page then
        if slot.page.isDestroyed() then return false end
        slot.page.destruct()
    end
    return true
end

function Sheets.page(tag, name, url, pose, bookmark)
    local p, scale = pose.at, pose.scale
    return spawnObjectData({data = {
        Name = "Custom_PDF", Nickname = name, GMNotes = tag,
        Locked = true, Hands = false, Sticky = false, Snap = false, Grid = false, DragSelectable = false,
        CustomPDF = {PDFUrl = url, PDFPage = bookmark or 0},
        Transform = {posX = p[1], posY = p[2], posZ = p[3], rotX = pose.pitch or 0, rotY = pose.yaw, rotZ = 0,
            scaleX = scale, scaleY = 0.34 * scale, scaleZ = scale}
    }})
end

-- A slot owns both its pending request and its eventual physical page.
-- Replacing a preview never changes a faction choice or accepts a trade.
function Sheets.show(key, row, color, pose, changed)
    if Sheets.reading(key) and open[key].id == row.id then return end
    Sheets.close(key)
    local slot = {id = row.id, pose = pose}
    open[key] = slot
    local name = ((row.name .. "   /   " .. (row.variantName or "Original")):gsub("[%[%]<>%c]", ""))
    lookup(row.id, key, function(url)
        if open[key] ~= slot then return end
        if url then slot.page = Sheets.page("dz:sheet:" .. key, name, url, pose) end
        if slot.page then
            protect(key, slot.page)
        else
            open[key] = nil
            Tabletop.notify("Could not load the faction sheet for " .. name .. ". Try again later.", color)
        end
        if changed then changed(slot.page ~= nil) end
    end)
end

function Sheets.compare(key, row, color, at, changed)
    if open[key] and open[key].id == row.id and Sheets.close(key) then return changed(false) end
    changed(nil)
    Sheets.show(key, row, color, {at = at, yaw = 180, scale = 1}, changed)
end

-- A filter can move the comparison spots while the PDF request is pending.
function Sheets.moveComparison(key, at)
    local slot = open[key]
    if not slot then return end
    slot.pose.at = at
    if slot.page and not slot.page.isDestroyed() then slot.page.setPosition(at) end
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
    local pdf = page.getData().CustomPDF
    local id = pdf and (pdf.PDFUrl or ""):match("^https://dune%.zone/published/factions/([a-z0-9]+)/sheet%.pdf")
    local slot = {id = id, page = page}
    open[key] = slot
    lookup(id, key, function(url)
        if not url or open[key] ~= slot or page.isDestroyed() or url == pdf.PDFUrl then return end
        local data = page.getData()
        data.GUID, data.CustomPDF.PDFUrl = nil, url
        local replacement = spawnObjectData({data = data})
        if replacement then
            protect(key, replacement)
            slot.page = replacement
            page.destruct()
        end
    end)
end

function Sheets.restore()
    open, requests = {}, {}
    for _, piece in ipairs(getObjects()) do
        local key = (piece.getGMNotes() or ""):match("^dz:sheet:(shield:%d+)$")
        if key then restore(key, piece) end
    end
end

return Sheets
