local Lettering = {}
local fontRoot = "https://dune.zone/obj/copperplate/"
local tracking = 5
local function measure(text)
    local width = 0
    for ch in text:gmatch(".") do
        if not letters[ch] then return nil end
        width = width + letters[ch] + tracking
    end
    return width - tracking
end

-- Choose the fewest lines that fit, balancing long and short words on the same baseline grid.
local function wrap(text, limit)
    local width = measure(text)
    if not width then return nil end
    local best, longest = {text}, width
    local function consider(rows)
        local span = 0
        for _, row in ipairs(rows) do span = math.max(span, measure(row)) end
        if span < longest then best, longest = rows, span end
    end
    if longest > limit then
        for at in text:gmatch("() ") do consider({text:sub(1, at-1), text:sub(at+1)}) end
    end
    if longest > limit then
        for at in text:gmatch("() ") do
            for second in text:gmatch("() ") do
                if second > at then consider({text:sub(1,at-1), text:sub(at+1,second-1), text:sub(second+1)}) end
            end
        end
    end
    return best, longest
end

-- A single palette supplies ink and outline to every glyph. No label images are downloaded.
local function compose(label, children, height, em)
    local text = label.name:upper():gsub("%s+", " "):gsub("’", "'")
    local limit = em and label.width or math.min(3.12, label.width or 2.64)
    local target = em or 0.00385
    local palette = em and "https://dune.zone/obj/books/foil.png" or fontRoot .. "ink.png"
    local rows, width = wrap(text, limit / target)
    if em and rows and #rows > 2 then
        rows, width = wrap(text, limit / 0.0044)
        if rows and #rows > 2 then return false end
    end
    if not rows then return false end
    local scale = math.min(target, limit / math.max(width, 1))
    if em and scale < 0.004 then return false end
    for i, row in ipairs(rows) do
        local x = (label.x - 0.5) * 30 - measure(row) * scale / 2
        local z = (0.5 - label.y) * 30 + ((#rows + 1) / 2 - i) * 94 * scale
        for ch in row:gmatch(".") do
            if ch ~= " " then
                children[#children+1] = {
                    Name = "Custom_Model", Locked = true, Tooltip = false, DragSelectable = false,
                    Hands = false, Sticky = false, Grid = false, Snap = false,
                    CustomMesh = {MeshURL = fontRoot .. ch:byte() .. ".obj" .. mediaVersion, DiffuseURL = palette .. mediaVersion,
                        ColliderURL = fontRoot .. "collider.obj" .. mediaVersion, MaterialIndex = 3, TypeIndex = 4,
                        Convex = false, CastShadows = false,
                        CustomShader = {SpecularIntensity = 0, FresnelStrength = 0, SpecularSharpness = 1}},
                    Transform = {posX = x, posY = height, posZ = z, rotX = 0, rotY = 0, rotZ = 0,
                        scaleX = scale, scaleY = 0.005, scaleZ = scale}
                }
            end
            x = x + (letters[ch] + tracking) * scale
        end
    end
    return true
end

-- Keep the parent below the felt so only the gold faces of the glyphs show.
-- Unavailable characters and long titles go through TTS's native text instead.
function Lettering.caption(text, width, em, x, z)
    local children = {}
    local label = {name = text, x = 0.5, y = 0.5, width = width}
    if #text > 56 or not compose(label, children, 1.12, em) or #children == 0 then return end
    return {
        Name = "BlockSquare", Locked = true, Tooltip = false, DragSelectable = false,
        Hands = false, Sticky = false, ChildObjects = children,
        ColorDiffuse = {r = 0, g = 0, b = 0, a = 0},
        Transform = {posX = x, posY = -0.59, posZ = z, rotX = 0, rotY = 0, rotZ = 0,
            scaleX = 1, scaleY = 1, scaleZ = 1},
    }
end

function Lettering.start(play)
    local existing = {}
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes() or ""
        if tag:match("^dz:terrain:%d+$") then piece.tooltip = play.hideNames == true end
        local id = tag:match("^dz:letters:(%d+)$")
        if id then existing[tonumber(id)] = piece end
    end
    local y = play.hideNames and -3 or -0.5
    local children, batch = {}, 0
    local function add()
        batch = batch + 1
        local piece = existing[batch]
        if piece then
            piece.setPosition({0, y, 0})
        else
            piece = spawnObjectData({data = {
                Name = "BlockSquare", Locked = true, Tooltip = false, Sticky = false, DragSelectable = false,
                GMNotes = "dz:letters:" .. batch, ChildObjects = children,
                Transform = {posX = 0, posY = y, posZ = 0, rotX = 0, rotY = 0, rotZ = 0,
                    scaleX = 1, scaleY = 1, scaleZ = 1}
            }})
        end
        piece.interactable = false
        children = {}
    end
    for i, label in ipairs(play.labels) do
        local height = 0.5 + (label.polar and Pieces.board.polarLettering or Pieces.board.lettering)
        if not compose(label, children, height) then
            -- TTS text preserves a homebrew script outside the embedded alphabet.
            local safe = label.name:gsub("&", "&amp;"):gsub("<", "&lt;"):gsub(">", "&gt;")
            children[#children+1] = {
                Name = "3DText", Locked = true, Tooltip = false, Hands = false,
                Text = {Text = safe, fontSize = 23, colorstate = Pieces.tint("#210F05")},
                Transform = {posX = (label.x - 0.5) * 30, posY = height, posZ = (0.5 - label.y) * 30,
                    rotX = 90, rotY = 0, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
            }
        end
        if #children >= 50 or i == #play.labels then add() end
    end
end
return Lettering
