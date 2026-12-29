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
        if url and url:sub(1, #root) == root and url:sub(#root+1):match("^faction%-tokens/[%w_%-]+/token%.png") then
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

-- Match HandCountsScene. Fit the largest 1.75:1 cells below the two left
-- wells and centre a short final row.
local function grid(count)
    local columns, size = 1, 0
    for n = 1, count do
        local fit = math.min(336 / n / 1.75, 260 / math.ceil(count / n))
        if fit > size then columns, size = n, fit end
    end
    return columns, math.min(90, size)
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
    local xml, rows = {}, BidCounts.inOrder(play)
    local cols, step = grid(#rows)
    local diameter = math.floor(step * 0.8)
    local function text(id, value, x, y, width, size, color, action)
        xml[#xml+1] = string.format(
            '<Text id="%s" position="%.1f %.1f -109" width="%d" height="%d" fontSize="%d" fontStyle="Bold" alignment="MiddleCenter" color="%s" %s>%s</Text>',
            id, x, y, width, id == "bidHistoryOpen" and 48 or step, size, color, action or 'raycastTarget="false"', value)
    end
    for i, row in ipairs(rows) do
        local station = stations[tostring(row.seat)]
        local dim = station.down or station.full
        local line = math.floor((i-1)/cols)
        local cells = math.min(cols, #rows - line*cols)
        local x = 117 + ((i-1)%cols - (cells-1)/2) * step * 1.75
        local y = -183 - (line+0.5) * step
        local gold = dim and "#B5A68C" or "#F8C574"
        local face = faces[row.seat]
        local hint = tooltip(row, station)
        if face then
            xml[#xml+1] = string.format(
                '<Image image="%s" position="%.1f %.1f -109" width="%d" height="%d" color="%s" %s/>',
                face, x-step*0.385, y, diameter, diameter, dim and "#B0B0B0AA" or "#FFFFFF", hint)
        else
            local initials = row.name:gsub("[^%w]", ""):sub(1,2):upper()
            text("bidMark"..row.seat, initials, x-step*0.385, y, diameter, step*0.42, gold, hint)
        end
        local held = tostring(station.held)
        text("bidHeld"..row.seat, held, x+step*0.44, y, step*0.75, math.min(diameter, step*1.1/#held), gold)
        if station.full then
            xml[#xml+1] = string.format(
                '<Panel id="bidFull%d" position="%.1f %.1f -109" width="%d" height="%d" color="#DBA965" raycastTarget="false"/>',
                row.seat, x+step*0.44, y-step*0.40, step*0.54, math.max(3, step*0.055))
        end
    end
    text("bidHistoryOpen", "History", 117, -215-math.ceil(#rows/cols)*step, 162, 30, "#F8C574",
        'raycastTarget="true" onClick="Global/bidHistory"')
    return table.concat(xml)
end

function BidCounts.show(anchor, play, stations, hideCounts)
    local assets, faces, key
    if stations then assets, faces, key = BidCounts.assets(stations)
    else crests = {} end
    if not anchor or anchor.isDestroyed() then return assets, faces, key end
    if anchor ~= previous then previous, catalogue, markup = anchor, nil, nil end
    if not stations or not play.tanks or hideCounts then
        if markup ~= "" then anchor.UI.setXml("") end
        markup = ""
        return assets, faces, key
    end
    local xml = render(play, stations, faces)
    if catalogue ~= key then
        anchor.UI.setXml(xml, assets)
    elseif xml ~= markup then
        anchor.UI.setXml(xml)
    end
    catalogue, markup = key, xml
    return assets, faces, key
end

return BidCounts
