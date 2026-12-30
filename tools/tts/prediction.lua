local Prediction = {}
local pieces, peeks, prompt, version = {}, {}, {}, 0

-- A faction can declare several predictions. Each belongs to one setup step.
function Prediction.prepare(kits)
    local p = {roster = {}, rows = {}}
    for _, kit in ipairs(kits) do
        local def, owner = kit.definition, seats[kit.seat]
        local token = def.token or kit.variant.token
        local name = kit.variant.name .. " / " .. (kit.variant.variantName or "Original")
        p.roster[#p.roster + 1] = {
            name = name:gsub("[%[%]<>]", ""):gsub("%s+", " "), token = token, owner = owner, emblemObj = def.emblemObj
        }
        for order, entry in ipairs(def.data.extraPhases or {}) do
            if entry.type == "prediction" and (entry.before == "traitors" or entry.before == "forces") then
                p.rows[#p.rows + 1] = {
                    owner = owner, seat = kit.seat, order = order, id = entry.id,
                    front = def.prediction, back = def.cardbacks and def.cardbacks.prediction,
                    token = token, color = def.data.themeColor, turn = 1
                }
            end
        end
    end
    if #p.rows > 0 then return p end
end

local function current(play)
    local s, p = play.opening, play.predictions
    local step = s and s.steps and s.steps[s.index]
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
    if not object or not object.getGMNotes then return end
    local i, kind = (object.getGMNotes() or ""):match("^dz:prediction:(%d+):(%a+)$")
    return tonumber(i), kind
end

local function lookup(object, play)
    local i, kind = Prediction.identify(object)
    local item = pieces[i]
    if kind == "seal" and item and not item.isDestroyed() and item.getGUID() == object.getGUID() then
        return play.predictions.rows[i]
    end
end

-- Leave room for two sealed predictions below the faction items.
local function target(row, rows)
    local n = 0
    for _, prior in ipairs(rows) do
        if prior == row then break end
        if prior.seat == row.seat and prior.sealed then n = n+1 end
    end
    local z = n%2 == 0 and -1.47 or 0.78
    local p = Tabletop.station(#seats, row.seat, -7.1, z)
    return {p.x, 1.12 + n*0.05, p.z}, (180 - 360*(row.seat-1)/#seats)%360
end

local function spawn(i, row, rows)
    local position, yaw = target(row, rows)
    local scale = Tabletop.scale(#seats)
    local data
    if row.front and row.back then
        data = Pieces.deck("Prediction", {{front=row.front, back=row.back}})
        data.Transform.scaleX, data.Transform.scaleZ = 0.6, 0.6
    else
        -- An unpublished homebrew card can still seal and reveal a choice.
        data = Pieces.tile("Prediction", row.token, row.token, 1.65, false, row.color)
    end
    data.Nickname, data.GMNotes = row.owner .. " prediction", "dz:prediction:" .. i .. ":seal"
    data.Hands, data.Sticky, data.Snap, data.Grid = false, false, false, false
    data.HideWhenFaceDown, data.DragSelectable = false, false
    local t = data.Transform
    t.posX, t.posY, t.posZ = position[1], position[2], position[3]
    t.rotY, t.rotZ = yaw, row.revealed and 0 or 180
    t.scaleX, t.scaleY, t.scaleZ = t.scaleX * scale, t.scaleY * scale, t.scaleZ * scale
    return spawnObjectData({data=data})
end

local function choice(p, row)
    local selected = p.roster[row.choice]
    return selected.name .. " (" .. selected.owner .. "), turn " .. row.turn
end

local function paint(o, p, row)
    o.UI.setXml("")
    if not row.revealed then
        o.setDescription("Q or E to check privately. Move the card into the open and flip to reveal.")
        return
    end
    o.setName(row.owner .. " predicted " .. choice(p, row))
    o.setDescription("")
    PredictionView.print(o, p.roster, row)
end

local function close()
    if prompt.row then
        prompt = {}
        Prompt.dismiss("predictionPad", true)
    end
end

local function show(play, row, redraw)
    local player = Seating.occupant(row.owner)
    if not player then return close() end
    if prompt.row ~= row or prompt.player ~= player then
        version = version + 1
        prompt = {play=play, row=row, player=player, prefix="predict_" .. version .. "_",
            draft={owner=row.owner, front=row.front, choice=row.choice, turn=row.turn}}
        redraw = true
    end
    if redraw then PredictionView.show(play.predictions.roster, prompt.draft, prompt.prefix, true) end
end

function Prediction.phase(play, redraw)
    local p = play.predictions
    if not p or play.queue then return close() end
    local _, active = current(play)
    if active and not active.sealed then show(play, active, redraw) else close() end
    for i, row in ipairs(p.rows) do
        if row.sealed and (not pieces[i] or pieces[i].isDestroyed()) then
            local card = spawn(i, row, p.rows)
            pieces[i] = card
            paint(card, p, row)
        end
    end
end

function Prediction.start(play)
    pieces, peeks, prompt = {}, {}, {}
    local p = play.predictions
    if not p then return end
    for _, inlay in ipairs(play.inlays or {}) do
        local faction = p.roster[inlay.seat]
        if faction and not faction.emblemObj then faction.emblemObj = inlay.emblemObj end
    end
    for _, object in ipairs(getObjects()) do
        local i, kind = Prediction.identify(object)
        if i and p.rows[i] then
            if kind == "seal" then
                pieces[i] = object
                paint(object, p, p.rows[i])
            elseif kind == "turn" or kind == "faction" then
                -- Retire the two dials in old saves. Their values live in the row.
                object.destruct()
            end
        end
    end
    if play.opening and play.opening.ordered then Prediction.phase(play) end
end

-- Hotseat only re-evaluates XML visibility on redraw. A change of occupant
-- discards the previous player's uncommitted choices.
function Prediction.changed(play, departing)
    local _, row = current(play)
    if not row or row.sealed then return end
    -- Anonymous guests can trade places before the roster refreshes.
    -- Remove the draft and its buttons immediately, without a fade.
    if departing == row.owner and prompt.row == row then
        prompt = {}
        Prompt.clear()
    end
    Wait.frames(function()
        local _, active = current(play)
        if active == row and not row.sealed and not play.queue then show(play, row, true) end
    end, 2)
end

function Prediction.choose(player, id, play)
    local dialog = prompt
    if not player or not play or dialog.play ~= play or play.queue then return end
    local _, row = current(play)
    if not row or row ~= dialog.row or row.sealed or row.owner ~= player.color
        or Seating.occupant(row.owner) ~= dialog.player then return end
    local action = (id or ""):match("^" .. dialog.prefix .. "(%w+)$")
    if not action then return end
    local draft, roster = dialog.draft, play.predictions.roster
    local index = tonumber(action:match("^pick(%d+)$"))
    if index and roster[index] then
        draft.choice = index
    elseif action == "plus" or action == "minus" then
        draft.turn = math.max(1, draft.turn + (action == "plus" and 1 or -1))
    elseif action == "confirm" and draft.choice then
        row.choice, row.turn, row.sealed = draft.choice, draft.turn, true
        Prediction.phase(play)
        printToAll(row.owner .. " sealed a prediction.", Pieces.tint("#EABA71"))
        return
    else
        return
    end
    PredictionView.show(roster, draft, dialog.prefix, false)
end

function Prediction.tryRotate(object, flip, oldFlip, play, color, spin, oldSpin)
    local row = lookup(object, play)
    if not row or row.revealed then return true end
    if not Tabletop.participating(color) then return false end
    if flip == oldFlip then
        if color == row.owner and spin ~= oldSpin then
            local token = {}
            peeks[row] = token
            PredictionView.peek(object, play.predictions.roster, row)
            Wait.frames(function()
                if peeks[row] ~= token then return end
                peeks[row] = nil
                if not object.isDestroyed() then object.UI.setXml("") end
            end, 240)
        end
        return false
    end
    if object.held_by_color and object.held_by_color ~= "" then return false end
    if Tabletop.inHandOrHidden(object) then
        Tabletop.notify("Move the prediction into the open before flipping it.", color)
        return false
    end
    return true
end

function Prediction.rotate(object, flip, oldFlip, play, color)
    local row = lookup(object, play)
    if not row or not Tabletop.participating(color) or flip == oldFlip or row.revealed or Tabletop.inHandOrHidden(object) then return end
    row.revealed, peeks[row] = true, nil
    paint(object, play.predictions, row)
    printToAll(object.getName() .. ".", Pieces.tint("#EABA71"))
end

function Prediction.drop(object, play)
    local row = lookup(object, play)
    if not row then return end
    if row.revealed then return true end
    if peeks[row] then
        peeks[row] = nil
        object.UI.setXml("")
    end
    Motion.home(object, nil, {0, object.getRotation().y, 180})
    return true
end

return Prediction
