local BidJournal = {}
local active, lastXml, payment
local mounted = {}
local viewers, settings = {}, {}
local pageSize = 9

-- A shared dial action can open a private prompt. A replacement player at
-- that seat must start a fresh prompt, even if the lot is still current.
function BidJournal.viewer(color)
    if not Tabletop.participating(color) then return end
    return Player[color].steam_id or true
end

local function journal(play)
    local names, rows = {}, {}
    for _, faction in ipairs(play.tanks or {}) do
        names[faction.seat] = faction.name:gsub("[%[%]<>%c]", ""):gsub("&", "&amp;")
    end
    local auction = play.auction
    if auction.lotStep ~= play.phaseStep then return rows, "No bids yet" end
    for _, lot in ipairs(auction.history or {}) do
        local function add(seat, action, color)
            rows[#rows+1] = {lot.number, names[seat] or "", action, color}
        end
        if lot.opener then add(lot.opener, "Opened", "#F6CF8D") end
        local peek = 1
        local function peeksAfter(count)
            while lot.peeks and lot.peeks[peek] and (lot.peekAfter and lot.peekAfter[peek] or 0) <= count do
                add(lot.peeks[peek], "Peeked", "#C5B8A0")
                peek = peek + 1
            end
        end
        peeksAfter(0)
        for i, event in ipairs(lot.events) do
            local action = event.timeout and "Timed out" or "Passed"
            if event.kind == "bid" then
                action = "Bid " .. event.amount .. (event.timeout and " at timeout" or "")
            elseif event.kind == "back" then action = "Turn restored"
            elseif event.kind == "skip" then action = "Skipped"
            end
            add(event.seat, action)
            peeksAfter(i)
        end
        if lot.winner then add(lot.winner, "Won for " .. lot.amount, "#F6CF8D")
        elseif lot.unsold then add(nil, "No sale") end
        if lot.restarted then add(nil, "Restarted")
        elseif lot.interrupted then add(nil, "Interrupted") end
    end
    local bid = play.bidder
    local summary = "No bids yet"
    if bid and bid.lot and bid.lot == auction.current then
        if bid.high then
            summary = names[bid.high] .. (bid.turn and " leads with " or " won for ") .. bid.amount .. " spice"
        end
        if bid.turn then summary = summary .. "    /    " .. names[bid.turn] .. " to bid" end
    elseif #rows > 0 then summary = "No active lot" end
    return rows, summary
end

-- A viewer browsing earlier bids stays on the same page. Other players
-- can follow the live auction or close their own copy independently.
local function panel(color, view, rows, summary)
    local last = math.min(view.last or #rows, #rows)
    local first = math.max(1, last - pageSize + 1)
    local xml = BidPanel.frame("bidJournal_" .. color, color, 458, 484, true)
    xml[#xml+1] = [[
        <Panel position="0 157 0" width="402" height="1" color="#9B7849" />
        <Panel position="0 -166 0" width="402" height="1" color="#9B7849" />
]]
    local function text(x, y, w, size, value, ink, align)
        xml[#xml+1] = string.format([[
        <Text position="%d %d 0" width="%d" height="32" fontSize="%d" color="%s" alignment="%s"
            resizeTextForBestFit="true" resizeTextMinSize="10" resizeTextMaxSize="%d" raycastTarget="false">%s</Text>
]], x, y, w, size, ink or "#FFF0D3", align or "MiddleLeft", size, value)
    end
    local function button(action, label, x, y)
        xml[#xml+1] = string.format([[
        <Button id="journal_%s_%s" onClick="bidHistory" position="%d %d 0" width="90" height="34"
            colors="#49392C|#725434|#322720|#332923" textColor="#FFE1A8" fontSize="17">%s</Button>
]], color, action, x, y, label)
    end
    text(-74, 202, 254, 24, "Bid history", "#F6CF8D")
    button("close", "Close", 156, 200)
    text(0, 174, 402, 16, summary)
    local function line(y, lot, faction, action, ink, heading)
        text(-178, y, 42, 16, lot, "#C5B8A0", "MiddleCenter")
        text(-47, y, 188, 17, faction, heading and ink or nil)
        text(126, y, 144, 17, action, ink, "MiddleRight")
    end
    line(137, "Lot", "Faction", "Action", "#C5B8A0", true)
    for i = first, last do
        local y = 105 - 31*(i-first)
        if (i-first)%2 == 0 then
            xml[#xml+1] = string.format('<Panel position="0 %d 0" width="402" height="31" color="#181512" />', y)
        end
        local row = rows[i]
        line(y, row[1], row[2], row[3], row[4])
    end
    view.older = first > 1 and first-1 or nil
    view.newer = last + pageSize < #rows and last + pageSize or nil
    if view.older then button("older", "Older", -156, -196) end
    if last < #rows then button("newer", "Newer", 156, -196) end
    if last > 0 then
        text(0, -196, 194, 16, first .. " - " .. last .. " of " .. #rows, "#DDC9A9", "MiddleCenter")
    end
    return BidPanel.finish(xml)
end

local function draw(redraw)
    local xml, ids = {}, {}
    if active and next(viewers) then
        local rows, summary = journal(active)
        for color, view in pairs(viewers) do
            if view.player == BidJournal.viewer(color) then
                ids[#ids+1] = "bidJournal_" .. color
                xml[#xml+1] = panel(color, view, rows, summary)
            else
                viewers[color] = nil
            end
        end
    end
    if payment then
        ids[#ids+1] = "bidPayment"
        xml[#xml+1] = payment.xml
    end
    for color, view in pairs(settings) do
        if view.valid(active) then
            ids[#ids+1] = view.id
            xml[#xml+1] = view.xml
        else
            settings[color] = nil
        end
    end
    local content, panels = table.concat(xml), {}
    local unchanged = not redraw
    for i, id in ipairs(ids) do
        panels[id] = xml[i]
        if mounted[id] ~= xml[i] then unchanged = false end
    end
    -- Dismissing a private panel must not replay another seat's entrance.
    if unchanged and next(mounted) then
        local closing = {}
        for id in pairs(mounted) do
            if not panels[id] then closing[#closing+1] = id end
        end
        for i, id in ipairs(closing) do
            if not Prompt.dismiss(id, #ids == 0 and i == #closing) then unchanged = false end
        end
        if unchanged then
            mounted, lastXml = panels, content ~= "" and content or nil
            return
        end
    end
    mounted = panels
    if content == "" then
        -- A phase change may already have opened another prompt.
        if lastXml then
            local current = UI.getXml and UI.getXml() or lastXml
            if current:find("bidJournal_", 1, true) or current:find("bidPayment", 1, true)
                or current:find("bidOptions_", 1, true) then Prompt.clear() end
        end
        lastXml = nil
    elseif redraw or content ~= lastXml then
        Prompt.mount(content, ids, payment and payment.assets)
        lastXml = content
    end
end

-- History, settings and payment share TTS's one global XML document.
function BidJournal.options(color, view)
    settings[color] = view
    draw()
end

function BidJournal.takeOption(play, color, id)
    local view = settings[color]
    if not view or not view.actions[id] then return end
    settings[color] = nil
    draw()
    if active == play and view.valid(play) then return view.actions[id] end
end

function BidJournal.update(play, stations, picker)
    local current = stations and play or nil
    if current ~= active then
        viewers, settings, active = {}, {}, current
        -- A save can include the player's prompt without its live callbacks.
        if current and UI.getXml then lastXml = UI.getXml() end
    end
    payment = picker
    draw()
end

function BidJournal.changed(color)
    if not next(viewers) and not next(settings) and not payment then return end
    if color then viewers[color], settings[color], payment = nil, nil, nil end
    -- Hotseat resolves visibility after the turn callback.
    Wait.frames(function() draw(true) end, 2)
end

function BidJournal.click(play, color, id)
    if active ~= play or not id then return end
    local player = BidJournal.viewer(color)
    if not player then return end
    if id == "bidHistoryOpen" then
        viewers[color] = {player=player}
    else
        local view = viewers[color]
        if not view or view.player ~= player then return end
        local action = id:match("^journal_" .. color .. "_(%a+)$")
        if action == "close" then viewers[color] = nil
        elseif action == "older" and view.older then view.last = view.older
        elseif action == "newer" then view.last = view.newer end
    end
    draw()
end

return BidJournal
