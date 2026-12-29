local BidType = {}
local root = "https://dune.zone/obj/bidtype/"

function BidType.assets(crests)
    local assets = {}
    for _, asset in ipairs(crests) do assets[#assets+1] = asset end
    for _, set in pairs(bidLetters) do
        for _, mark in pairs(set) do
            assets[#assets+1] = {name="dzBid" .. mark.image, url=root .. mark.image .. ".png" .. mediaVersion}
        end
    end
    return assets
end

-- Keep the real XML label underneath the artwork for native hit testing
-- and for names outside the printed alphabet.
function BidType.print(xml, x, y, width, size, color, value, kind)
    local set = bidLetters[kind]
    if not set then return false end
    local run, advance = {}, 0
    local function add(mark)
        run[#run+1] = {mark=mark, centre=advance+mark.ratio/2}
        advance = advance + mark.ratio + .08
    end
    if kind == "action" then
        if not set[value] then return false end
        add(set[value])
    else
        for char in value:upper():gmatch(".") do
            if char == " " then advance = advance + .33
            elseif set[char] then add(set[char])
            else return false end
        end
    end
    if #run == 0 then return false end
    advance = advance - .08
    local height = math.min(size*(kind == "title" and .90 or .75), width/advance)
    for _, glyph in ipairs(run) do
        local offset = (glyph.centre - advance/2) * height
        xml[#xml+1] = string.format(
            '<Image image="dzBid%s" position="%.2f %d -1018" width="%.2f" height="%.2f" color="%s" raycastTarget="false"/>',
            glyph.mark.image, x+offset, y, glyph.mark.ratio*height, height, color)
    end
    return true
end

return BidType
