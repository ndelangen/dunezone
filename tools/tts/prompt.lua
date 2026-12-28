-- TTS rebuilds global XML asynchronously. A new seat or setup phase can
-- replace the whole panel before an earlier show or hide has finished.
local Prompt = {}
local current = {}

function Prompt.mount(xml, ids, assets)
    local ticket = {}
    current = ticket
    local entering = ids and UI.show
    local animated = xml:gsub('<Panel id="([^"]+)"', function(id)
        ticket[id] = true
        local start = entering and ' active="false" showAnimation="Grow" animationDuration="0.22"' or ' animationDuration="0.11"'
        return '<Panel id="' .. id .. '" hideAnimation="FadeOut"' .. start
    end)
    if assets then UI.setXml(animated, assets) else UI.setXml(animated) end
    if not entering then return end
    Wait.frames(function()
        Wait.condition(function()
            if ticket ~= current then return end
            for _, id in ipairs(ids) do
                if ticket[id] then UI.show(id) end
            end
        end, function() return ticket ~= current or not UI.loading end)
    end, 1)
end

function Prompt.clear()
    current = {}
    UI.setXml("", {})
end

function Prompt.dismiss(id, last)
    if not UI.hide or UI.loading then
        if last then Prompt.clear() end
        return last
    end
    local ticket = current
    ticket[id] = nil
    UI.setAttribute(id, "animationDuration", "0.11")
    UI.hide(id)
    if last then
        Wait.time(function()
            if current == ticket then Prompt.clear() end
        end, 0.15)
    end
    return true
end

return Prompt
