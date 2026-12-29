-- Real pieces occupy the empty centre until the first territory arrives.
-- Only per-faction crests need a transparent area on the printed token.
local OpeningRail = {}
local prefix = "dz:opening:"
local objects, tilePositions = {}, {}
local watching, pending
local instruction, status = Lettering.instruction, Lettering.status
local clear = {0,0,0,0}
local paired = 4.55

local function retire(key)
    local piece = objects[key]
    if piece and not piece.isDestroyed() then piece.destruct() end
    objects[key], tilePositions[key] = nil, nil
end

function OpeningRail.restore()
    objects, tilePositions, watching, pending = {}, {}, nil, nil
    for _, piece in ipairs(getObjects()) do
        local key = (piece.getGMNotes() or ""):match("^dz:opening:(.+)$")
        if key then
            -- Older saves printed hand sizes in public. Hide the old text
            -- before rebuilding the controls for this step.
            if key:match("^seat%d+:count$") then
                Tabletop.onlyFor(piece)
                piece.TextTool.setValue("")
            end
            -- Rebuild lettering from the current deal, including when a
            -- previous version saved a round button and separate caption.
            local current = key:match("^seat%d+$")
            if not current or objects[key] then piece.destruct() else objects[key] = piece end
        end
    end
end

local function place(key, data, x, y, z, active)
    local piece = objects[key]
    if not piece or piece.isDestroyed() then
        data.Locked, data.GMNotes = true, prefix .. key
        data.Grid, data.Snap, data.Hands, data.Sticky = false, false, false, false
        data.DragSelectable, data.Tooltip = false, active
        local t = data.Transform
        t.posX, t.posY, t.posZ = x, y, z
        piece = spawnObjectData({data=data})
        objects[key] = piece
    else
        piece.setPosition({x, y, z})
    end
    piece.setLock(true)
    piece.interactable = active
    return piece
end

local function label(key, x, z, text, style, owner)
    local size, tint = style.size, style.ink
    local piece = place(key, {
        Name="3DText", Transform={rotX=90, rotY=0, rotZ=0, scaleX=1, scaleY=1, scaleZ=1},
        Text={Text="", fontSize=size, colorstate=Pieces.tint(tint)}
    }, x, .54, z, false)
    if owner then Tabletop.onlyFor(piece, owner) end
    piece.TextTool.setFontSize(size)
    piece.TextTool.setValue(text)
end

local function bind(piece, name, description, active)
    piece.setName(name)
    piece.setDescription(description)
    piece.tooltip = active
    if piece.clearButtons then piece.clearButtons() end
    if not active or not piece.createButton then return end
    piece.createButton({
        click_function="openingAction", function_owner=Global, label="",
        tooltip=name .. "\n" .. description,
        width=790, height=790, font_size=1, position={0,.145,0},
        color=clear, hover_color=clear, press_color=clear
    })
end

local function waiting(s, key)
    local dealt = s.dealt and s.dealt[key == "deal" and "traitors" or key] or {}
    for _, player in ipairs(s.players) do
        if not dealt[tostring(player.seat)] and (key ~= "treachery" or player.count > 0) then return true end
    end
    return false
end

local function control(key, x, z, title, hint, completed, active)
    local current = objects[key]
    local name = active and title or completed
    local caption = key .. ":label"
    if current and not current.isDestroyed() then
        local p = current.getPosition()
        local intact = not active or (objects[caption] and not objects[caption].isDestroyed())
        if intact and current.getName() == name and math.abs(p.x-x)<.01 and math.abs(p.z-z)<.01
            and (not active or math.abs(p.y-Flat.y)<.01) then return end
        retire(key)
    end
    retire(caption)
    if not active then
        label(key, x, z, name, status)
        objects[key].setName(name)
        return
    end
    local reset = key == "reset"
    local width = reset and 6.4 or (x == 0 and 10.8 or 8)
    local tile = place(key, Flat.shape(x, z, width, not reset), x, Flat.y, z, false)
    tilePositions[key] = {x, Flat.y, z}
    tile.setName(title)
    tile.setDescription(hint)
    Flat.enable(tile)
    local data = Flat.caption(title, x, z)
    place(caption, data, x, data.Transform.posY, data.Transform.posZ, false)
end

local function summary(dealt, kept)
    return math.max(0, dealt - kept) .. " returned\n" .. kept .. " kept"
end

-- Merge hand, zone and container events from a single move.
function OpeningRail.change(play, piece)
    if not watching or watching ~= play or pending or (piece.type ~= "Card" and piece.type ~= "Deck") then return end
    pending = play
    Wait.frames(function()
        if watching ~= play or pending ~= play then return end
        pending = nil
        local held = OpeningCards.kept()
        for seat, dealt in pairs(play.opening.dealt.traitors) do
            local text = objects["seat" .. seat .. ":count"]
            if text and not text.isDestroyed() then
                text.TextTool.setValue(summary(dealt, held[seats[tonumber(seat)]] or 0))
            end
        end
    end, 12)
end

local function seatsFor(play, traitors)
    local s, rows = play.opening, play.order
    local ledger = s.dealt and s.dealt[traitors and "traitors" or "treachery"] or {}
    local kept
    if traitors and next(ledger) then
        kept = OpeningCards.kept()
        watching = play
    end
    local lines = math.ceil(#rows / 8)
    local columns = math.ceil(#rows / lines)
    local pitch = math.min(3.08, 21 / columns)
    for i, row in ipairs(rows) do
        local line = math.floor((i - 1) / columns)
        local width = math.min(columns, #rows - line * columns)
        local x = ((i - 1) % columns - (width - 1) / 2) * pitch
        local z = ((lines - 1) / 2 - line) * 3.72
        local key, seat = "seat" .. row.seat, row.seat
        local amount = traitors and s.count or s.players[seat].count
        local dealt = ledger[tostring(seat)]
        local enabled = not dealt and amount > 0
        local data = Medal.crest(row, 2.25, false)
        data.Transform.rotY = 180
        local piece = place(key, data, x, .64, z, enabled)
        local title = "Deal to " .. row.name
        local hint = "Deal this hand to " .. seats[seat] .. "."
        bind(piece, title, hint, enabled)
        if dealt and kept and seats[seat] then
            local owner = seats[seat]
            label(key .. ":count", x, z - 1.19, summary(dealt, kept[owner] or 0), status, owner)
        else
            retire(key .. ":count")
        end
    end
end

function OpeningRail.action(piece)
    if not piece or piece.isDestroyed() then return end
    local key = (piece.getGMNotes() or ""):match("^dz:opening:(%w+)$")
    if not key or not objects[key] or objects[key].isDestroyed()
        or objects[key].getGUID() ~= piece.getGUID() or not piece.interactable then return end
    return key, tonumber(key:match("^seat(%d+)$"))
end

-- A forced pickup can bypass the click veto. Return the shape to its
-- label without treating a drag as a request to deal or reset the deck.
function OpeningRail.drop(piece)
    local key = OpeningRail.action(piece)
    if not key or not tilePositions[key] then return end
    Motion.home(piece, tilePositions[key], {0,0,0})
    return true
end

-- Use the empty middle until the map arrives. Once it does, keep the
-- instructions beside the phase track so the territories stay clear.
local advance = "Hover over the gold phase icon above the ring.\nTo advance, flip (F) or rotate right (E)."
local dealHint = "For one faction, click its crest."

local function factionText(step)
    local text = step.text or ""
    local lines, line = {}, ""
    for word in text:gmatch("%S+") do
        if #line + #word + 1 > 48 and line ~= "" then
            lines[#lines+1], line = line, ""
        end
        if #word > 48 or #lines == 4 then
            return "Hover over the gold phase icon for instructions."
        end
        line = line == "" and word or (line .. " " .. word)
    end
    lines[#lines+1] = line
    return table.concat(lines, "\n")
end

function OpeningRail.guide(play, step)
    if not step or step.kind == "forces" then
        retire("guide")
        retire("advance")
        return
    end
    local s, kind = play.opening, step.kind
    local guide, nextStep
    local z, nextZ = 2, -2
    if kind == "traitors" or kind == "treachery" then
        nextStep = advance
        z, nextZ = #(play.order or {}) > 8 and -7.08 or -5.93, 9.15
        if kind == "traitors" then
            if s.manualTraitors then guide = "Deal by hand. Flip to return (F) or drag to the centre."
            elseif waiting(s, "deal") then guide = dealHint
            else guide = "Flip unwanted traitors in your hand (F) or drag them to the centre." end
        elseif s.treachery == 0 then
            guide = "Each faction gets one Fate card."
        elseif waiting(s, "treachery") then
            guide = dealHint
        else
            guide = "Keep your starting hand secret."
        end
    elseif kind == "storm" then
        z = Tabletop.phaseHeadingZ + 1.52
        guide = "The two nearest players secretly pick 0 to 20.\nTheir total moves the storm."
    elseif kind == "prediction" then
        local owner = seats[step.seat] or "The predicting player"
        guide = owner .. " chooses a faction and turn in private."
        nextStep = "Seal the prediction, then flip the gold phase icon (F)."
    else
        guide = factionText(step)
        if step.ready then
            nextStep = "Flip your crest when ready.\nOnce all are ready, flip the gold phase icon (F)."
        else
            nextStep = advance
        end
    end
    label("guide", 0, z, guide, instruction)
    if nextStep then label("advance", 0, nextZ, nextStep, instruction) else retire("advance") end
end

function OpeningRail.show(play, step)
    watching, pending = nil, nil
    OpeningRail.guide(play, step)
    local traitors = step and step.kind == "traitors"
    local dealing = traitors or (step and step.kind == "treachery")
    local s = play.opening
    local manual = traitors and s.manualTraitors
    local reset = dealing and OpeningCards.canReset(s)
    local treachery = dealing and not traitors and s.treachery ~= 0
    local fate = dealing and not traitors and s.fate
    for key in pairs(objects) do
        local seat = (traitors or treachery) and not manual and (key:match("^seat%d+$") or key:match("^seat%d+:count$"))
        local action = key:match("^(%w+):label$") or key
        local deal = (reset and action == "reset") or (traitors and not manual and action == "deal")
        local skills = traitors and s.skillBeside and action == "skills"
        local hands = treachery and action == "treachery"
        local indicator = fate and action == "fate"
        if not (seat or deal or skills or hands or indicator or key == "guide" or key == "advance") then retire(key) end
    end
    if not dealing or not play.order or #play.order == 0 then return end
    local lower = #play.order > 8 and -5.95 or -4.8
    if not manual and (traitors or treachery) then seatsFor(play, traitors) end
    if reset then
        local title, cards = "Redo traitors", "traitors"
        if treachery and fate then title, cards = "Redo both decks", "Treachery and Fate cards"
        elseif treachery then title, cards = "Redo treachery", "Treachery cards"
        elseif fate then title, cards = "Redo Fate", "Fate cards" end
        local shuffle = treachery and fate and "Shuffle both decks." or "Shuffle a fresh deck."
        control("reset", 0, lower - 2.85, title,
            "Remove all " .. cards .. " from hands, shields and the table. " .. shuffle, nil, true)
    end
    if traitors then
        if not manual then
            local title = s.count == 1 and "Deal 1 traitor each" or "Deal " .. s.count .. " traitors each"
            control("deal", s.skillBeside and -paired or 0, lower, title,
                "Shuffle and deal to every faction still waiting.", "Traitors dealt", waiting(s, "deal"))
        end
        if s.skillBeside then
            control("skills", manual and 0 or paired, lower, "Deal 2 skills each",
                "Deal two leader skills to each faction.", "Leader skills dealt", waiting(s, "skills"))
        end
    else
        if treachery then
            control("treachery", fate and -paired or 0, lower, "Deal starting hands",
                "Deal each faction its starting Treachery cards.", "Starting hands dealt", waiting(s, "treachery"))
        end
        if fate then
            control("fate", treachery and paired or 0, lower, "Deal 1 Fate each",
                "Fate cards do not count toward starting hand sizes.", "Fate cards dealt", waiting(s, "fate"))
        end
    end
end

return OpeningRail
