local BidPanel = {}

-- The outer panel catches clicks without changing the light on the map.
-- History stays beside the dial so the player can still bid while reading.
function BidPanel.frame(id, color, width, height, side)
    local placement = side and string.format('rectAlignment="MiddleRight" offsetXY="-18 0" width="%d" height="%d"', width, height)
        or 'rectAlignment="MiddleCenter" width="100%" height="100%"'
    local xml = {string.format([[
<Panel id="%s" visibility="%s" %s color="#00000000" raycastTarget="true">
    <Panel width="%d" height="%d" color="#201A15">
]], id, color, placement, width, height)}
    local function mark(x, y, w, h, ink, angle)
        xml[#xml+1] = string.format([[
        <Panel position="%d %d 0" width="%d" height="%d" rotation="0 0 %d" color="%s" raycastTarget="false"/>
]], x, y, w, h, angle or 0, ink)
    end
    mark(0, 0, width-4, height-4, "#C6A16B")
    mark(0, 0, width-8, height-8, "#171514")
    mark(0, 0, width-16, height-16, "#6E5536")
    mark(0, 0, width-18, height-18, "#191716")
    for _, sign in ipairs({-1, 1}) do
        local y = sign*(height/2-8)
        for _, edge in ipairs({-1, 1}) do
            local x = edge*(width/2-8)
            mark(x-edge*13, y, 26, 2, "#DEB77A")
            mark(x, y-sign*13, 2, 26, "#DEB77A")
            mark(x, y, 6, 6, "#F2CE91", 45)
            mark(edge*13, y, 4, 4, "#C6A16B", 45)
        end
        mark(0, y, 9, 9, "#DDB574", 45)
        mark(0, y, 5, 5, "#241D17", 45)
    end
    return xml
end

function BidPanel.heading(xml, width, y, label, size)
    local gap = size == 21 and 78 or 114
    local span = width/2 - gap - 32
    for _, sign in ipairs({-1, 1}) do
        xml[#xml+1] = string.format([[
        <Panel position="%d %d 0" width="%d" height="1" color="#85643F" raycastTarget="false"/>
        <Panel position="%d %d 0" width="6" height="6" rotation="0 0 45" color="#D9B477" raycastTarget="false"/>
]], sign*(gap+span/2), y, span, sign*gap, y)
    end
    xml[#xml+1] = string.format([[
        <Text position="0 %d 0" width="%d" height="38" fontSize="%d" fontStyle="Bold"
            resizeTextForBestFit="true" resizeTextMinSize="10" resizeTextMaxSize="%d"
            color="#F6CF8D" raycastTarget="false">%s</Text>
]], y, 2*gap-10, size, size, label)
end

function BidPanel.finish(xml)
    xml[#xml+1] = "</Panel></Panel>"
    return table.concat(xml)
end

return BidPanel
