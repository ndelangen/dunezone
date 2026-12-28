-- Real pieces occupy the empty centre until the first territory arrives.
-- Only the transparent hit areas use TTS buttons. The crests are the same
-- printed tokens used for storm order.
local OpeningRail = {}
local prefix = "dz:opening:"
local objects, watching, pending = {}
local gold, bone, ink = "#EABA71", "#F5E9BA", "#211914"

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
            local current = key:match("^seat%d+$") or key:match("^seat%d+:count$")
                or key == "deal" or key == "deal:label" or key == "skills" or key == "skills:label"
                or key == "treachery" or key == "treachery:label" or key == "fate" or key == "fate:label"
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
    piece.TextTool.setValue(text)
end

local function bind(piece, name, description, active)
    piece.setName(name)
    piece.setDescription(description)
    if piece.clearButtons then piece.clearButtons() end
    if not active or not piece.createButton then return end
    local clear = {0,0,0,0}
    piece.createButton({
        click_function="openingAction", function_owner=Global, label="", tooltip=name .. "\n" .. description,
        width=310, height=310, font_size=1, position={0,.145,0},
        color=clear, hover_color=clear, press_color=clear
    })
end

local function control(key, x, z, icon, title, hint, tint)
    local data = Medal.control("/vector/" .. icon .. ".svg", 2.15, tint or bone, ink)
    local piece = place(key, data, x, .635, z, true)
    bind(piece, title, hint, true)
    label(key .. ":label", x, z - 1.22, title, 30, tint or bone)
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
        local hint = "The host or " .. seats[seat] .. " can deal this hand."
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

function OpeningRail.show(play, step)
    watching, pending = nil, nil
    local traitors = step and step.kind == "traitors"
    local dealing = traitors or (step and step.kind == "treachery")
    local s = play.opening
    local manual = traitors and s.manualTraitors
    local treachery = dealing and not traitors and s.treachery ~= 0
    local fate = dealing and not traitors and s.fate
    -- Reuse the printed crests across both deals. Retire obsolete controls
    -- even when the save already contains this step's pieces.
    for key in pairs(objects) do
        local seat = (traitors or treachery) and not manual and (key:match("^seat%d+$") or key:match("^seat%d+:count$"))
        local deal = traitors and not manual and (key == "deal" or key == "deal:label")
        local skills = traitors and s.skillBeside and (key == "skills" or key == "skills:label")
        local hands = treachery and (key == "treachery" or key == "treachery:label")
        local indicator = fate and (key == "fate" or key == "fate:label")
        if not dealing or not (seat or deal or skills or hands or indicator) then retire(key) end
    end
    if not dealing or not play.order or #play.order == 0 then return end
    local lower = #play.order > 8 and -5.95 or -4.8
    if not manual and (traitors or treachery) then seatsFor(play, traitors) end
    if traitors then
        if not manual then
            control("deal", s.skillBeside and -3 or 0, lower, "icon/hand", "Deal " .. s.count .. " traitors each",
                "Shuffle and deal to every faction still waiting. Click a crest for one hand.", gold)
        end
        if s.skillBeside then
            control("skills", manual and 0 or 3, lower, "generic/leader-skills", "Deal 2 leader-skills each",
                "Deal two leader skills to every faction still waiting.", gold)
        end
    else
        if treachery then
            control("treachery", fate and -3 or 0, lower, "icon/treachery", "Deal starting hands",
                "Deal each faction its starting cards. Click a crest for one faction.", gold)
        end
        if fate then
            control("fate", treachery and 3 or 0, lower, "icon/fate", "Deal 1 fate to each",
                "Deal one Fate card per faction. This leaves starting hand sizes unchanged.", gold)
        end
    end
end

return OpeningRail
