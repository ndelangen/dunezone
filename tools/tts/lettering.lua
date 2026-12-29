local Lettering = {}

-- TTS indexes UTF-16 units. The Lua 5.2 test runner indexes UTF-8 bytes.
function Lettering.characters(text)
    if not string.unicode then return text:gmatch("()([%z\1-\127\194-\244][\128-\191]*)") end
    local pos = 1
    return function()
        if pos > #text then return end
        local start = pos
        local unit = string.unicode(text:sub(pos, pos))
        pos = pos + (unit >= 0xD800 and unit <= 0xDBFF and 2 or 1)
        return start, text:sub(start, pos-1)
    end
end

function Lettering.short(text, limit, ellipsis)
    local count, last = 0, 1
    for pos in Lettering.characters(text) do
        count = count + 1
        if count == limit then last = pos end
        if count > limit then
            if ellipsis then return text:sub(1, last-1) .. "…" end
            return text:sub(1, pos-1)
        end
    end
    return text
end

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

-- Project just the part of each inset segment alongside the letters. The
-- continuous band follows the dashed line even where a dash leaves a gap.
local function opening(tracks, x, z, halfWidth, halfHeight, margin)
    local left, right = x - halfWidth, x + halfWidth
    local low, high = z - halfHeight - margin, z + halfHeight + margin
    for _, path in ipairs(tracks) do
        for i = 2, #path do
            local a, b = path[i-1], path[i]
            if a[2] > b[2] then a, b = b, a end
            if b[2] >= low and a[2] <= high then
                local u, v = a[1], b[1]
                if b[2] > a[2] then
                    local slope = (v - u) / (b[2] - a[2])
                    u = u + slope * math.max(0, low - a[2])
                    v = v - slope * math.max(0, b[2] - high)
                end
                if u > v then u, v = v, u end
                if v < x then left = math.max(left, v + margin)
                elseif u > x then right = math.min(right, u - margin)
                else return 0, x end
            end
        end
    end
    return right - left, (right + left) / 2
end

local function fit(label, face, origin, width, lines, scale, native)
    local x, z = (label.x - 0.5) * 30, (0.5 - label.y) * 30
    if not origin or not face or not face.band then return x, z, scale end
    local edge = (face.inset and face.inset.width or 0.07) / 2
    local height = native and 76 * lines or 42 + (lines - 1) * 47
    local half = width * scale / 2
    -- Stay inside the space the publisher cleared of artwork and sector lines.
    -- For stacked names, also try keeping the top or bottom row against its edge.
    for step = 0, 63 do
        -- When even the padding will not fit, keep the ink clear of the actual
        -- stroke. Some custom openings are narrower than a single 2% step.
        local tight = step >= 50
        local margin = edge + (tight and 0.001 or 0.04)
        local size = scale * (tight and 0.5^(step-50) or 1 - 0.02 * step)
        local dz = height * (scale - size)
        for _, shift in ipairs(lines == 1 and {0} or {0, dz, -dz}) do
            local space, middle = opening(face.band.tracks, x - origin.x, z - origin.z + shift,
                half, height * size, margin)
            local slack = (space - width * size) / 2
            if slack >= -0.000001 and (not native or size >= 0.00385 / 23) then
                local center = origin.x + middle
                return math.max(center - slack, math.min(x, center + slack)), z + shift, size, tight
            end
        end
    end
    return x, z, 0, true
end

-- A single palette supplies ink and outline to every glyph. No label images are downloaded.
local function compose(label, children, height, em, face, origin)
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
    local cx, cz, fitted, tight = fit(label, face, origin, width, #rows, scale)
    local changed = fitted < scale
    -- If the strokes meet, park the name with the hidden labels. Its batch
    -- keeps the same number of children and later names keep their places.
    if fitted == 0 then height = -3 else scale = fitted end
    for i, row in ipairs(rows) do
        local x = cx - measure(row) * scale / 2
        local z = cz + ((#rows + 1) / 2 - i) * 94 * scale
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
    return true, changed, tight
end

-- TTS ignores scale on 3DText. Bound the text by the authored width before
-- fitting the inset. If even one-point type is too wide, break at UTF-8
-- character boundaries and keep the rows within the original height.
local function nativeLabel(label, face, origin)
    local name = label.name
    if not face or not face.band then
        return name, (label.x - 0.5) * 30, (0.5 - label.y) * 30, 23
    end
    local chars = {}
    for ch in name:gmatch("[^\128-\191][\128-\191]*") do chars[#chars + 1] = ch end
    local limit = math.min(3.12, label.width or 2.64)
    for rows = 1, math.min(#chars, 23) do
        local columns = math.ceil(#chars / rows)
        local width = columns * 80
        local scale = math.min(0.00385 / rows, limit / width)
        local x, z, size = fit(label, face, origin, width, rows, scale, true)
        local font = math.floor(23 * size / 0.00385 + 0.00001)
        if font >= 1 then
            local lines = {}
            for i = 1, #chars, columns do
                lines[#lines + 1] = table.concat(chars, "", i, math.min(#chars, i + columns - 1))
            end
            -- The native text origin is above the first line of ink.
            local offset = (name:find("[fgjpqy]") and 0.01095 or 0.00935) + (#lines - 1) * 0.0125
            return table.concat(lines, "\n"), x, z + font * offset, font
        end
    end
    return name, 0, 0, 0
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

-- A clickable caption needs one baseline and a hit area as wide as its ink.
function Lettering.action(text, limit, em, x, z)
    local span = measure(text:upper())
    if not span then return end
    local scale = math.min(em, (limit - .01) / span)
    return Lettering.caption(text, limit, scale, x, z), span * scale
end

-- The caption is printed just below the transparent hit area. Native button
-- lettering goes dark on a clear background in TTS. The two strokes mark
-- the full clickable width, including the space around the words.
Lettering.grey = "#C3CCD0"
function Lettering.button(piece, callback, half, primary, x, lines)
    local tint = Pieces.tint(primary and "#EABA71" or Lettering.grey)
    local size = primary and .23 or .185
    lines, x = lines or {}, x or 0
    for _, side in ipairs({-1, 1}) do
        local edge = x + side * half
        lines[#lines+1] = {
            points={{edge,1.215,size}, {edge-side*size,1.215,0}, {edge,1.215,-size}},
            thickness=size*.4, color=tint
        }
    end
    piece.setVectorLines(lines)
    piece.interactable = true
    -- TTS mirrors classic button X relative to the vector strokes.
    piece.createButton({
        click_function=callback, function_owner=Global, label="", tooltip="",
        position={-x,1.255,0}, rotation={0,180,0}, width=math.ceil(half*964)+345,
        height=primary and 665 or 585, font_size=1, color={0,0,0,0},
        hover_color={tint.r,tint.g,tint.b,.16}, press_color={tint.r,tint.g,tint.b,.3}
    })
end

function Lettering.support(x, z)
    return {
        Name="BlockSquare", Locked=true, Tooltip=false, ColorDiffuse={r=0,g=0,b=0,a=0},
        Transform={posX=x,posY=-.65,posZ=z,rotX=0,rotY=0,rotZ=0,scaleX=1,scaleY=1,scaleZ=1}
    }
end

-- The storm marker sets the default. A saved false lets one player see
-- names even when the table has turned them off.
local function hiddenFor(play, color)
    local choice = play.hiddenNameViews and play.hiddenNameViews[color]
    if choice ~= nil then return choice end
    return play.hideNames == true
end

local parkedY = -3
local viewers = {"Grey", "Black"}
for _, color in ipairs(available) do viewers[#viewers + 1] = color end

local function nameView(play)
    local hidden = {}
    for _, color in ipairs(viewers) do
        if hiddenFor(play, color) then hidden[#hidden + 1] = color end
    end
    return hidden, #hidden == #viewers and parkedY or -0.5
end

function Lettering.toggleNames(play, color)
    local hide = not hiddenFor(play, color)
    play.hiddenNameViews = play.hiddenNameViews or {}
    if hide == (play.hideNames == true) then play.hiddenNameViews[color] = nil
    else play.hiddenNameViews[color] = hide end
    local hidden, y = nameView(play)
    for _, piece in ipairs(getObjects()) do
        if (piece.getGMNotes() or ""):match("^dz:letters:%d+$") then
            piece.attachInvisibleHider("dz:names", #hidden > 0, hidden)
            -- When the default is off, the first reader raises the names
            -- and the last parks them. Preloaded batches sit farther down.
            if play.hideNames and piece.getPosition().y >= parkedY then piece.setPosition({0, y, 0}) end
        end
    end
end

function Lettering.start(play, preload)
    local existing, origins = {}, {}
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes() or ""
        local index = tonumber(tag:match("^dz:terrain:(%d+)$"))
        if index then
            piece.tooltip = play.hideNames == true
            local face = play.details and play.details[index]
            if face and face.band then origins[index] = face.landing or piece.getPosition() end
        end
        local id = tag:match("^dz:letters:(%d+)$")
        if id then existing[tonumber(id)] = piece end
    end
    local hidden, y = nameView(play)
    local x, z = 0, 0
    if preload then x, y, z = table.unpack(Motion.below) end
    local children, batch, refit = {}, 0, false
    local function add()
        batch = batch + 1
        local piece = existing[batch]
        -- Earlier saves can carry the full-width lettering. Replace only
        -- batches with a name that needed more clearance, once per save.
        if piece and not refit then
            piece.setPosition({x, y, z})
        else
            if piece then piece.destruct() end
            piece = spawnObjectData({data = {
                Name = "BlockSquare", Locked = true, Tooltip = false, Sticky = false, DragSelectable = false,
                GMNotes = "dz:letters:" .. batch, ChildObjects = children,
                Transform = {posX = x, posY = y, posZ = z, rotX = 0, rotY = 0, rotZ = 0,
                    scaleX = 1, scaleY = 1, scaleZ = 1}
            }})
        end
        piece.attachInvisibleHider("dz:names", #hidden > 0, hidden)
        if preload then Tabletop.onlyFor(piece) else piece.setInvisibleTo({}) end
        piece.interactable = false
        children, refit = {}, false
    end
    for i, label in ipairs(play.labels) do
        local height = 0.5 + (label.polar and Pieces.board.polarLettering or Pieces.board.lettering)
        local face = play.details and play.details[i]
        local ok, adjusted, tight = compose(label, children, height, nil, face, origins[i])
        if (adjusted and not play.insetLabels) or (tight and play.insetLabels ~= 2) then refit = true end
        if not ok then
            local text, x, z, fontSize = nativeLabel(label, face, origins[i])
            if fontSize == 0 then height, fontSize = -3, 1 end
            if face and face.band and play.insetLabels ~= 2 then refit = true end
            local safe = (text:gsub("&", "&amp;"):gsub("<", "&lt;"):gsub(">", "&gt;"))
            children[#children+1] = {
                Name = "3DText", Locked = true, Tooltip = false, Hands = false,
                Text = {Text = safe, fontSize = fontSize, colorstate = Pieces.tint("#210F05")},
                Transform = {posX = x, posY = height, posZ = z,
                    rotX = 90, rotY = 0, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
            }
        end
        if #children >= 50 or i == #play.labels then add() end
    end
    play.insetLabels = 2
end
return Lettering
