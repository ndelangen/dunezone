-- One crest per family. Its place in the upper row depends on the draw,
-- never on the search text or the page of alternatives below it.
local DraftLayout = {focusZ = -4.5, searchZ = 2.85, drawZ = 7.65, pageSize = 52, sideX = 21.85, sideZ = -1.6, sheetScale = 3}
local width = 31.7
DraftLayout.searchX, DraftLayout.switchX, DraftLayout.switchInk = -4.25, 5.15, "#C3CCD0"
DraftLayout.controlY = .53

local function centre(i, count, columns, pitch)
    local line = math.floor((i-1)/columns)
    local n = math.min(columns, count - line*columns)
    return ((i-1)%columns - (n-1)/2)*pitch, line
end

function DraftLayout.plan(s)
    local page = s.pages[s.page]
    local plan = {byKey = {}, targets = {}, count = 0}
    local function place(family, key, x, z, diameter)
        local tile = {family=family, key=key, x=x, z=z, diameter=diameter}
        plan.byKey[key] = tile
        plan.targets[#plan.targets+1] = tile
        return tile
    end
    local offPage, before = 0, 0
    for _, family in ipairs(s.families) do
        if family.enabled then
            plan.count = plan.count + 1
            if family.page ~= s.page then
                offPage = offPage + 1
                if family.page and family.page < s.page then before = before + 1 end
            end
        end
    end

    -- Bound the extra models in very large catalogues. A chosen family on
    -- this page always has a place, even when there are over 64 other picks.
    local first = math.max(0, math.min(offPage - 64, before - 24))
    local n = plan.count - math.max(0, offPage - 64)
    local rows = math.max(1, math.ceil(n / 16))
    local columns = math.max(1, math.ceil(n / rows))
    local pitch = math.min(4.32, width / columns, 5.2 / rows)
    local diameter = math.min(3.5, pitch * .86)
    local index, hidden = 0, 0
    for _, family in ipairs(s.families) do
        if family.enabled then
            local here = family.page == s.page
            if not here then hidden = hidden + 1 end
            if here or (hidden > first and hidden <= first + 64) then
                index = index + 1
                local x, line = centre(index, n, columns, pitch)
                local z = DraftLayout.drawZ + ((rows-1)/2-line) * pitch
                local key = here and "crest:" .. family.slot or "pool:" .. family.rows[1].id
                local tile = place(family, key, x, z, diameter)
                tile.offPage = not here
                if n <= 16 then tile.name = index end
            end
        end
    end
    plan.shown = index

    local choices = {}
    for _, family in ipairs(page) do
        if not family.enabled then choices[#choices+1] = family end
    end
    local total = #choices
    plan.choices = total
    local across = math.max(1, math.min(total, math.max(10, math.ceil(total/4))))
    local step = math.min(total <= 8 and 5.4 or 3.27, width / across)
    local height = 3.26
    for i, family in ipairs(choices) do
        local x, line = centre(i, total, across, step)
        local z = total <= 8 and -1.25 or -0.5 - line * height
        local size = math.min(total <= 8 and 3.9 or 2.78, step * .85)
        if s.search ~= "" and #page == 1 then z, size = DraftLayout.focusZ, 6.24 end
        place(family, "crest:" .. family.slot, x, z, size)
    end
    local variants = s.search ~= "" and s.matches == 1 and #s.pages[1][1].rows > 1
    if variants or #s.pages > 1 then
        plan.arrowX, plan.arrowZ = variants and 5 or 16.25, variants and DraftLayout.focusZ or DraftLayout.searchZ
        for _, side in ipairs({-1, 1}) do
            plan.targets[#plan.targets+1] = {x=side*plan.arrowX, z=plan.arrowZ, diameter=1.75}
        end
    end
    return plan
end

function DraftLayout.clearOfResults(object, plan)
    local p, radius = object.getPosition(), object.getScale().x
    for _, tile in ipairs(plan.targets) do
        if (tile.x-p.x)^2 + (tile.z-p.z)^2 < (radius + tile.diameter/2 + 0.1)^2 then return false end
    end
    return true
end

-- TTS draws the editable text on top of a round-ended vector stroke.
-- The magnifying glass and the switch remain sharp at any zoom.
function DraftLayout.field(o, search)
    local ink = Pieces.tint("#19202A")
    local lines = {{points={{-4.2,1.18,0},{4.2,1.18,0}}, thickness=1.2, color=Pieces.tint("#FAF9F5")}}
    local lens = {}
    for i = 0, 24 do
        local a = i * math.pi / 12
        lens[#lens+1] = {-4 + .21*math.cos(a),1.205,.05 + .21*math.sin(a)}
    end
    lines[#lines+1] = {points=lens, color=ink, thickness=.074}
    lines[#lines+1] = {points={{-3.86,1.21,-.09},{-3.66,1.21,-.29}}, color=ink, thickness=.084}
    local grey = Pieces.tint(DraftLayout.switchInk)
    local switch = DraftLayout.switchX - DraftLayout.searchX
    for _, side in ipairs({-1, 1}) do
        local x = switch + side * 3.48
        lines[#lines+1] = {
            points={{x,1.215,.185}, {x-side*.185,1.215,0}, {x,1.215,-.185}},
            thickness=.074, color=grey
        }
    end
    o.setVectorLines(lines)
    -- Only the invisible support is locked. The native controls must receive clicks.
    o.interactable = true
    o.createInput({
        input_function="searchFactions", function_owner=Global, label="Search all factions", value=search,
        position={.1,1.22,-.1}, rotation={0,180,0}, scale={2.15,2.15,2.15}, alignment=3,
        width=1570, height=222, font_size=155, validation=1, tab=0,
        color={1,1,1,0}, font_color=ink, tooltip="Search every faction and variant. Clear to return."
    })
    o.createButton({
        click_function="toggleFactions", function_owner=Global, label="", tooltip="",
        -- Classic button X runs opposite to the vector stroke on this support.
        position={-switch,1.255,0}, rotation={0,180,0}, width=3700, height=585, font_size=1,
        color={0,0,0,0},
        hover_color={.77,.8,.82,.16}, press_color={.77,.8,.82,.3}
    })
end

return DraftLayout
