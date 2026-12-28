local Result = {}
local x, z = -12.98, 13.16
local gold, aqua = Pieces.tint("#EABA71"), Pieces.tint("#78D1CA")
local parts, rows, turning = {}, {}, false

local function mentat(play)
    if not play.order or #play.order == 0 or not play.phases or #play.phases == 0 then return false end
    local setup = play.opening
    if setup and setup.steps[setup.index] then return false end
    local phase = play.phases[1 + (play.phaseStep or 0) % #play.phases]
    return phase.id == "mentat-pause" and not phase.before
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

-- Centre a single winner or a pair under the wreath. Larger alliances
-- follow the board rim, clear of the ready track and treachery deck.
local function spot(i, count)
    if count <= 2 then return {x + (i - (count + 1) / 2) * 1.41, 0.58, z - 1.75} end
    local radius = ({18.55, 19.7, 17.4})[1 + math.floor((i - 1) / 6)]
    local a = math.rad(50.5 + 3.1 * ((i - 1) % 6))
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
    elseif not held(object) then
        local t = data.Transform
        object.setRotationSmooth({t.rotX, t.rotY, t.rotZ}, false, true)
        object.setPositionSmooth(p, false, true)
    end
    object.interactable = not data.Locked
    return object
end

local function show(play)
    local s = play.result or play.ending
    local chosen = s and s.seats or {}
    local caption = "Victory"
    local hint = "Drop crests from the turn track here. Flip with no crests to declare no winner."
    if play.result then
        if s.kind == "alliance" then caption = "Alliance won"
        elseif s.kind == "faction" then caption = "Winner"
        else caption = "No winner" end
        hint = sentence(s) .. ". " .. s.by .. " declared the result. Flip to continue playing."
    elseif play.ending then
        if #chosen == 1 then caption = "One faction" else caption = #chosen .. " allies" end
        hint = s.by .. " can add crests, flip to declare victory or turn to cancel."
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
    local active = mentat(play)
    -- A new phase or reload can have a different player at the same seat.
    play.ending = nil
    parts, rows, turning = {}, {}, false
    for _, object in ipairs(getObjects()) do
        local key = (object.getGMNotes() or ""):match("^dz:result:(.+)$")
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
        Transform = {rotX = 90, rotY = 0, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1}
    }, {x, 0.54, z + 1.52})
    local coin = part("coin", {
        Name = "backgammon_piece_white", ColorDiffuse = gold,
        Transform = {rotX = 0, rotY = 0, rotZ = 0, scaleX = 1.89, scaleY = 0.9, scaleZ = 1.89}
    }, {x, 0.63, z})
    Pieces.relief(coin, "/vector/icon/wreath.svg", 1.18, 0.104, Pieces.tint("#291C12"))
    show(play)
end

-- A saved outcome belongs to the table. An unfinished selection belongs to
-- the player arranging it and expires when that player gives up the seat.
function Result.check(play, changed)
    local by = play.ending and play.ending.by
    if by and (changed == by or not Player[by] or not Player[by].seated) then
        play.ending = nil
        if parts.coin and not parts.coin.isDestroyed() then show(play) end
    end
end

local function player(play, color)
    if not Player[color] or not Player[color].seated then return false end
    local by = play.ending and play.ending.by
    if by and by ~= color and Player[by] and Player[by].seated then
        printToColor(by .. " is naming the winner.", color)
        return false
    end
    for seat in pairs(rows) do if seats[seat] == color then return true end end
    return false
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
    coin.setRotation({0, 0, 0})
    coin.setPosition({x, 0.63, z})
    coin.setVelocity({0, 0, 0})
    coin.setAngularVelocity({0, 0, 0})
end

function Result.drop(object, play, color)
    if not parts.coin or parts.coin.isDestroyed() then return end
    local key = keyOf(object)
    if key == "coin" then home(object) return true end
    local p = object.getPosition()
    if key and tonumber(key) then
        if play.ending and player(play, color) then
            local chosen = play.ending.seats
            for i, seat in ipairs(chosen) do
                local q = spot(i, #chosen)
                if seat == tonumber(key) and (p.x - q[1])^2 + (p.z - q[3])^2 > 0.55^2 then
                    table.remove(chosen, i)
                    if #chosen == 0 then play.ending = nil end
                    break
                end
            end
        end
        show(play)
        return true
    end
    local seat = Order.seat(object)
    if not seat or not rows[seat] or held(parts.coin) or Tabletop.privateZone(parts.coin) then return end
    local q = parts.coin.getPosition()
    if (p.x - q.x)^2 + (p.z - q.z)^2 > 0.96^2 or (q.x - x)^2 + (q.z - z)^2 > 0.4^2 then return end
    -- The public crest always goes back to its original place with its readiness unchanged.
    Order.phase(play)
    if play.result or turning or not player(play, color) then return true end
    local s = play.ending or {seats = {}}
    for _, other in ipairs(s.seats) do if seat == other then return true end end
    s.by, s.seats[#s.seats + 1] = color, seat
    play.ending = s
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
    if player(play, color) then
        if flip ~= oldFlip then
            if play.result then
                play.result, play.turns = nil, nil
                Order.phase(play)
                printToAll(color .. " resumed play.", aqua)
            else
                local chosen = play.ending and play.ending.seats or {}
                local kind = #chosen == 0 and "none" or #chosen == 1 and "faction" or "alliance"
                play.ending, play.result = nil, {seats = chosen, kind = kind, by = color}
                Order.phase(play)
                printToAll(sentence(play.result) .. ". " .. color .. " declared the result.", gold)
            end
        elseif play.ending then
            play.ending = nil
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
