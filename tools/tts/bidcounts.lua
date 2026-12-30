local BidCounts = {}
local previous, catalogue, markup
local crests = {}

-- TTS serializes the whole token for getData(). Read it once per physical
-- crest. A replacement can keep the same seat and GUID after a reload.
local function front(seat, token)
    if not token then crests[seat] = nil; return end
    local entry = crests[seat]
    if not entry or entry.token ~= token then
        local image = token.getData().CustomImage
        local url, root = image and image.ImageURL, api .. "images/"
        entry = {token=token}
        local path = Pieces.jpgPath(url)
        if path:sub(1, #root) == root and path:sub(#root+1):match("^faction%-tokens/[%w_%-]+/token%.jpg$") then
            entry.url = Pieces.rounded(url)
        end
        crests[seat] = entry
    end
    return entry.url
end

-- The centre dial and the hand counts both show the front, even after a
-- player flips the physical token to sit out.
function BidCounts.assets(stations)
    local assets, faces = {}, {}
    for seat, station in pairs(stations) do
        local url = front(seat, station.faction)
        if url then
            local name = "bidCrest" .. seat
            assets[#assets+1] = {name=name, url=url}
            faces[tonumber(seat)] = name
        end
    end
    table.sort(assets, function(a,b) return a.name < b.name end)
    local urls = {}
    for i, asset in ipairs(assets) do urls[i] = asset.name .. "=" .. asset.url end
    return assets, faces, table.concat(urls, "\n")
end

-- The reserve tray owns this XML. One column to its right, directly below
-- the live lot, is a card-sized space with no physical tray or snap point.
local centre = 233
local function grid(count)
    local columns, diameter = 1, 0
    for n = 1, count do
        local fit = math.min(184 / n / 1.8, 212 / math.ceil(count / n) * .86)
        if fit > diameter then columns, diameter = n, fit end
    end
    local lines = math.ceil(count / columns)
    return columns, lines, math.floor(diameter), math.min(212 / lines, diameter * 1.4)
end

function BidCounts.inOrder(play)
    local rows, rank = {}, {}
    local ring = Storm.ring()
    for _, row in ipairs(play.tanks) do
        rows[#rows+1] = row
        rank[row.seat] = Storm.distance(row.seat, play.storm, play.count, ring)
    end
    table.sort(rows, function(a,b)
        if rank[a.seat] == rank[b.seat] then return a.seat < b.seat end
        return rank[a.seat] < rank[b.seat]
    end)
    return rows
end

local function tooltip(row, station)
    local name = row.name:gsub("[%[%]<>%c]", ""):gsub("&", "&amp;"):gsub('"', "&quot;")
    local count = station.limit and station.held .. "/" .. station.limit or tostring(station.held)
    local status = station.full and "   Full" or station.down and "   Sitting out" or ""
    return string.format('raycastTarget="true" tooltip="%s   %s%s" tooltipPosition="Above" tooltipBorderColor="#B99157" tooltipBackgroundColor="#211C18" tooltipTextColor="#FFE1A8"',
        name, count, status)
end

local function render(play, stations, faces)
    local rows = BidCounts.inOrder(play)
    local cols, lines, diameter, pitch = grid(#rows)
    -- XML skips the table lighting. Match the shaded tray alongside it.
    local xml = {string.format(
        '<Image image="bidCounts" position="%d 0 -105" width="224" height="310" color="#E5D9CC" raycastTarget="false"/>', centre)}
    local function text(id, value, x, y, width, height, size, color, action, kind)
        if kind and BidType.print(xml, x, y, width, size, color, value, kind, -110) then
            color = color .. "00"
        end
        xml[#xml+1] = string.format(
            '<Text id="%s" position="%.2f %.2f -109" width="%d" height="%d" fontSize="%d" fontStyle="Bold" alignment="MiddleCenter" color="%s" %s>%s</Text>',
            id, x, y, width, height, size, color, action, value)
    end
    for i, row in ipairs(rows) do
        local station = stations[tostring(row.seat)]
        local dim = station.down or station.full
        local line = math.floor((i-1)/cols)
        local cells = math.min(cols, #rows - line*cols)
        local x = centre + ((i-1)%cols - (cells-1)/2) * diameter * 1.8
        local y = 27 + ((lines-1)/2 - line) * pitch
        local crest, number = x-diameter*.31, x+diameter*.54
        local ink = dim and "#B5A68C" or "#FFF3D5"
        local face, hint = faces[row.seat], tooltip(row, station)
        if face then
            xml[#xml+1] = string.format(
                '<Image image="%s" position="%.2f %.2f -109" width="%d" height="%d" color="%s" %s/>',
                face, crest, y, diameter, diameter, dim and "#B0B0B0AA" or "#FFFFFF", hint)
        else
            local initials = row.name:gsub("[^%w]", ""):sub(1,2):upper()
            text("bidMark"..row.seat, initials, crest, y, diameter, diameter, diameter*.48, ink, hint)
        end
        text("bidHeld"..row.seat, tostring(station.held), number, y, math.floor(diameter*.59),
            diameter, diameter*.86, ink, hint, "price")
        if station.full then
            xml[#xml+1] = string.format(
                '<Panel id="bidFull%d" position="%.2f %.2f -109" width="%d" height="%d" color="#DBA965" raycastTarget="false"/>',
                row.seat, number, y-diameter*.45, diameter*.54, math.max(2, diameter*.065))
        end
    end
    text("bidHistoryOpen", "History", centre, -113, 184, 52, 29, "#FFD285",
        'raycastTarget="true" onClick="Global/bidHistory"', "action")
    return table.concat(xml)
end

function BidCounts.show(anchor, play, stations, hideCounts)
    local assets, faces, key
    if stations then assets, faces, key = BidCounts.assets(stations)
    else crests = {} end
    if not anchor or anchor.isDestroyed() then return assets, faces, key end
    if anchor ~= previous then previous, catalogue, markup = anchor, nil, nil end
    if not stations or not play.tanks or #play.tanks == 0 or hideCounts then
        if markup ~= "" then anchor.UI.setXml("") end
        markup = ""
        return assets, faces, key
    end
    local xml = render(play, stations, faces)
    if catalogue ~= key then
        local tray = BidType.assets(assets, {bidLetters.price, {bidLetters.action.History}})
        tray[#tray+1] = {name="bidCounts", url="https://dune.zone/obj/wells/counts.png" .. mediaVersion}
        anchor.UI.setXml(xml, tray)
    elseif xml ~= markup then
        anchor.UI.setXml(xml)
    end
    catalogue, markup = key, xml
    return assets, faces, key
end

return BidCounts
