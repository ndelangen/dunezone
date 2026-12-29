local Seating = {}
local changing, lateMove
local initialFrames, pollInterval, responseTimeout = 3, 0.1, 8
local palette = {}
for _, color in ipairs(available) do palette[color] = true end

-- Only the ordered color names cross a save boundary. An old save has none.
function Seating.resize(count, previous)
    local result, used = {}, {}
    for i = 1, count do
        local color = previous and previous[i]
        if palette[color] and not used[color] then
            result[i], used[color] = color, true
        end
    end
    local nextColor = 1
    for i = 1, count do
        if not result[i] then
            while used[available[nextColor]] do nextColor = nextColor + 1 end
            result[i] = available[nextColor]
            nextColor = nextColor + 1
        end
    end
    return result
end

function Seating.occupant(color)
    local player = Player[color]
    if not player or not player.seated then return false end
    local id = player.steam_id
    if id and id ~= "" and id ~= "0" and id ~= 0 then return id end
    return true
end

local function keepOccupied(current, count)
    if count >= #current then return current end
    local kept = {table.unpack(current)}
    for i = #kept, 1, -1 do
        local color = kept[i]
        if not Seating.occupant(color) and not Tabletop.handHasItems(color) then
            table.remove(kept, i)
            if #kept == count then return kept end
        end
    end
    return kept
end

-- A fresh table can grow to fit everyone already seated in hotseat.
function Seating.fresh()
    return keepOccupied(available, 6)
end

function Seating.compact(current, count)
    local kept = keepOccupied(current, count)
    if #kept > count then return nil, #kept end
    return kept
end

local function costs(pick, current, colors)
    local order, first, n = {}, nil, 0
    for _, color in ipairs(pick.preferredColors or {}) do
        if palette[color] and not order[color] then
            n = n + 1
            order[color], first = n, first or color
        end
    end
    local theme = pick.color and pick.color:match("^#%x%x%x%x%x%x") and Pieces.tint(pick.color)
    local reference = theme or (first and stringColorToRGB(first))
    local row = {}
    for j, color in ipairs(colors) do
        -- Each priority outweighs the sum of all lower ones across 16 chairs.
        -- Maximize first choices, then listed choices, then their printed order.
        local rank = order[color]
        local score = color == current and 0 or 1
        if first and color ~= first then score = score + 1e13 end
        if first and not rank then score = score + 1e11 end
        if rank then score = score + rank * 1e8 end
        if reference then
            local rgb = stringColorToRGB(color)
            local distance = (reference.r - rgb.r)^2 + (reference.g - rgb.g)^2 + (reference.b - rgb.b)^2
            score = score + math.floor(distance * 65025 + 0.5) * 20
        end
        row[j] = score
    end
    return row
end

-- Rectangular Hungarian assignment. A contested first choice can go to the
-- faction without a good alternative, regardless of which seat was dealt first.
local function match(matrix, colors)
    local owner, via, rowPrice, columnPrice = {}, {}, {}, {[0] = 0}
    for j in ipairs(colors) do owner[j], columnPrice[j] = 0, 0 end
    for i in ipairs(matrix) do
        owner[0], rowPrice[i] = i, 0
        local seen, slack, column = {}, {}, 0
        repeat
            seen[column] = true
            local row, delta, nextColumn = owner[column], math.huge, nil
            for j in ipairs(colors) do
                if not seen[j] then
                    local cost = matrix[row][j] - rowPrice[row] - columnPrice[j]
                    if not slack[j] or cost < slack[j] then slack[j], via[j] = cost, column end
                    if slack[j] < delta then delta, nextColumn = slack[j], j end
                end
            end
            for j = 0, #colors do
                if seen[j] then
                    rowPrice[owner[j]] = rowPrice[owner[j]] + delta
                    columnPrice[j] = columnPrice[j] - delta
                else
                    slack[j] = slack[j] - delta
                end
            end
            column = nextColumn
        until owner[column] == 0
        repeat
            local previous = via[column]
            owner[column], column = owner[previous], previous
        until column == 0
    end
    local result = {}
    for j, color in ipairs(colors) do
        if owner[j] ~= 0 then result[owner[j]] = color end
    end
    return result
end

local function plan(picks)
    local managed, colors, matrix = {}, {}, {}
    for _, color in ipairs(seats) do managed[color] = true end
    for _, color in ipairs(available) do
        if managed[color] or not Seating.occupant(color) then colors[#colors+1] = color end
    end
    for i, current in ipairs(seats) do matrix[i] = costs(picks[i], current, colors) end
    return match(matrix, colors), colors
end

-- Walk chains into empty colors first. A remaining cycle needs one vacant
-- player color. Never use Grey or Black, even for an intermediate step.
local function schedule(target, colors, players)
    local moves, current, taken = {}, {}, {}
    for i, color in ipairs(seats) do
        if players[i] then current[i], taken[color] = color, true end
    end
    local spare
    while true do
        local first, seat, to
        for i, color in ipairs(target) do
            if current[i] and current[i] ~= color then
                first = first or i
                if not taken[color] then seat, to = i, color break end
            end
        end
        if not first then return moves, spare end
        if not seat then
            for _, color in ipairs(colors) do
                if not taken[color] then spare = color break end
            end
            if not spare then return end
            seat, to = first, spare
        end
        local from = current[seat]
        moves[#moves+1] = {seat = seat, from = from, to = to}
        current[seat], taken[from], taken[to] = to, nil, true
    end
end

function Seating.busy()
    return changing ~= nil
end

function Seating.pending()
    return lateMove
end

-- Saves and color events can run between a successful API call and its poll.
-- Keep real color selections separate from our own notifications, especially
-- for a guest whose Steam ID isn't available.
function Seating.observe(color)
    if not changing then
        local move = Seating.pending()
        if not move then return end
        if move.waiting() then return end
        local complete = move.complete
        lateMove = nil
        return complete()
    end
    if color and palette[color] then
        if changing.expected[color] then changing.expected[color] = nil
        else changing.unexpected[color] = true end
    end
    if changing.sync then changing.sync() end
end

function Seating.cancel()
    -- Redraft stops our polling, but TTS can still complete an accepted
    -- switch. Keep the pending move until the roster resolves it.
    if changing then
        Seating.observe()
        changing = nil
        Tabletop.assignHands(seats)
    end
end

function Seating.assign(picks, done)
    -- A trade can exchange factions while TTS is still switching colors.
    -- Keep watching that request and never issue a competing switch.
    if lateMove then return done() end
    local target, colors = plan(picks)
    local changed, players, hosts = false, {}, {}
    for i, color in ipairs(seats) do
        changed = changed or target[i] ~= color
        players[i], hosts[i] = Seating.occupant(color), Player[color].host
    end
    if not changed then return done() end
    local moves, spare = schedule(target, colors, players)
    if not moves then
        printToAll("All 16 colors are occupied. Everyone keeps their seat color.")
        return done()
    end
    if not Tabletop.prepareHands(target, spare) then
        printToAll("Seat colors stayed the same. Check the affected hands for cards or extra hand zones.")
        return done()
    end

    local request = {expected = {}, unexpected = {}}
    changing = request
    local function present(i, color)
        if players[i] == true and request.unexpected[color] then return false end
        local player = Player[color]
        return Seating.occupant(color) == players[i]
            and (not players[i] or (player.color == color and player.host == hosts[i]))
    end
    local function finish(success)
        if success then
            for i, color in ipairs(target) do seats[i] = color end
        else
            printToAll("TTS couldn’t switch every color. Use the seat colors shown on the table.")
        end
        Tabletop.assignHands(seats)
        -- Color notifications can trail the actual change by a frame.
        Wait.frames(function()
            if changing ~= request then return end
            changing = nil
            done()
        end, 2)
    end
    local function step(index, undo)
        if changing ~= request then return end
        local move = moves[index]
        local function refused()
            if undo then return finish(false) end
            return step(index - 1, true)
        end
        if not move then
            if not undo then
                for i, color in ipairs(target) do
                    if not present(i, color) then return refused() end
                end
            end
            return finish(not undo)
        end
        local i, from, to = move.seat, move.from, move.to
        if undo then from, to = to, from end
        local function handsBusy()
            return Tabletop.handHasItems(from) or Tabletop.handHasItems(to)
        end
        if seats[i] ~= from or not present(i, from) or Seating.occupant(to)
            or handsBusy() then return refused() end
        -- Commit only verified moves. Even a refused rollback leaves each
        -- player in control of their original physical chair.
        local blocked
        local function sync()
            if seats[i] ~= from or Seating.occupant(from) == players[i] or not present(i, to) then return end
            if handsBusy() then blocked = true return end
            for j, color in ipairs(seats) do
                if color == to then seats[j] = from break end
            end
            seats[i], request.sync = to, nil
            return true
        end
        request.sync = sync
        request.expected[to] = true
        local ok, accepted = pcall(function() return Player[from].changeColor(to) end)
        local function confirm(polls)
            if changing ~= request then return end
            if request.sync then request.sync() end
            if not request.sync then return step(index + (undo and -1 or 1), undo) end
            if blocked then
                request.sync = nil
                return finish(false)
            end
            if not ok or not accepted then
                request.sync, request.expected[to] = nil, nil
                return refused()
            end
            -- Acknowledgement can precede both the roster and the event.
            -- Poll the first few frames, then use a frame-rate independent timeout.
            local function poll() confirm(polls + 1) end
            if polls < initialFrames then return Wait.frames(poll, 1) end
            if (polls - initialFrames) * pollInterval < responseTimeout then
                return Wait.time(poll, pollInterval)
            end

            -- An accepted move may still land. Never roll another player back
            -- into its destination. Release the table with the verified colors.
            -- Only the same identified player can complete this last move.
            request.sync = nil
            local function waiting()
                local arriving = Seating.occupant(to)
                -- TTS can report the departure one frame before the arrival.
                if not arriving and not Seating.occupant(from) then return true end
                return present(i, from) and (not arriving or arriving == players[i])
            end
            if waiting() then
                lateMove = {from = from, to = to, waiting = waiting}
                lateMove.complete = function()
                    if players[i] ~= true and not Seating.occupant(from) and sync() then
                        Tabletop.assignHands(seats)
                        return true
                    end
                end
            end
            finish(false)
        end
        confirm(0)
    end
    -- Let TTS register new hand zones before checking the live roster again.
    Wait.frames(function()
        if changing ~= request then return end
        for i, color in ipairs(seats) do
            if not present(i, color) then return finish(false) end
        end
        step(1, false)
    end, 2)
end

return Seating
