local PredictionView = {}
local root = "https://dune.zone/obj/prediction/"

local function ink(name)
    return root .. name .. ".png" .. mediaVersion
end

local function emblem(faction)
    local group, slug = (faction.emblemObj or ""):match("^/obj/(%a+)/([%w_%-]+)%.obj$")
    if group == "emblem" or group == "generic" then return ink(group .. "-" .. slug) end
    return Pieces.rounded(Pieces.image(faction.token))
end

-- Dune Zone's 900 × 1263 prediction face. Keep the 6px outline in the
-- sprite padding and centre the run of Advokat digits, including narrow 1s.
local advances = {86, 35, 65, 79, 78, 73, 80, 68, 83, 74}
local function digits(turn, draw)
    local text, width = tostring(turn), 0
    local function advance(n) return advances[tonumber(n)+1] + 6 end
    for n in text:gmatch("%d") do width = width + advance(n) end
    local scale = math.min(1, 420 / width)
    local x = -width/2
    for i, n in text:gmatch("()(%d)") do
        local size = advance(n)
        draw(i, n, (x + size/2)*scale, 170*scale)
        x = x + size
    end
end

local function assets(roster, row)
    -- Load the same assets for every answer. A URL must never disclose
    -- which player or number the owner has selected.
    local list = {}
    local function add(name, url) list[#list+1] = {name=name, url=url} end
    if row.front then add("predictionBase", Pieces.rounded(Pieces.image(row.front))) end
    for i, faction in ipairs(roster) do
        add("token" .. i, Pieces.rounded(Pieces.image(faction.token)))
        add("mark" .. i, emblem(faction))
    end
    for i = 0, 9 do add("digit" .. i, ink("digit-" .. i)) end
    return list
end

local function name(faction)
    local text = faction.name:match("^(.-) / ") or faction.name
    return (text:gsub("&", "&amp;"):gsub("<", "&lt;"):gsub(">", "&gt;"):gsub('"', "&quot;"))
end

local function turnImages(turn, scale)
    local images = {}
    digits(turn, function(i, n, x, size)
        images[i] = string.format(
            '<Image image="digit%s" position="%.2f %.2f 0" width="%.2f" height="%.2f" raycastTarget="false"/>',
            n, x*scale, 25*scale, size*scale, size*scale)
    end)
    return table.concat(images)
end

local function face(row, scale, printed)
    local art = not printed and row.front and string.format(
        '<Image image="predictionBase" width="%d" height="%d" raycastTarget="false"/>',
        900*scale, 1263*scale) or ""
    if not row.choice then return art end
    return art .. string.format(
        '<Image image="mark%d" position="0 %.2f 0" width="%.2f" height="%.2f" raycastTarget="false"/>',
        row.choice, 220*scale, 260*scale, 260*scale) .. turnImages(row.turn, scale)
end

-- TTS projects the card UI onto opposite sides of its local Z axis.
-- Only the owner sees the temporary copy above the face-down back.
function PredictionView.peek(card, roster, row)
    card.UI.setXml(string.format([[
<Panel visibility="%s" position="0 0 22" rotation="0 180 180" width="218" height="306" raycastTarget="false">
    %s
</Panel>]], row.owner, face(row, 218/900)), assets(roster, row))
end

function PredictionView.print(card, roster, row)
    card.UI.setXml('<Panel position="0 0 -22" rotation="0 0 180" width="218" height="306" raycastTarget="false">'
        .. face(row, 218/900, true) .. '</Panel>', assets(roster, row))
end

function PredictionView.show(roster, row, prefix, first)
    local cols = #roster <= 6 and 3 or 4
    local rows = math.ceil(#roster / cols)
    local pitch = rows > 3 and 46 or 56
    local height = math.max(340, 224 + rows*pitch)
    local buttons = {}
    for i, faction in ipairs(roster) do
        local line = math.floor((i-1)/cols)
        local length = math.min(cols, #roster - line*cols)
        local x = ((i-1)%cols - (length-1)/2) * (cols == 3 and 70 or 56)
        local y = 52 + ((rows-1)/2 - line)*pitch
        local size = pitch - (row.choice == i and 0 or 7)
        local color = row.choice and row.choice ~= i and "#A59989" or "#FFFFFF"
        buttons[i] = string.format([[
        <Button id="%spick%d" onClick="choosePrediction" position="%d %d 0" width="%d" height="%d"
            image="token%d" type="Simple" colors="%s|#FFFFFF|#DBBB87|#746B59" tooltip="%s"/>]],
            prefix, i, x, y, size, size, i, color, name(faction))
    end
    local label = row.choice and name(roster[row.choice]) or "Choose a faction"
    local xml = string.format([[
<Panel id="predictionPad" visibility="%s" width="516" height="%d" color="#B99157" raycastTarget="true">
    <Panel width="512" height="%d" color="#211C18">
        <Panel position="-132 0 0" width="204" height="286" raycastTarget="false">%s</Panel>
        <Panel position="114 0 0" width="232" height="%d">
            <Panel position="0 %d 0" width="232" height="1" color="#9B7849" raycastTarget="false"/>
            <Panel position="0 %d 0" width="186" height="34" color="#211C18">
                <Text width="184" height="34" fontSize="22" fontStyle="Bold" color="#F6CF8D">Winning faction</Text>
            </Panel>
            %s
            <Text position="0 %d 0" width="232" height="30" fontSize="18" resizeTextForBestFit="true"
                resizeTextMinSize="10" resizeTextMaxSize="18" color="#FFF0C9">%s</Text>
            <Panel position="0 %d 0" width="232" height="54" color="#161412">
                <Button id="%sminus" onClick="choosePrediction" position="-89 0 0" width="44" height="44"
                    colors="#49392C|#725434|#322720|#332923" textColor="#FFE1A8" fontSize="29">−</Button>
                <Text width="136" height="52" fontSize="24" fontStyle="Bold" color="#FFF0C9">Turn %d</Text>
                <Button id="%splus" onClick="choosePrediction" position="89 0 0" width="44" height="44"
                    colors="#49392C|#725434|#322720|#332923" textColor="#FFE1A8" fontSize="29">+</Button>
            </Panel>
            <Button id="%sconfirm" onClick="choosePrediction" position="0 %d 0" width="232" height="46"
                interactable="%s" colors="#EDBF73|#FFE3A6|#C69753|#8A7562" textColor="#241A11" fontSize="21" fontStyle="Bold">Lock prediction</Button>
        </Panel>
    </Panel>
</Panel>]], row.owner, height, height-4, face(row, 204/900), height-4, height/2-39, height/2-39,
        table.concat(buttons), 151-height/2, label, 99-height/2, prefix, row.turn, prefix, prefix,
        46-height/2, row.choice and "true" or "false")
    Prompt.mount(xml, first and {"predictionPad"}, first and assets(roster, row))
end

return PredictionView
