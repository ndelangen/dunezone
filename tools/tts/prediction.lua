local Prediction = {}
local gold = Pieces.tint("#EABA71")
local pieces, peeks = {}, {}

-- A faction can declare several predictions. Each belongs to one setup step.
function Prediction.prepare(kits)
    local p = {roster = {}, rows = {}}
    for _, kit in ipairs(kits) do
        local def, owner = kit.definition, seats[kit.seat]
        local token = def.token or kit.variant.token
        local name = kit.variant.name .. " / " .. (kit.variant.variantName or "Original")
        p.roster[#p.roster + 1] = {
            name = name:gsub("[%[%]<>]", ""):gsub("%s+", " "), token = token, owner = owner
        }
        for order, entry in ipairs(def.data.extraPhases or {}) do
            if entry.type == "prediction" and (entry.before == "traitors" or entry.before == "forces") then
                p.rows[#p.rows + 1] = {
                    owner = owner, seat = kit.seat, order = order, id = entry.id,
                    front = def.prediction, back = def.cardbacks and def.cardbacks.prediction,
                    token = token, color = def.data.themeColor, overflow = #def.data.leaders > 5,
                    choice = 1, turn = 1
                }
            end
        end
    end
    if #p.rows > 0 then return p end
end

local function current(play)
    local s, p = play.opening, play.predictions
    local step = s and s.steps[s.index]
    if not p or not step or step.kind ~= "prediction" then return end
    for i, row in ipairs(p.rows) do
        if row.seat == step.seat and row.id == step.id and row.order == step.order then return i, row end
    end
end

function Prediction.ready(play)
    local _, row = current(play)
    return not row or row.sealed == true
end

function Prediction.identify(object)
    local i, kind = (object.getGMNotes() or ""):match("^dz:prediction:(%d+):(%a+)$")
    return tonumber(i), kind
end

local function lookup(object, play)
    local i, kind = Prediction.identify(object)
    local item = pieces[i] and pieces[i][kind]
    if item and not item.isDestroyed() and item.getGUID() == object.getGUID() then
        return play.predictions.rows[i], kind
    end
end

local function target(row, kind)
    local x = kind == "turn" and 6.69 or 4.77
    local z = row.overflow and -3.48 or -1.55
    -- Sealed predictions rest in a separate pile, clear of the wheel and extra leaders.
    if kind == "seal" then x, z = 2.98, -3.47 end
    local scale = Tabletop.scale(#seats)
    x, z = x * scale, z * scale - Tabletop.radius(#seats)
    local yaw = 360 * (row.seat - 1) / #seats
    local a = math.rad(yaw)
    return {x * math.cos(a) - z * math.sin(a), 0.72, z * math.cos(a) + x * math.sin(a)}, -yaw
end

local function spawn(i, row, kind)
    local seal = kind == "seal"
    local p, yaw = target(row, kind)
    local scale = Tabletop.scale(#seats)
    local data
    if seal then
        -- Use a thin, unstackable tile so the seal can never merge into a deck.
        local paper = row.front and row.back
        data = Pieces.tile(row.owner .. " prediction", paper and row.front or row.token,
            paper and row.back or row.token, 1.36, false, row.color)
        if paper then
            data.CustomImage.CustomTile.Type = 0
            data.Transform.scaleZ = data.Transform.scaleX * 1263 / 900
        end
        data.Transform.scaleY = 0.55
        data.Description = "Rotate to check privately. Set this in the open and flip to reveal."
        data.Transform.rotZ, yaw = row.revealed and 0 or 180, yaw + 180
        p[2] = 1.12
    else
        local turn = kind == "turn"
        data = {
            Name = "backgammon_piece_white", Nickname = turn and "Winning turn" or "Winning faction",
            ColorDiffuse = turn and gold or Pieces.tint("#12232B"),
            Description = turn and "Rotate or type the turn. Flip either disc to seal both choices."
                or "Rotate to choose a faction. Flip either disc to seal both choices.",
            Transform = {rotX = 0, rotZ = 0, scaleX = 1.72, scaleY = 0.75, scaleZ = 1.72}
        }
    end
    data.GMNotes = "dz:prediction:" .. i .. ":" .. kind
    data.Hands, data.Sticky, data.Snap, data.Grid = false, false, false, false
    data.HideWhenFaceDown, data.DragSelectable = false, false
    local t = data.Transform
    t.posX, t.posY, t.posZ, t.rotY = p[1], p[2], p[3], yaw % 360
    t.scaleX, t.scaleY, t.scaleZ = t.scaleX * scale, t.scaleY * scale, t.scaleZ * scale
    return spawnObjectData({data = data})
end

local function choice(p, row)
    local selected = p.roster[row.choice]
    return selected.name .. " (" .. selected.owner .. "), turn " .. row.turn
end

-- Print the crest and number on the pieces themselves. Chat lasts across
-- changes of seat. Only a public reveal may put the prediction there.
local function paint(o, p, row, kind, editing)
    local assets
    if kind ~= "turn" then
        -- Load all crests together so the requested images never identify a choice.
        assets = {}
        for i, faction in ipairs(p.roster) do
            assets[i] = {name = "crest" .. i, url = Pieces.image(faction.token)}
        end
    end
    if kind == "seal" then
        if not row.revealed then
            o.UI.setXml("", assets)
            return
        end
        o.setName(row.owner .. " predicted " .. choice(p, row))
        o.setDescription("")
        o.UI.setXml(string.format(
            '<Image image="crest%d" position="25 -26 -12" rotation="0 0 180" width="53" height="38" raycastTarget="false"/>' ..
            '<Text position="-32 -26 -12" rotation="0 0 180" color="#24170C" outline="#FFF4CC" outlineSize="2 2" fontSize="%d" fontStyle="Bold" raycastTarget="false">%d</Text>',
            row.choice, row.turn < 100 and 34 or 20, row.turn), assets)
        return
    end
    if not editing then
        local hidden = {"Grey", "Black"}
        for _, color in ipairs(available) do
            if color ~= row.owner then hidden[#hidden + 1] = color end
        end
        o.setInvisibleTo(hidden)
    end
    if kind == "turn" then
        o.UI.setXml(string.format(
            '<Text visibility="%s" position="0 0 -13" width="72" height="54" fontSize="%d" fontStyle="Bold" color="#24170C" raycastTarget="false">%d</Text>',
            row.owner, row.turn < 100 and 42 or 24, row.turn))
    else
        o.UI.setXml(string.format(
            '<Image visibility="%s" position="0 6 -13" image="crest%d" width="54" height="54" raycastTarget="false"/>' ..
            '<Text visibility="%s" position="0 -26 -13" width="76" height="18" fontSize="13" fontStyle="Bold" color="#FFEBB9" raycastTarget="false">%s</Text>',
            row.owner, row.choice, row.owner, p.roster[row.choice].owner), assets)
    end
end

-- A turn lets the owner read the back of the seal for a few seconds. Keep
-- the timer out of the save. A later turn or reveal supersedes the first.
local function peek(object, p, row)
    local token = {}
    peeks[row] = token
    object.UI.setXml(string.format(
        '<Image visibility="%s" image="crest%d" position="0 -24 6" rotation="0 180 180" width="64" height="46" raycastTarget="false"/>' ..
        '<Text visibility="%s" position="0 20 6" rotation="0 180 180" width="176" height="44" fontStyle="Bold" fontSize="24" color="#FFF4CC" outline="#24170C" outlineSize="2 2" raycastTarget="false">%s / %d</Text>',
        row.owner, row.choice, row.owner, p.roster[row.choice].owner, row.turn))
    Wait.frames(function()
        if peeks[row] ~= token then return end
        peeks[row] = nil
        if not row.revealed and not object.isDestroyed() then object.UI.setXml("") end
    end, 240)
end

function Prediction.phase(play)
    local p = play.predictions
    if not p or play.queue then return end
    local active = current(play)
    for i, row in ipairs(p.rows) do
        local set = pieces[i] or {}
        pieces[i] = set
        for _, kind in ipairs({"faction", "turn", "seal"}) do
            if set[kind] and set[kind].isDestroyed() then set[kind] = nil end
            local o = set[kind]
            local wanted = (kind == "seal" and row.sealed) or (kind ~= "seal" and i == active and not row.sealed)
            if wanted and not o then
                o = spawn(i, row, kind)
                set[kind] = o
                paint(o, p, row, kind)
                if kind == "turn" then
                    printToColor("Rotate the two discs behind your shield to choose a faction and turn. Flip either to seal.", row.owner, gold)
                end
            elseif not wanted and o then
                o.destruct()
                set[kind] = nil
            end
        end
    end
end

function Prediction.start(play)
    pieces, peeks = {}, {}
    local p = play.predictions
    if not p then return end
    for _, object in ipairs(getObjects()) do
        local i, kind = Prediction.identify(object)
        if i and p.rows[i] then
            pieces[i] = pieces[i] or {}
            pieces[i][kind] = object
            paint(object, p, p.rows[i], kind)
        end
    end
    if play.opening and play.opening.ordered then Prediction.phase(play) end
end

local function dial(object, play, color, number, delta)
    local row, kind = lookup(object, play)
    if not row then return end
    if color ~= row.owner or row.revealed then return true end
    local p = play.predictions
    if kind == "seal" then
        if not number then peek(object, p, row) end
    elseif not row.sealed then
        if kind == "turn" then
            row.turn = math.max(1, number or row.turn + delta)
        else
            row.choice = ((number or row.choice + delta) - 1) % #p.roster + 1
        end
        paint(object, p, row, kind, true)
    end
    return true
end

function Prediction.number(object, color, number, play)
    return dial(object, play, color, number, 0)
end

local function inPrivateArea(object)
    for _, zone in ipairs(object.getZones()) do
        if zone.getGMNotes() == "dz:private" then return true end
    end
end

function Prediction.tryRotate(object, flip, oldFlip, play, color, spin, oldSpin)
    local row, kind = lookup(object, play)
    if not row or row.revealed then return true end
    if color ~= row.owner then return false end
    if flip == oldFlip then
        if spin ~= oldSpin then dial(object, play, color, nil, (spin - oldSpin) % 360 > 180 and -1 or 1) end
        return false
    end
    if object.held_by_color and object.held_by_color ~= "" then return false end
    if kind == "seal" and inPrivateArea(object) then
        printToColor("Set the prediction outside your shield before flipping it.", color)
        return false
    end
    return kind == "seal" or not row.sealed
end

function Prediction.rotate(object, flip, oldFlip, play, color)
    local row, kind = lookup(object, play)
    if not row or color ~= row.owner or flip == oldFlip or row.revealed then return end
    if kind == "seal" then
        if inPrivateArea(object) then return end
        row.revealed = true
        peeks[row] = nil
        paint(object, play.predictions, row, kind)
        printToAll(color .. " predicted " .. choice(play.predictions, row) .. ".", gold)
    elseif not row.sealed then
        row.sealed = true
        printToAll(color .. " sealed a prediction.", gold)
        Wait.frames(function() Prediction.phase(play) end, 16)
    end
end

function Prediction.drop(object, play, color)
    local row, kind = lookup(object, play)
    if not row then return end
    if row.revealed then return true end
    local position, yaw = target(row, kind)
    if kind ~= "seal" or color ~= row.owner then object.setPositionSmooth(position, false, true) end
    if kind == "seal" then
        if peeks[row] then
            peeks[row] = nil
            object.UI.setXml("")
        end
        object.setRotationSmooth({0, object.getRotation().y, 180}, false, true)
    else
        object.setRotationSmooth({0, yaw, 0}, false, true)
    end
    return true
end

return Prediction
