local Result = {}
local x, z = -setupAxis, setupAxis
local gold, aqua = Pieces.tint("#EABA71"), Pieces.tint("#78D1CA")
local parts, rows, turning = {}, {}, false
local nominees, rimSeats = {}, {}

local function available(play)
    if not play.order or #play.order == 0 or not play.phases or #play.phases == 0 then return false end
    local setup = play.opening
    if setup and setup.steps[setup.index] then return false end
    local phase = play.phases[1 + (play.phaseStep or 0) % #play.phases]
    return play.suddenDeath or (phase.id == "mentat-pause" and not phase.before)
end

local function name(seat)
    return rows[seat].name:gsub("[%[%]<>]", ""):gsub("%s+", " ")
end

local function sentence(s)
    if #s.seats == 0 then return "No winner" end
    if #s.seats == 1 then return name(s.seats[1]) .. " won" end
    local names = {}
    for i, seat in ipairs(s.seats) do names[i] = name(seat) end
    local last = table.remove(names)
    return table.concat(names, ", ") .. " and " .. last .. " won as an alliance"
end

-- Follow the rim from the wreath toward the treachery bay.
local function spot(i, count)
    local radius = ({19.4, 20.36, 18.44})[1 + math.floor((i - 1) / 6)]
    local a = math.rad(50.5 + (count <= 2 and 4.2 or 3.1) * ((i - 1) % 6))
    return {-radius * math.sin(a), 0.58, radius * math.cos(a)}
end

local function held(object)
    return object.held_by_color and object.held_by_color ~= ""
end

local function part(key, data, p)
    local object = parts[key]
    if not object or object.isDestroyed() then
        data.GMNotes = "dz:result:" .. key
        data.Sticky, data.Grid, data.Snap, data.Hands, data.DragSelectable = false, false, false, false, false
        local t = data.Transform
        t.posX, t.posY, t.posZ = p[1], p[2], p[3]
        object = spawnObjectData({data = data})
        parts[key] = object
        object.interactable = not data.Locked
    elseif not held(object) then
        local t = data.Transform
        if data.Locked then object.interactable = false end
        Motion.home(object, p, {t.rotX, t.rotY, t.rotZ})
    end
    return object
end

local function show(play)
    local s = play.result
    local chosen = s and s.seats or nominees
    local caption = "Victory"
    local source = play.suddenDeath and "the rim" or "the turn track"
    local hint = "Drop crests from " .. source .. " here. Flip with no crests to declare no winner."
    if play.result then
        if s.kind == "alliance" then caption = "Alliance won"
        elseif s.kind == "faction" then caption = "Winner"
        else caption = "No winner" end
        hint = sentence(s) .. ". " .. s.by .. " declared the result. Flip to continue playing."
    elseif #nominees > 0 then
        if #chosen == 1 then caption = "One faction" else caption = #chosen .. " allies" end
        hint = "Add crests, flip to declare victory or turn to cancel."
    end
    local coin = parts.coin
    coin.setName(caption)
    coin.setDescription(hint)
    coin.setColorTint(play.result and aqua or gold)
    local title = caption
    if play.result and #chosen > 0 then
        local names = {}
        for i, seat in ipairs(chosen) do names[i] = name(seat) end
        local winners = table.concat(names, " + ")
        if #winners <= 24 then title = winners end
    end
    local size = math.min(1, 17 / #title)
    parts.title.setScale({size, size, size})
    parts.title.TextTool.setValue(title)
    local keep = {coin = true, title = true}
    for i, seat in ipairs(chosen) do
        local row, key = rows[seat], tostring(seat)
        local width = #chosen <= 2 and 1.24 or 0.84
        local data = Pieces.tile(name(seat), row.token, nil, width, false, row.color)
        data.HideWhenFaceDown = false
        local crest = part(key, data, spot(i, #chosen))
        crest.setScale({width / 2, 1, width / 2})
        crest.setDescription(play.result and hint or "Move this crest away to withdraw the nomination.")
        if play.result then crest.highlightOn(gold) else crest.highlightOff() end
        keep[key] = true
    end
    for key, object in pairs(parts) do
        if not keep[key] then
            if not object.isDestroyed() then object.destruct() end
            parts[key] = nil
        end
    end
end

function Result.phase(play)
    local active = available(play)
    -- Older saves included the unfinished selection. Only declared results persist.
    play.ending, nominees = nil, {}
    parts, rows, rimSeats, turning = {}, {}, {}, false
    for _, object in ipairs(getObjects()) do
        local tag = object.getGMNotes() or ""
        if active and play.suddenDeath then
            local seat = tonumber(tag:match("^dz:faction:(%d+)$"))
            if seat then rimSeats[object.getGUID()] = seat end
        end
        local key = tag:match("^dz:result:(.+)$")
        if key then
            if active and not parts[key] then parts[key] = object else object.destruct() end
        end
    end
    if not active then
        play.result = nil
        return
    end
    for _, row in ipairs(play.order) do rows[row.seat] = row end
    part("title", {
        Name = "3DText", Locked = true, Tooltip = false,
        Text = {Text = "Victory", colorstate = gold, fontSize = 27},
        Transform = {rotX = 90, rotY = -45, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
    }, {x - 0.98, 0.54, z + 0.98})
    local coin = part("coin", {
        Name = "backgammon_piece_white", ColorDiffuse = gold,
        Transform = {rotX = 0, rotY = 0, rotZ = 0, scaleX = 1.89, scaleY = 0.9, scaleZ = 1.89}
    }, {x, 0.63, z})
    Pieces.relief(coin, "/vector/icon/wreath.svg", 1.18, 0.104, Pieces.tint("#291C12"))
    show(play)
end

local function keyOf(object)
    local key = (object.getGMNotes() or ""):match("^dz:result:(.+)$")
    local part = key and parts[key]
    if part and not part.isDestroyed() and part.getGUID() == object.getGUID() then return key end
    return nil
end

-- A declared result pauses the phase track. Losing its physical resume
-- control must never leave the table stuck at Mentat Pause.
function Result.destroy(object, play)
    local key = (object.getGMNotes() or ""):match("^dz:result:(.+)$")
    if not key or not parts[key] or parts[key].getGUID() ~= object.getGUID() then return end
    local previous = parts
    Wait.frames(function()
        if parts ~= previous or not parts[key] or not parts[key].isDestroyed() then return end
        if key == "coin" or key == "title" then Result.phase(play) else show(play) end
    end, 1)
end

local function home(coin)
    if held(coin) then return end
    Motion.home(coin, {x, 0.63, z}, {0, 0, 0})
end

function Result.drop(object, play, color)
    if not parts.coin or parts.coin.isDestroyed() then return end
    local key = keyOf(object)
    if key == "coin" then home(object) return true end
    local p = object.getPosition()
    if key and tonumber(key) then
        if not play.result and Tabletop.participating(color) then
            for i, seat in ipairs(nominees) do
                local q = spot(i, #nominees)
                if seat == tonumber(key) and (p.x - q[1])^2 + (p.z - q[3])^2 > 0.55^2 then
                    table.remove(nominees, i)
                    break
                end
            end
        end
        show(play)
        return true
    end
    local seat
    if play.suddenDeath then seat = rimSeats[object.getGUID()] else seat = Order.seat(object) end
    if not seat or not rows[seat] or held(parts.coin) or Tabletop.privateZone(parts.coin) then return end
    local q = parts.coin.getPosition()
    if (p.x - q.x)^2 + (p.z - q.z)^2 > 0.96^2 or (q.x - x)^2 + (q.z - z)^2 > 0.4^2 then return end
    -- The public crest always goes back to its original place with its readiness unchanged.
    if play.suddenDeath then Ring.home(object, play, seat) else Order.phase(play) end
    if play.result or turning or not Tabletop.participating(color) then return true end
    for _, other in ipairs(nominees) do if seat == other then return true end end
    nominees[#nominees + 1] = seat
    show(play)
    return true
end

function Result.rotate(object, flip, oldFlip, play, color)
    local key = keyOf(object)
    if not key then return end
    if key ~= "coin" then
        Wait.frames(function()
            if not object.isDestroyed() and keyOf(object) then show(play) end
        end, 16)
        return true
    end
    if turning then return true end
    local p = object.getPosition()
    if held(object) or Tabletop.privateZone(object) or (p.x - x)^2 + (p.z - z)^2 > 0.4^2 then
        Wait.frames(function()
            if not object.isDestroyed() and keyOf(object) then home(object) end
        end, 16)
        return true
    end
    turning = true
    if Tabletop.participating(color) then
        if flip ~= oldFlip then
            if play.result then
                play.turns, play.result = play.result.turns, nil
                Order.phase(play)
                printToAll(color .. " resumed play.", aqua)
            elseif play.battle then
                Tabletop.notify("Finish the battle before declaring a result.", color)
            else
                local kind = #nominees == 0 and "none" or #nominees == 1 and "faction" or "alliance"
                play.result = {seats = nominees, kind = kind, by = color, turns = play.suddenDeath and play.turns or nil}
                nominees = {}
                Order.phase(play)
                printToAll(sentence(play.result) .. ". " .. color .. " declared the result.", gold)
            end
        else
            nominees = {}
        end
        show(play)
    end
    Wait.frames(function()
        if object.isDestroyed() or not keyOf(object) then return end
        turning = false
        home(object)
    end, 16)
    return true
end

return Result
