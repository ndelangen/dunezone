-- TTS rebuilds global XML asynchronously. A new seat or setup phase can
-- replace the whole panel before an earlier show or hide has finished.
local Prompt = {}
local current = {}

function Prompt.available() return not next(current) end
function Prompt.owns(id) return current[id] ~= nil end

local function bidPanel(id)
    return id == "bidPayment" or id:match("^bidOptions_") or id:match("^bidJournal_")
end

-- Another phase can replace the global XML without going through Prompt.
local function mounted(id)
    if not bidPanel(id) or not UI.getXml then return true end
    local xml = UI.getXml()
    return not xml or xml:find('id="' .. id .. '"', 1, true)
end

function Prompt.mount(xml, ids, assets)
    local ticket, entering = {}, {}
    -- One bidder's action redraws everyone's panels. Keep visible ones steady
    -- and carry pending entrances over if the previous XML was still loading.
    if ids and UI.show then
        for _, id in ipairs(ids) do
            if not bidPanel(id) or current[id] ~= "visible" then entering[id] = true end
        end
    end
    current = ticket
    local animated = xml:gsub('<Panel id="([^"]+)"', function(id)
        local start = ' animationDuration="0.11"'
        if entering[id] then
            ticket[id] = "pending"
            start = bidPanel(id) and ' active="false" showAnimation="FadeIn" animationDuration="0.16"'
                or ' active="false" showAnimation="Grow" animationDuration="0.22"'
        else
            ticket[id] = "visible"
        end
        return '<Panel id="' .. id .. '" hideAnimation="FadeOut"' .. start
    end)
    if assets then UI.setXml(animated, assets) else UI.setXml(animated) end
    if not next(entering) then return end
    Wait.frames(function()
        Wait.condition(function()
            if ticket ~= current then return end
            for _, id in ipairs(ids) do
                if ticket[id] == "pending" and mounted(id) then
                    ticket[id] = "visible"
                    UI.show(id)
                end
            end
        end, function() return ticket ~= current or not UI.loading end)
    end, 1)
end

function Prompt.clear()
    current = {}
    UI.setXml("", {})
end

function Prompt.dismiss(id, last)
    if not current[id] then return false end
    if not mounted(id) then
        current[id] = nil
        return false
    end
    if not UI.hide or UI.loading then
        if last then Prompt.clear() end
        return last
    end
    local ticket = current
    ticket[id] = nil
    UI.setAttribute(id, "animationDuration", bidPanel(id) and "0.09" or "0.11")
    UI.hide(id)
    if last then
        Wait.time(function()
            if current == ticket and mounted(id) then Prompt.clear() end
        end, 0.15)
    end
    return true
end

return Prompt
