-- Real pieces occupy the empty centre until the first territory arrives.
-- Only the transparent hit areas use TTS buttons. The crests are the same
-- printed tokens used for storm order.
local OpeningRail = {}
local prefix = "dz:opening:"
local objects, watching, pending = {}
local gold, bone = "#EABA71", "#F5E9BA"
local clear = {0,0,0,0}
local hover, pressed = {1,.74,.34,.15}, {1,.74,.34,.32}
local paired = 4.55

local function retire(key)
    local piece = objects[key]
    if piece and not piece.isDestroyed() then piece.destruct() end
    objects[key] = nil
end

function OpeningRail.restore()
    objects, watching, pending = {}, nil, nil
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
            local current = key:match("^seat%d+$") or key:match("^seat%d+:count$")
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

local function label(key, x, z, text, size, tint, owner)
    local piece = place(key, {
        Name="3DText", Transform={rotX=90, rotY=0, rotZ=0, scaleX=1, scaleY=1, scaleZ=1},
        Text={Text="", fontSize=size, colorstate=Pieces.tint(tint)}
    }, x, .54, z, false)
    if owner then Tabletop.onlyFor(piece, owner) end
    piece.TextTool.setFontSize(size)
    piece.TextTool.setValue(text)
end

local function bind(piece, name, description, active, width, text)
    piece.setName(name)
    piece.setDescription(description)
    -- The instructions are printed directly under the gold lettering.
    -- A second copy in a tooltip would cover the action on hover.
    piece.tooltip = active and not width
    if piece.clearButtons then piece.clearButtons() end
    if not active or not piece.createButton then return end
    piece.createButton({
        click_function="openingAction", function_owner=Global, label=text or "",
        tooltip=width and "" or name .. "\n" .. description,
        width=width or 790, height=width and 485 or 790, font_size=text and 112 or 1,
        position={0,width and 1.16 or .145,0}, font_color=Pieces.tint(gold),
        color=clear, hover_color=width and hover or clear, press_color=width and pressed or clear
    })
end

local function waiting(s, key)
    local dealt = s.dealt and s.dealt[key == "deal" and "traitors" or key] or {}
    for _, player in ipairs(s.players) do
        if not dealt[tostring(player.seat)] and (key ~= "treachery" or player.count > 0) then return true end
    end
    return false
end

-- Point into the words, leaving space for the strokes inside the hit area.
local function arrows(piece, width, size)
    local lines = {}
    for _, side in ipairs({-1, 1}) do
        local x = side * (width / 2 - size * .14)
        lines[#lines+1] = {
            points={{x,1.12,size}, {x - side * size,1.12,0}, {x,1.12,-size}},
            thickness=size * .4, color=Pieces.tint(gold)
        }
    end
    piece.setVectorLines(lines)
end

local function control(key, x, z, title, hint, completed, active)
    local current = objects[key]
    local name = active and title or completed
    if current and not current.isDestroyed() then
        local p = current.getPosition()
        if current.getName() == name and math.abs(p.x - x) < .01 and math.abs(p.z - z) < .01 then return end
        retire(key)
    end
    if not active then
        label(key, x, z, name, 39, bone)
        objects[key].setName(name)
        return
    end
    local size = x == 0 and .24 or .18
    local limit = (x == 0 and 12 or 8) - 5 * size
    local data, width = Lettering.action(title, limit, x == 0 and .008 or .0058, x, z)
    local fallback
    if not data then
        data = {Name="BlockSquare", Transform={scaleX=1, scaleY=1, scaleZ=1},
            ColorDiffuse={r=0,g=0,b=0,a=0}}
        fallback, width = title, limit
    end
    local piece = place(key, data, x, -.59, z, true)
    width = width + 5 * size
    arrows(piece, width, size)
    -- TTS measures classic buttons in 1/482 of a table inch at unit scale.
    bind(piece, title, hint, true, math.ceil(width * 482) + 100, fallback)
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
            label(key .. ":count", x, z - 1.19, summary(dealt, kept[owner] or 0), 28, gold, owner)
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
    if not step then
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
            if s.manualTraitors then guide = "Deal by hand. Drop unwanted cards face down on the table."
            elseif waiting(s, "deal") then guide = dealHint
            else guide = "Keep your choices. Drop the rest on the table face down." end
        elseif s.treachery == 0 then
            guide = "Each faction gets one Fate card."
        elseif waiting(s, "treachery") then
            guide = dealHint
        else
            guide = "Keep your starting hand secret."
        end
    elseif kind == "forces" or kind == "storm" then
        z = Tabletop.phaseHeadingZ + (kind == "forces" and 2.73 or 1.52)
        if kind == "storm" then
            guide = "The two nearest players secretly pick 0 to 20.\nTheir total moves the storm."
        elseif play.turns and #play.turns.done < #play.order then
            guide = "Turn a crest to see starting areas.\nPlace troops, then flip your crest when ready."
        else
            guide = "Everyone is ready. Flip the gold phase icon (F)."
        end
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
    label("guide", 0, z, guide, (kind == "forces" or kind == "storm") and 31 or 38, bone)
    if nextStep then label("advance", 0, nextZ, nextStep, 42, gold) else retire("advance") end
end

function OpeningRail.show(play, step)
    watching, pending = nil, nil
    OpeningRail.guide(play, step)
    local traitors = step and step.kind == "traitors"
    local dealing = traitors or (step and step.kind == "treachery")
    local s = play.opening
    local manual = traitors and s.manualTraitors
    local treachery = dealing and not traitors and s.treachery ~= 0
    local fate = dealing and not traitors and s.fate
    for key in pairs(objects) do
        local seat = (traitors or treachery) and not manual and (key:match("^seat%d+$") or key:match("^seat%d+:count$"))
        local deal = traitors and not manual and key == "deal"
        local skills = traitors and s.skillBeside and key == "skills"
        local hands = treachery and key == "treachery"
        local indicator = fate and key == "fate"
        if not (seat or deal or skills or hands or indicator or key == "guide" or key == "advance") then retire(key) end
    end
    if not dealing or not play.order or #play.order == 0 then return end
    local lower = #play.order > 8 and -5.95 or -4.8
    if not manual and (traitors or treachery) then seatsFor(play, traitors) end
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
