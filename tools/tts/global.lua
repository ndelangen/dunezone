local state = {stage = "welcome", page = 1}
local stages = {welcome = Welcome, draft = Draft, swap = Swapping}

local function message(text)
    local stage = stages[state.stage]
    if stage then stage.message(text) else printToAll(text) end
end

local function fail(text)
    state.busy = false
    SetupProgress.clear()
    if state.stage == "swap" then Swapping.loading(false) end
    if state.stage == "welcome" then Welcome.loading(nil) end
    message(text)
end

local function protect(callback, ...)
    local ok, problem = pcall(callback, ...)
    if not ok then
        log(tostring(problem))
        fail("Could not read the setup. Check the game log and try again.")
    end
end

-- The Worker shares the cache across tables. A loaded game keeps its own pieces.
local function get(path, done, openDraft, observe)
    local url, first = api .. path .. ".json", nil
    local owner = state
    local function finish(value, code)
        if not done then
            if owner == state and owner.rules == first then protect(Draft.artworkLoaded, owner) end
            return
        end
        local callback = done
        done = nil
        protect(callback, value, code)
    end
    local function fetch(page)
        local target = page and url .. "?files=" .. page or url
        local snapshot = first and first.fileSnapshot
        if snapshot ~= nil then
            if type(snapshot) ~= "string" or #snapshot ~= 64 or not snapshot:match("^[0-9a-f]+$") then
                return finish(first, 200)
            end
            target = target .. "&snapshot=" .. snapshot
        end
        local answered = false
        local pending = WebRequest.get(target, function(request)
            answered = true
            if not done and (state ~= owner or state.rules ~= first) then return end
            local code = request.response_code or 0
            if observe then observe(nil, code) end
            if request.is_error or code ~= 200 then
                -- A cold publisher can take longer to prepare files than TTS waits.
                -- Retry the plain catalogue once. Later pages only add file URLs.
                if first then return finish(first, 200) end
                if page and (code < 400 or code == 408 or code >= 500) then return fetch() end
                return finish(nil, code)
            end
            local ok, value = pcall(JSON.decode, request.text)
            if not ok or type(value) ~= "table" then return finish(first, first and 200 or 502) end
            if snapshot and value.fileSnapshot ~= snapshot then return finish(first, 200) end
            first = first or value
            Files.include(value.files)
            local more = value.nextFilePage
            if page and type(more) == "number" and more > page and more <= 32 and more % 1 == 0 then
                -- A new draft only shows linked families. Saved selections
                -- and borrowed assets can need any page before setup opens.
                if page == 1 and openDraft and value.draftReady and value.fileSnapshot and Draft.hasArtwork(value) then
                    owner.fetchingCrests = true
                    finish(first, 200)
                end
                return fetch(more)
            end
            finish(first, 200)
        end)
        -- A retry or the next page can start inside a synchronous callback.
        if observe and not answered then observe(pending) end
    end
    -- Edition PDFs recheck access on each read and have no file map.
    if path:match("^rulebooks/") then return fetch() end
    fetch(1)
end

-- Frame the host's view without moving the other cameras.
local function frameSetup(stage, gathering)
    Rulebooks.start(stage, state.library, nil, get)
    if not Player.getPlayers then return end
    local distance, z = 29, 0
    -- Leave room for the open sheet and rulebooks on either side of the draft.
    if stage == "draft" then distance, z = 46, 0 end
    if stage == "swap" then distance, z = 2.12 * Tabletop.radius(#seats) + 10, -5 end
    local function frame()
        if stage ~= state.stage then return end
        for _, player in ipairs(Player.getPlayers()) do
            if player.host and player.seated then
                player.lookAt({position = {0, 0.81, z}, pitch = stage == "draft" and 76 or 70, yaw = 0, distance = distance})
            end
        end
    end
    if gathering and Time and Time.time then Wait.time(frame, 2.08)
    else Wait.frames(frame, 12) end
end

local function assetPath(entry)
    assert(entry.type:match("^[%a%-]+$") and entry.slug:match("^[%w%-]+$"), "Invalid asset reference.")
    return "assets/" .. entry.type .. "/" .. entry.slug
end

-- Each Begin gets a fresh token. A seat change cancels it, even if the
-- table starts again before the old requests finish.
local function building(attempt)
    if state.busy ~= attempt then return false end
    Swapping.check(state)
    return state.busy == attempt
end

-- Three concurrent reads keep a large draft from opening a connection per piece.
local function batch(requests, label, done)
    local attempt = state.busy
    local remaining, nextIndex, stopped = #requests, 0, false
    local values = {}
    SetupProgress.stage(label, 0, remaining)
    local function step()
        if stopped then return end
        nextIndex = nextIndex + 1
        local item = requests[nextIndex]
        if not item then return end
        get(item.path, function(value, code)
            if stopped or not building(attempt) then return end
            if not value and not item.fallback and not (item.allowMissing and code == 404) then
                stopped = true
                return fail("Could not load " .. item.name .. ". Try setting up again.")
            end
            values[item.path] = value
            remaining = remaining - 1
            if remaining == 0 then return done(values) end
            SetupProgress.stage(label, #requests - remaining, #requests)
            step()
        end)
    end
    for i = 1, math.min(3, remaining) do step() end
end

local function indexFor(list, slug)
    for i, entry in ipairs(list) do if entry.slug == slug then return i end end
end

local function setSeats(n, playing, previous)
    seats = Seating.resize(n, previous or seats)
    Tabletop.setup(seats, playing)
    if playing then Tabletop.privacy(seats) end
end

local function resize(n)
    if n < 2 or n > #available then return fail("Choose between 2 and " .. #available .. " seats.") end
    local kept, needed = Seating.compact(seats, n)
    if not kept then return fail(needed .. " seats have players or cards. Choose at least " .. needed .. ".") end
    setSeats(n, false, kept)
    Draft.show(state)
end

local function boardChoice(skinId)
    local source = state.rules.board or (state.supplement and state.supplement.board)
    state.board = source and source.asset
    state.skinFingerprint = source and source.skinFingerprint
    state.skins = source and source.skins or {}
    state.skin, state.skinIndex = nil, 0
    for i, skin in ipairs(state.skins) do
        if skin.id == skinId then state.skin, state.skinIndex = skin, i end
    end
end

-- A redraw can leave the ruleset and map in different cache generations.
-- Older responses omit both fingerprints and keep their original behaviour.
local function checkSkins(s, map)
    if s.skinFingerprint == map.skinFingerprint then return end
    if s.skin then printToAll("The skin may not fit this board. Using Classic.") end
    s.skins, s.skin, s.skinIndex = {}, nil, 0
end

-- Preview downloads never block the deal. Begin still validates the current
-- board and skin, including a skin that failed to load during the draft.
local function preview()
    local s, board = state, state.board
    if not board then s.preview = nil return Draft.skin(s) end
    local sample = s.preview
    if not sample or sample.source ~= board then
        sample = {source = board, ready = {}}
        s.preview = sample
    end
    if sample.model then
        checkSkins(s, sample.model)
    elseif not sample.loading then
        sample.loading = true
        get("boards/" .. board.slug, function(data)
            sample.loading = nil
            if s ~= state or s.stage ~= "draft" or s.preview ~= sample or not data or data.id ~= board.id then return end
            checkSkins(s, data)
            sample.model = data
            Draft.skin(s)
        end)
    end
    local skin = s.skin
    if skin and sample.ready[skin] == nil then
        -- false means pending. A failed request can retry on reselection.
        sample.ready[skin] = false
        WebRequest.head(Pieces.skin(skin), function(request)
            if state ~= s or s.preview ~= sample then return end
            sample.ready[skin] = not request.is_error and request.response_code == 200 or nil
            Draft.skin(s)
        end)
    end
    Draft.skin(s)
end

local function restoreSwap(saved)
    if not saved or saved.stage ~= "swap" or not state.board or (saved.extra and not state.supplement) then
        return false
    end
    local picks, used, guests = {}, {}, {}
    for _, pick in ipairs(saved.picks or {}) do
        for _, row in ipairs(state.rules.factions) do
            local candidate = state.lookup[row.slug]
            if row.id == pick.id and candidate and seats[pick.seat] and not used[candidate.family] then
                local copy = {ready = pick.ready}
                for k,v in pairs(row) do copy[k] = v end
                picks[pick.seat], used[candidate.family] = copy, true
                guests[pick.seat] = pick.guest
            end
        end
    end
    for i = 1,#seats do if not picks[i] then return false end end
    state.stage, state.picks, state.offers = "swap", picks, saved.offers
    Swapping.create(state, true, guests)
    return true
end

local borrowRetry = "Source unavailable. Flip to retry or turn to choose another."

-- Keep state.pending intact so saving on the retry screen preserves the trade.
local function retrySave()
    state.catalogue = nil
    Welcome.create(state)
    return fail("Flip the coin to retry this save.")
end

-- Keep the headings, controls and crest models on separate frames. The
-- ruleset remains busy until every input has a matching draft slot.
local function placeFactions(draft, saved)
    Draft.show(draft, nil, 1)
    draft.busy = false
    SetupProgress.stage("Laying out factions", nil, nil, Draft.landed)
    frameSetup("draft")
    preview()
    state.pending = nil
    if state.failedExtra then
        message(borrowRetry)
    elseif saved and saved.extra and not state.supplement then
        message("The extra ruleset is unavailable. Turn the top right symbol to choose another.")
    elseif saved and saved.stage == "swap" then
        message(state.board and "A faction changed. Check the pool and deal again." or
            "The board is unavailable. Flip Rulesets to choose another.")
    end
end

local function placeControls(draft, saved)
    Draft.controls(draft)
    Wait.frames(function()
        if state == draft then protect(placeFactions, draft, saved) end
    end, 1)
end

local function rules(index, supplement, saved)
    local rule = state.catalogue.rulesets[index]
    if not supplement and not saved and rule.ready ~= true and not state.allRulesets then
        return message("Choose Show all rulesets to play with borrowed pieces.")
    end
    if not supplement and not saved and state.pending and state.pending.rule == rule.slug then
        saved = state.pending
    end
    -- The previous board's preview may finish while the supplement loads.
    local failed = state.failedExtra
    local retry
    if supplement and failed and failed.index == index then retry = failed.restore end
    local selected = saved and saved.skin or (supplement and state.skin and state.skin.id)
    if retry and not state.rules.board then selected = retry.skin end
    state.busy = true
    SetupProgress.stage(supplement and "Loading borrowed pieces" or "Loading factions")
    if state.stage == "welcome" then Welcome.loading("Preparing the draft") end
    message("Loading " .. rule.name)
    get("rulesets/" .. rule.id, function(data)
        -- A draft can choose a replacement. A trade must retry the save to
        -- keep the factions already assigned to seats.
        if not data and (not supplement or (saved and saved.stage == "swap")) then
            if saved then return retrySave() end
            return fail("Ruleset unavailable. Flip to retry.")
        end
        if supplement then
            -- Browse past a failed source without replacing the one in use.
            -- On reload the saved slug has already resolved to its new index.
            if data then
                state.supplement, state.extraIndex, state.failedExtra = data, index, nil
            else
                -- The source is not active yet. Keep its saved settings across
                -- retries without applying the skin to a different board.
                local restore = saved and {extra = saved.extra, skin = saved.skin} or retry
                state.failedExtra = {index = index, restore = restore}
                if not saved then return fail(borrowRetry) end
            end
        else
            state.rules = data
            state.borrowDecks = rule.ready == false or (saved and saved.extra ~= nil)
            state.library = {slug = rule.slug, name = rule.name, cover = rule.cover, index = index, books = rule.books}
            state.supplement, state.extraIndex = nil, 0
            Draft.prepare(state, saved)
            if saved and saved.extra then
                local extra = indexFor(state.catalogue.rulesets, saved.extra)
                if extra then return rules(extra, true, saved) end
                if saved.stage == "swap" then return retrySave() end
            end
        end
        boardChoice(selected)
        -- New tables show the first skin offered by this board. A saved
        -- Classic board has no skin ID and must stay untextured on reload.
        if not saved and not supplement and state.skins[1] then
            state.skin, state.skinIndex = state.skins[1], 1
        end
        state.busy = false
        if supplement and not saved then
            SetupProgress.clear()
            Draft.show(state)
            return preview()
        end
        Welcome.clear()
        if saved then SetupProgress.clear() end
        if restoreSwap(saved) then
            state.pending = nil
            frameSetup("swap")
            return
        end
        state.stage, state.busy = "draft", true
        local draft = state
        Draft.prepareTable(draft)
        Wait.frames(function()
            if state == draft then protect(placeControls, draft, saved) end
        end, 1)
    end, not saved and not supplement)
end

local function refresh(saved)
    state = {stage = "welcome", busy = true, pending = saved, page = saved and saved.page or 1,
        allRulesets = saved and saved.allRulesets or nil}
    local opening = state
    Welcome.create(state)
    frameSetup("welcome")
    local function received(data, code)
        if state ~= opening then return end
        if not data or not data.rulesets or not data.rulesets[1] then
            if code == 0 then
                return fail("Could not reach dune.zone. Flip the coin to retry.\nIf prompted, the host must allow web requests.")
            end
            return fail("Flip the coin to reload the catalogue.")
        end
        state.catalogue, state.busy = data, false
        local index = saved and saved.rule and indexFor(data.rulesets, saved.rule)
        if index then
            return rules(index, false, saved)
        end
        Welcome.create(state)
        SetupProgress.stage("Setting out rulesets", nil, nil, Welcome.landed)
        if saved and saved.rule then message("That ruleset is unavailable. Choose a ruleset.") else state.pending = nil end
    end
    -- Let the instructions render before TTS can open its permission dialog.
    local observe = SetupProgress.connect(Welcome.downloading)
    Wait.frames(function()
        if state ~= opening then return end
        -- Native chat is available even while TTS is still building the panel.
        if UI.loading then printToAll((Welcome.permission:gsub("\n", " "))) end
        get("catalogue", received, nil, observe)
    end, 2)
end

-- Saved locks and runtime interaction are separate in TTS. Apply the same
-- policy to loaded objects and to a fresh deal as each piece arrives.
local function scenery(piece)
    local tag = piece.getGMNotes() or ""
    local owner = tag:match("^dz:mount:(%a+):")
    if owner then
        Tabletop.onlyFor(piece, owner)
        piece.interactable = false
    elseif tag == "dz:map" or tag == "dz:hand" or tag == "dz:private" or tag:match("^dz:terrain:%d+$")
        or tag:match("^dz:planet:%d+:%d+$")
        or tag:match("^dz:receive:%d+$") or tag:match("^dz:bribes:%d+$")
        or tag:match("^dz:alliancePlate:%d+$") or tag:match("^dz:offerLabel:%d+$") then
        piece.interactable = false
    end
end

local function fixture(tag)
    return tag == "dz:case" or (tag and tag:match("^dz:shield:%d+$"))
end

local function prepareMap(play)
    Opening.order(play)
    if Layout.beforeForces(play) then Layout.cover(play) end
    for _, piece in ipairs(getObjects()) do
        if fixture(piece.getGMNotes()) then Motion.unstow(piece, true) end
        scenery(piece)
    end
    Inlay.start(play)
    Rulebooks.start("play", play.library, play, get)
    if not play.queue then Ring.start(play) end
    Decks.start(play)
    SharedCase.dock(not Decks.placed())
end

local function startStations(play)
    Phase.start(play)
    Plan.start(play)
    Wheel.start(play)
    Payments.start(play)
    Alliance.start(play)
    Layout.stations(play)
    Tanks.start(play, not Decks.placed())
    Order.phase(play)
    Revival.phase(play)
    Result.phase(play)
    Layout.reveal(play)
end

-- TTS saves a piece as soon as it spawns. Its callback may arrive much
-- later. Only unspawned pieces belong in the saved queue.
local function placePiece(data, play, pending)
    local crest = Ring.stage(data, play.count)
    local t = data.Transform
    local destination = {t.posX, t.posY, t.posZ}
    local covered = Layout.beforeForces(play) and Layout.reserveTag(data.GMNotes)
    local hidden = crest or Decks.defer(play, data) or Layout.deferStation(play, data.GMNotes)
        or Discoveries.defer(play, data.GMNotes, play.ring and Decks.placed())
    local locked = data.Locked
    local wheel = (data.GMNotes or ""):match("^dz:wheel:")
    local loose = (not locked or wheel) and not covered and not hidden
    local owner = loose and Tabletop.dealOwner(data.GMNotes)
    -- Translucent felt shows a model for a frame when TTS applies its
    -- texture. Load it beyond the rim, including on the host's screen.
    local fixed = locked and fixture(data.GMNotes)
    local territory = tonumber((data.GMNotes or ""):match("^dz:terrain:(%d+)$"))
    local face = territory and play.details and play.details[territory]
    if owner or covered or hidden or fixed or (face and face.landing and Layout.beforeForces(play)) then
        t.posX, t.posY, t.posZ = table.unpack(Motion.below)
    elseif loose then
        t.posY = t.posY + 1.5
    end
    data.Locked = true
    pending[data] = true
    local function landed(object)
        if object.isDestroyed() or state.play ~= play then pending[data] = nil return end
        local function ready()
            if wheel then Wheel.pin(object, play) end
            if owner then Tabletop.shieldDeal(object, owner, true) end
            pending[data] = nil
        end
        if loose then
            if owner then
                Tabletop.shieldDeal(object, owner)
                object.setPosition({destination[1], destination[2]+1.5, destination[3]})
            end
            Motion.home(object, destination, nil, ready)
        else
            Payments.bind(object, play)
            -- Custom meshes can reset their visibility as they finish loading.
            if not Layout.beforeForces(play) then Terrain.paint(object, play)
            elseif (data.GMNotes or ""):match("^dz:terrain:%d+$") then Tabletop.onlyFor(object) end
            if covered or hidden then Motion.stow(object, locked == true, destination) end
            ready()
        end
    end
    local function spawned(object)
        if not fixed then return landed(object) end
        -- The spawn callback can precede both the start of the texture
        -- download and the frame that applies it to the shield.
        Wait.frames(function()
            Motion.loaded({object}, function()
                Wait.frames(function()
                    if state.play == play and not object.isDestroyed() then Motion.unstow(object, true) end
                    landed(object)
                end, 2)
            end)
        end, 2)
    end
    local ok, piece = pcall(spawnObjectData, {data = data, callback_function = spawned})
    if not ok or not piece then
        t.posX, t.posY, t.posZ = table.unpack(destination)
        data.Locked = locked
        return false
    end
    scenery(piece)
    if owner then Tabletop.shieldDeal(piece) end
    if fixed or covered or hidden then Motion.stow(piece, locked == true, destination) end
    if (data.GMNotes or ""):match("^dz:terrain:%d+$") and Layout.beforeForces(play) then Tabletop.onlyFor(piece) end
    if loose then Motion.stage(piece, destination, locked) end
    if pending[data] then pending[data] = piece end
    return true
end

local function seatMenus(play)
    local items = Layout.itemCases()
    Shield.start(play, function(seat, view, toggleView, own, toggleOwn)
        local case = items[seat]
        if not case or case.isDestroyed() then return end
        case.clearContextMenu()
        case.addContextMenuItem("Open bidder", function(color)
            if state.play == play then Decks.openBidder(play, color) end
        end)
        case.addContextMenuItem("Toggle rulebooks", function(color) Rulebooks.toggle(color, get) end)
        case.addContextMenuItem("Toggle table guide", Rulebooks.toggleGuide)
        case.addContextMenuItem("Toggle territory names for me", function(color)
            if state.play == play and Tabletop.participating(color) then Lettering.toggleNames(play, color) end
        end)
        if own then case.addContextMenuItem(own, toggleOwn) end
        case.addContextMenuItem(view, toggleView)
    end)
end

local function deal(play, resuming, nextStep)
    local queue, pending = play.queue or {}, {}
    -- Loaded saves lose the old callbacks, but TTS can still be building
    -- those models. Count them against the same budget as new pieces.
    local restored = {}
    if resuming and play.queue then
        for _, piece in ipairs(getObjects()) do
            -- The private dials can still be landing after the ring is in place.
            local owner = Tabletop.dealOwner(piece.getGMNotes())
            if owner then Tabletop.shieldDeal(piece, owner, true) end
            Motion.resumeSpawn(piece)
            if (piece.getGMNotes() or ""):match("^dz:") and (piece.spawning or piece.loading_custom) then
                restored[#restored + 1] = piece
            end
        end
    end
    local previous, idle, total = 0, 0, #queue + #restored
    local function step()
        if state.play ~= play then return end
        for i = #restored, 1, -1 do
            local piece = restored[i]
            if piece.isDestroyed() or not (piece.spawning or piece.loading_custom) then
                table.remove(restored, i)
            end
        end
        local loading, waiting = #restored, restored[1]
        for data, piece in pairs(pending) do
            if piece.isDestroyed() then pending[data] = nil
            else
                waiting = waiting or piece
                loading = loading + 1
            end
        end
        if #queue == 0 and loading == 0 then
            if total > 0 then SetupProgress.stage("Setting out pieces", total, total) end
            -- Spread the name plates across the existing settling time.
            local settleFrames = 15
            if Layout.beforeForces(play) then Layout.preload(play, settleFrames) end
            return Wait.frames(function()
                if state.play ~= play then return end
                if nextStep then
                    play.queue, play.assembling = nil, nil
                    return nextStep()
                end
                SetupProgress.clear()
                if not Layout.beforeForces(play) then Terrain.finish(play) end
                if play.queue then
                    if Layout.beforeForces(play) then Layout.cover(play) end
                    Ring.start(play)
                    -- A queued case can still carry an older table's position.
                    SharedCase.dock(not Decks.placed())
                end
                play.queue, play.assembling = nil, nil
                Discoveries.start(play, Decks.placed())
                Layout.stations(play)
                Layout.reveal(play)
                Storm.refresh(play)
                CrestMenu.start(play)
                seatMenus(play)
                Leaders.start(play)
                Snaps.start(play)
                if resuming then
                    for _, piece in ipairs(getObjects()) do
                        if not Leaders.drop(piece, play, true) then Tanks.orient(piece, play) end
                    end
                end
                Prediction.start(play)
                Opening.start(play)
                Battle.start(play, resuming)
                state.restoring = nil
            end, settleFrames)
        end
        local remaining = #queue + loading
        if remaining ~= previous then SetupProgress.stage("Setting out pieces", total - remaining, total) end
        idle = remaining == previous and idle + 1 or 0
        previous = remaining
        if idle == 1800 and waiting then
            local name = waiting.getName() or ""
            if name == "" then name = "piece " .. waiting.getGUID() end
            printToAll("Still loading " .. name .. ". If setup stalls, save this table and reload it.")
        end

        -- Pace models by frame, and cap outstanding downloads on a cold
        -- client. A large deck or case gets the whole frame to itself.
        local budget = math.min(4, 16 - loading)
        for i = 1, budget do
            local data = queue[1]
            if not data then break end
            local heavy = data.ContainedObjects and #data.ContainedObjects >= 10
            if heavy and i > 1 then break end
            if not placePiece(data, play, pending) then
                SetupProgress.clear()
                printToAll("Setup paused. Reload this save to continue dealing.")
                return
            end
            table.remove(queue, 1)
            if heavy then break end
        end
        Wait.frames(step, 1)
    end
    step()
end

-- An opening transition reuses the bounded loader. Only a fresh table
-- or a reload needs to rebuild seat menus and restore player state.
function Opening.loadStep(play, done)
    if not play.later then return done() end
    local batch, placing = Layout.batch(play, play.later)
    if #batch == 0 then return done() end
    play.queue, play.assembling = batch, placing or nil
    if placing then Layout.cover(play) end
    Phase.setupTitle(play)
    deal(play, false, done)
end

local function composePhases(kits)
    local extra, phases = {}, {}
    for _, kit in ipairs(kits) do
        for _, entry in ipairs(kit.definition.data.extraPhases or {}) do
            if entry.before ~= "traitors" and entry.before ~= "forces" then
                entry.seat = kit.seat
                entry.order = #extra + 1
                extra[#extra + 1] = entry
            end
        end
    end
    for _, standard in ipairs(state.catalogue.phases) do
        for _, entry in ipairs(extra) do
            if entry.before == standard.id then phases[#phases + 1] = entry end
        end
        phases[#phases + 1] = standard
    end
    return phases
end

local function spawn(board, kits, shared, spice, issues)
    local plan, roster, warnings = Layout.plan(board, kits, shared, spice, state.skin, state.rules.battleDialing)
    local discoveryCases = Discoveries.plan(plan, shared)
    local phases = composePhases(kits)
    local opening = Opening.prepare(kits, plan, issues)
    for i, part in ipairs(board.territories) do
        if part.type == "polar" and board.labels[i] then board.labels[i].polar = true end
    end
    for _, issue in ipairs(issues) do warnings[#warnings + 1] = issue end
    local play = {
        count = #seats, seats = seats, inlays = Inlay.prepare(kits), storm = 5, sectors = board.sectors, labels = board.labels,
        roster = roster, queue = plan, phases = phases, tanks = Tanks.roster(kits, plan), boardId = board.id,
        opening = opening, predictions = Prediction.prepare(kits), order = Order.prepare(kits, state.lookup), auction = Decks.prepare(kits), dials = Forces.prepare(kits),
        previews = Plan.prepare(plan),
        details = board.details, skin = state.skin, library = state.library, discoveryCases = discoveryCases,
        title = state.rules.ruleset.name .. " / " .. board.name
    }
    Phase.order(phases, play.storm, play.count)
    local base = table.remove(plan, 1)
    Opening.order(play)
    play.queue = (Layout.batch(play, plan))
    base.GMNotes = "dz:map"
    if Layout.beforeForces(play) then base.Transform.posY = base.Transform.posY - 5 end
    base.Description = play.title .. "\n" .. table.concat(roster, "\n") .. "\n" .. table.concat(warnings, "\n")
    local attempt = state.busy
    local support = spawnObjectData({data = base, callback_function = function(map)
        if not building(attempt) then return map.destruct() end
        play.map = map.getGUID()
        state = {play = play}
        Swapping.clear(true)
        Tabletop.privacy(seats)
        Discoveries.start(play, Decks.stage(play) == "all")
        prepareMap(play)
        for _, issue in ipairs(warnings) do printToAll(issue, {1, 0.72, 0.32}) end
        -- Keep the private zones and deck trays off the frame that creates
        -- the phase track and revival stations.
        Wait.frames(function()
            if state.play ~= play then return end
            startStations(play)
            deal(play)
        end, 1)
    end})
    if not support and state.busy == attempt then return fail("Could not place the board. Click Start to retry.") end
    if support and Layout.beforeForces(play) then Tabletop.onlyFor(support) end
end

-- Only a complete deck can tell us whether every card is a storm card.
local function stormCards(supply)
    if not supply or supply.membersTruncated or not (supply.members and supply.members[1]) then return nil end
    for _, member in ipairs(supply.members) do
        if member.asset.type ~= "card-storm" then return false end
    end
    return true
end

-- Match Play's order. A deck linked in both slots belongs only in the storm well.
local function chooseStorm(data, issues)
    local custom
    for _, entry in ipairs(state.rules.slots) do
        if entry.slot == "storm" or entry.slot == "custom" then
            local allStorm = stormCards(data[assetPath(entry.asset)])
            if entry.slot == "storm" then
                -- Let the normal card checks report missing or incomplete publications.
                if allStorm ~= false then return entry end
                issues[#issues + 1] = "Skipped " .. entry.asset.name .. ". The storm deck needs storm cards only."
            elseif not custom and allStorm then
                custom = entry
            end
        end
    end
    return custom
end

-- First try the chosen ruleset. A second ruleset can supply missing or unusable core decks.
local function supplies(board, kits)
    local requests, seen, candidate = {}, {}, false
    local function add(asset, fallback)
        local path = assetPath(asset)
        if not seen[path] then
            local item = {path = path, name = asset.name or asset.slug, allowMissing = true, fallback = fallback}
            seen[path] = item
            requests[#requests + 1] = item
        elseif not fallback then seen[path].fallback = false end
        return path
    end
    local default, fate = state.rules.defaultStorm, nil
    for _, entry in ipairs(state.rules.slots) do
        if entry.slot == "storm" or entry.slot == "custom" then candidate = true end
        if entry.slot == "fate" then fate = assetPath(entry.asset) end
        add(entry.asset)
    end
    if default and not candidate then add(default, true) end
    local spice = add({type = "token-disc", slug = "spice"})
    seen[spice].allowMissing = false
    for _, kit in ipairs(kits) do
        for _, extra in ipairs(kit.definition.data.extras) do add(extra) end
    end
    batch(requests, "Loading decks", function(data)
        local decks, issues, filled, failed = {}, {}, {}, {}
        local function place(asset, slot, destination, edge)
            local supply = data[assetPath(asset)]
            local ok, piece = pcall(Pieces.asset, supply, edge)
            if not ok or (slot == "storm" and not stormCards(supply)) then return false end
            if slot then
                piece.GMNotes = "dz:supply:" .. slot
                Decks.annotate(piece, supply, slot)
                piece.supplySlot = slot
                if supply.asset.type == "deck" then piece.Nickname = supply.asset.name end
                filled[slot] = true
                if Discoveries.collect(destination, piece, supply, slot) then return true end
                if Extras.collect(destination, piece, supply, slot) then return true end
            end
            destination[#destination + 1] = piece
            return true
        end
        local function take(asset, slot, destination, edge)
            if place(asset, slot, destination, edge) then return end
            local name = asset.name or asset.slug
            issues[#issues + 1] = "Unavailable piece / " .. name
            if slot == "spice" or slot == "treachery" then failed[slot] = true
            elseif asset.type == "deck" or asset.type:match("^card%-") then failed.card = name end
        end
        local storm = chooseStorm(data, issues)
        for _, entry in ipairs(state.rules.slots) do
            local duplicate = entry.slot == "custom" and (assetPath(entry.asset) == fate
                or (storm and assetPath(entry.asset) == assetPath(storm.asset)))
            if entry == storm then take(entry.asset, "storm", decks)
            elseif entry.slot ~= "storm" and not duplicate then take(entry.asset, entry.slot, decks) end
        end
        for _, kit in ipairs(kits) do
            for _, extra in ipairs(kit.definition.data.extras) do
                take(extra, nil, kit.extras, kit.definition.data.themeColor)
            end
        end
        -- Fetch the stock deck only if no custom or slotted deck can replace it.
        requests = {}
        if default and not storm then add(default, true) end
        local extra = {}
        for _, entry in ipairs(state.supplement and state.supplement.slots or {}) do
            local slot = entry.slot
            if (slot == "spice" or slot == "treachery") and not filled[slot] then
                extra[#extra + 1] = entry
                add(entry.asset)
            end
        end
        local function finish(values)
            for path, value in pairs(values) do data[path] = value end
            -- As in Play, omit an unavailable stock fallback. An explicitly chosen copy still goes through take.
            if default and not storm then place(default, "storm", decks) end
            for _, entry in ipairs(extra) do take(entry.asset, entry.slot, decks) end
            -- An empty slot may be intentional. A failed publication never is.
            if failed.card then return fail("Could not load " .. failed.card .. ". Click Start to retry.") end
            for _, slot in ipairs({"spice", "treachery"}) do
                if not filled[slot] then
                    if failed[slot] then
                        state.failedDecks = failed
                        return fail("Could not load the " .. slot .. " deck. Click Start to retry or Redraft to borrow one.")
                    end
                    issues[#issues + 1] = "Playing without a " .. slot .. " deck."
                end
            end
            SetupProgress.stage("Preparing the table")
            spawn(board, kits, decks, data[spice], issues)
        end
        if #requests == 0 then return finish({}) end
        batch(requests, "Loading extra decks", finish)
    end)
end

local function build()
    if not state.board then return fail("No board. Flip Rulesets to choose another.") end
    local board = state.board
    local requests = {{path = "boards/" .. board.slug, name = board.name}}
    for i = 1, #seats do
        local item = state.picks[i]
        if item then
            if not item.ready then return fail("Flip each seated crest to confirm.") end
            requests[#requests + 1] = {path = "factions/" .. item.id, name = item.name}
        end
    end
    if #requests ~= #seats + 1 then return fail("Redraft to fill every seat.") end
    local attempt = {}
    state.busy = attempt
    Swapping.loading(true)
    batch(requests, "Loading factions and board", function(data)
        local kits = {}
        for i = 1, #seats do
            local item = state.picks[i]
            if item then
                kits[#kits + 1] = {seat = i, variant = item, definition = data["factions/" .. item.id], extras = {}}
            end
        end
        local map = data[requests[1].path]
        if map.id ~= board.id then return fail("Board changed. Reload the catalogue.") end
        checkSkins(state, map)
        if not state.skin then return supplies(map, kits) end
        SetupProgress.stage("Checking board skin")
        WebRequest.head(Pieces.skin(state.skin), function(request)
            if not building(attempt) then return end
            if request.is_error or request.response_code ~= 200 then
                printToAll("Skin unavailable. Using the classic board.")
                state.skin = nil
            end
            protect(supplies, map, kits)
        end)
    end)
end

local function turn(key, step)
    if not key or state.busy then return end
    if state.stage == "welcome" then
        if key == "retry" then return refresh(state.pending) end
        return rules(key)
    end
    if state.stage == "swap" then
        if key == "start" then return build() end
        if key == "redraft" then
            Swapping.clear()
            state.stage, state.offers, state.picks = "draft", nil, nil
            Draft.create(state)
            preview()
            frameSetup("draft")
        end
        return
    end
    if key == "start" then
        if not state.board then return fail("Turn the top right symbol to borrow a map.") end
        local draw = Draft.deal(state)
        if not draw then return end
        state.stage = "swap"
        frameSetup("swap", true)
        Swapping.create(state, false, nil, draw)
        return Draft.clear(draw)
    elseif key == "rule" then
        SetupProgress.clear()
        Draft.clear()
        state = {stage = "welcome", catalogue = state.catalogue, page = 1, allRulesets = state.allRulesets}
        frameSetup("welcome")
        return Welcome.create(state)
    elseif key == "supply" then
        local current = state.failedExtra and state.failedExtra.index or state.extraIndex
        local index = (current + step) % (#state.catalogue.rulesets + 1)
        if index > 0 then return rules(index, true) end
        state.supplement, state.extraIndex, state.failedExtra = nil, 0, nil
        boardChoice(state.skin and state.skin.id)
        preview()
    elseif key == "count" then return resize(2 + (#seats - 2 + step) % (#available - 1))
    elseif key == "skin" then
        if #state.skins == 0 then return Draft.message("This ruleset offers only the classic board.") end
        state.skinIndex = (state.skinIndex + step) % (#state.skins + 1)
        state.skin = state.skins[state.skinIndex]
        return preview()
    else
        state.page = (state.page - 1 + step) % #state.pages + 1
        return Draft.show(state, nil, step)
    end
    Draft.show(state)
end

function onPlayerTurn(player, previous)
    BidJournal.changed()
    if state.play then
        if player and previous and player.color ~= previous.color then
            state.play.paymentTurn = (state.play.paymentTurn or 0) + 1
        end
        FirstStorm.changed(state.play, true)
        Prediction.changed(state.play)
    end
end

function onPlayerConnect()
    if state.play then
        FirstStorm.changed(state.play)
        Prediction.changed(state.play)
    end
end

function onPlayerChangeColor(color)
    BidJournal.changed(color)
    CrestMenu.changed(color)
    if state.play then
        Battle.check(state.play, color)
        if color == "Grey" then Plan.hideAll() end
        Plan.seatChange(color)
        FirstStorm.changed(state.play)
        Prediction.changed(state.play)
        Payments.cancel()
        Decks.cancelPayment(state.play)
        Wait.frames(function()
            if state.play then
                Battle.check(state.play)
                Plan.seatChange()
            end
        end, 1)
    end
    if state.stage == "swap" then
        Swapping.check(state, color)
        -- Grey doesn't name the vacated seat. Check again after TTS updates the roster.
        Wait.frames(function() Swapping.check(state) end, 1)
    end
end

function onPlayerDisconnect(player)
    BidJournal.changed(player.color)
    CrestMenu.changed(player.color)
    if state.stage == "swap" then Swapping.check(state, player.color, true) end
    if state.play then
        Battle.check(state.play, player.color)
        Plan.seatChange(player.color)
        FirstStorm.changed(state.play, false, player.color)
        Prediction.changed(state.play, player.color)
        Payments.cancel()
        Decks.cancelPayment(state.play)
    end
end

-- The floating controls take flips and turns in place. Veto a pickup
-- before TTS moves anything, including a player's multi-selection.
local function stationControl(object)
    if Forces.identify(object) then return true end
    return object.getGMNotes():match("^dz:wheel:")
end

local function fixedControl(play, object)
    if stationControl(object) then return true end
    if OpeningRail.action(object) then return true end
    if Phase.isCoin(object) or Revival.isTile(object) or (play.battle and BattleRail.key(object)) then return true end
    local opening = play.opening
    return opening and opening.steps[opening.index] and object.getGMNotes() == "dz:setup:coin"
end

local actions = {
    ["dz:welcome:scope"]="scope", ["dz:draft:scope"]="scope",
    ["dz:draft:start"]="start", ["dz:draft:random"]="random",
    ["dz:swap:start"]="start", ["dz:swap:redraft"]="redraft"
}

local function pressSetup(object, key, color)
    if state.busy or object.isDestroyed() or not object.interactable or object.getLock() then return end
    Flat.flash(object)
    if state.stage == "swap" then
        local nextStep = Swapping.press(state, object)
        if nextStep then turn(nextStep) end
    elseif state.stage == "draft" then
        if not Draft.isControl(object, key) or not Tabletop.participating(color) then return end
        if Draft.held() then return Draft.message("Set all crests down first.") end
        if key == "random" then return Draft.draw(state) end
        if key == "scope" then return Draft.toggleScope(state) end
        turn(key)
    elseif state.stage == "welcome" and Welcome.toggle(state, object, color) then
        Rulebooks.start("welcome")
        Welcome.create(state)
    end
end

function onPlayerAction(player, action, targets)
    if action == Player.Action.PickUp and not state.play then
        for _, object in ipairs(targets) do
            local key = actions[object.getGMNotes()]
            if key then
                if #targets == 1 then protect(pressSetup, object, key, player.color) end
                return false
            end
        end
    end
    if action == Player.Action.PickUp and state.play then
        -- A group drag must never activate a control or change a private plan.
        if #targets == 1 and not state.play.queue then
            local object = targets[1]
            local key, seat = OpeningRail.action(object)
            if key and not seat then
                Opening.press(state.play, object, player.color)
                return false
            end
            if Revival.isTile(object) then
                Revival.click(object, player.color, state.play)
                return false
            end
            if Forces.identify(object) then
                if not Motion.busy(object) then Wheel.increment(object, player.color, state.play) end
                return false
            end
            if Plan.press(object, player.color) then return false end
            if Battle.press(state.play, object, player.color) then return false end
        end
        for _, object in ipairs(targets) do
            local owner = (PlanPieces.owner(state.play, object))
            if owner and not PlanPieces.canPick(state.play, owner, player.color) then return false end
            if fixedControl(state.play, object) then return false end
        end
    end
    return true
end

function onObjectPickUp(color, object)
    if state.stage == "draft" then return Draft.pick(color, object) end
    if state.play then
        Alliance.pick(object)
        local blocked, owner = PlanPieces.pick(state.play, object, color)
        if blocked then return end
        if owner then Decks.liftCard(state.play, object, owner) end
        Returns.pick(state.play, object, color)
        Snaps.bind(object)
        Tanks.pick(object, state.play)
        -- Some inputs (including the creator CLI) skip the pickup veto.
        -- A forced release also runs the normal drop handler.
        if fixedControl(state.play, object) then
            Plan.hide(object)
            if object.drop then object.drop() end
            return
        end
        RevealFan.pick(object)
        if Beacon.pick(object, color) then return end
        Plan.hide(object)
    end
end

function bidChoice(player, button, id)
    if not state.play or (button ~= "-1" and button ~= "1") then return end
    local play, color = state.play, player.color
    -- Finish the native click before touching the dial or dealing its card.
    Wait.frames(function()
        if state.play == play then Decks.choose(play, color, id) end
    end, 1)
end

function bidHistory(player, button, id)
    if state.play and (button == "-1" or button == "1") then BidJournal.click(state.play, player.color, id) end
end

function onObjectPeek(object, color)
    if state.play then Decks.observe(state.play, object, color, "peek") end
end

function onObjectSearchStart(object, color)
    if state.play then Decks.observe(state.play, object, color, "search") end
end

function onObjectNumberTyped(object, color, number)
    if Motion.busy(object) then return true end
    if state.stage == "draft" and object.getGMNotes() == "dz:draft:count" then
        if not state.busy and Tabletop.participating(color) and not Draft.held() then
            protect(resize, number)
        end
        return true
    end
    if state.play then
        local play = state.play
        if play.queue and object.getGMNotes():match("^dz:") then return true end
        return Opening.number(object, color, number, play)
            or Storm.number(object, color, number, play) or Decks.number(object, color, number, play)
            or Revival.number(object, color, number, play)
            or Tanks.number(object, color, number, play)
            or Payments.number(object, color, number, play) or Wheel.number(object, color, number, play)
    end
end

function tryObjectEnterContainer(container, object)
    if SharedCase.moving(container) then return false end
    if Prediction.identify(container) then return false end
    if state.play then
        local tag = object.getGMNotes()
        if tag:match("^dz:beacon") or tag:match("^dz:battle:") or tag:match("^dz:revival:") then return false end
        if Prediction.identify(object)
            or tag:match("^dz:order:") or tag:match("^dz:faction:") or tag:match("^dz:result:")
            or tag:match("^dz:alliance:") then return false end
        return Discoveries.accept(container, object) and Payments.accept(container, object)
            and Wheel.accept(container, object, state.play) and SharedCase.accept(container, object, Extras.deposit)
    end
    return true
end

function onObjectCollisionEnter(object, collision)
    if state.play and collision then Alliance.contact(state.play, object, collision.collision_object) end
    RevealFan.touch(object)
end

function onObjectEnterContainer(container, object)
    SpiceSpot.changed(object)
    BidNeedle.stack(container)
    RevealFan.forget(object)
    OpeningRail.change(state.play, object)
    if state.play then
        Tanks.enter(container, object, state.play)
        Payments.enter(container, object)
    end
end

function onObjectLeaveContainer(container, object)
    OpeningRail.change(state.play, object)
    if state.play then
        if container.getGMNotes():match("^dz:purse:") or container.getGMNotes() == "dz:bank" then
            SpiceDelivery.withdrawn(object)
        end
        SharedCase.take(container, object)
        Returns.pick(state.play, object, object.held_by_color, container)
        Discoveries.leave(container, object)
        Tanks.leave(container, object, state.play)
    end
end

function onObjectEnterZone(zone, object)
    RevealFan.forget(object, zone)
    Tabletop.handPrivacy(zone, object, true)
    OpeningRail.change(state.play, object)
    if state.play and zone.getGMNotes() == "dz:private" then Plan.change(object) end
    if state.play then
        PlanPieces.enterHand(state.play, object, zone)
        Decks.handChange(zone, object, state.play)
    end
end

function onObjectLeaveZone(zone, object)
    if state.play then Returns.withdraw(state.play, zone, object) end
    Tabletop.handPrivacy(zone, object, false)
    OpeningRail.change(state.play, object)
    if state.play and zone.getGMNotes() == "dz:private" then Plan.hide(object) end
    if state.play then Decks.handChange(zone, object, state.play, true) end
end

function tryObjectRotate(object, spin, flip, color, oldSpin, oldFlip)
    if Motion.busy(object) then return false end
    local key = not state.play and actions[object.getGMNotes()]
    if key then
        if flip ~= oldFlip then protect(pressSetup, object, key, color) end
        return false
    end
    if state.play then
        if state.play.queue and object.getGMNotes():match("^dz:") then return false end
        if OpeningRail.action(object) then return false end
        if PlanPieces.owner(state.play, object) then return false end
        if math.abs(flip - oldFlip) == 180 and Returns.flip(state.play, object) then return false end
        if Phase.turn(object, state.play, color, spin, flip, oldSpin, oldFlip) then return false end
        if object.getGMNotes():match("^dz:beacon") then
            Beacon.turn(object, state.play, color, spin, flip, oldSpin, oldFlip)
            return false
        end
        if state.play.turns and state.play.turns.revival and Order.seat(object) then return false end
        if flip ~= oldFlip and Battle.flipPrivate(state.play, object, color) then return false end
        return Payments.tryRotate(object, color, flip, oldFlip)
           and Decks.tryRotate(object, flip, oldFlip, state.play, color)
           and Prediction.tryRotate(object, flip, oldFlip, state.play, color, spin, oldSpin)
           and Wheel.tryRotate(object, flip, oldFlip, state.play, color, spin, oldSpin)
    end
    return true
end

local function phaseChanged(play)
    Terrain.clearGuides(play)
    Payments.cancel()
    Wheel.phase(play)
    Opening.phase(play)
    Discoveries.phase(play)
    Prediction.phase(play)
    Decks.phase(play)
    Tanks.phase(play)
    Order.phase(play)
    Revival.phase(play)
    Result.phase(play)
    Battle.start(play)
end

function onUpdate()
    SetupProgress.tick()
    local play = state.play
    if not play then return end
    Alliance.tick(play, Time.delta_time)
    Decks.tick(play, Time.delta_time)
    if not state.restoring and Ring.tracking(play.turns) then
        Order.tick(play, Time.delta_time)
        if play.turns.battle and Beacon.held() then return end
        if Phase.finishTurns(play, Time.delta_time, Opening.canAdvance) then phaseChanged(play) end
    end
end

function lockBattlePlan(player, button, id)
    if not state.play or (button ~= "-1" and button ~= "1") then return end
    local wheel = Plan.lockTarget(player.color, id)
    if wheel then Battle.flipPrivate(state.play, wheel, player.color) end
end

function choosePrediction(player, _, id)
    Prediction.choose(player, id, state.play)
end

function chooseStormNumber(player, _, id)
    FirstStorm.choose(player, id)
end

function Phase.beginPlay(play)
    if not play.phases or #play.phases == 0 then
        Opening.phase(play)
        return Discoveries.phase(play)
    end
    Phase.start(play)
    phaseChanged(play)
end

function Phase.request(play, coin, color, delta)
    if state.play == play and Phase.step(play, coin, color, delta, Opening.canAdvance) then phaseChanged(play) end
end

function onObjectDrop(color, object)
    SpiceSpot.changed(object)
    BidNeedle.stack(object)
    if state.play then
        Decks.releaseCard(state.play, object)
        PlanPieces.drop(state.play, object, color, onObjectDrop)
    end
    OpeningRail.change(state.play, object)
    if state.play then Tanks.release(object, state.play) end
    if Motion.busy(object) then return end
    if state.play then
        local play = state.play
        if play.queue then return end
        if OpeningRail.drop(object) then return end
        if Returns.drop(play, object, color) then return end
        if Battle.drop(object, play, color) then return end
        if Prediction.drop(object, play) then return end
        if Alliance.drop(object, play, color) then return end
        if Result.drop(object, play, color) then return end
        if Revival.drop(object, play, color) then return end
        if Order.drop(object, play) then return end
        if Tabletop.stationsOpen(play) then
            Plan.change(object, color)
            if Wheel.drop(object, play, color) then
                Decks.releaseCard(play, object, true)
                return
            end
        end
        if Decks.handDrop(object, play, color) then return end
        Opening.drop(object, play, color)
        Phase.drop(object, play)
        Storm.drop(object, play)
        Decks.drop(object, play, color)
        if Tanks.drop(object, play, color) then return end
        if Leaders.drop(object, play) then return end
        Tanks.orient(object, play)
        local payer, handled = Payments.drop(object, play, color)
        if not handled then
            local moved, swapped = Ring.drop(object, play, color)
            if moved then
                Storm.refresh(play)
                FirstStorm.changed(play)
                Order.reorder(play, swapped)
                Alliance.reorder(play)
            end
        end
        if payer then
            Wheel.manual(play, payer)
            Decks.manualPayment(play, payer)
        end
        return
    end
    local key = stages[state.stage].drop(state, color, object)
    if key then protect(turn, key) end
end

function onObjectRotate(object, spin, flip, color, oldSpin, oldFlip)
    if Motion.busy(object) then return end
    if state.play then
        local play = state.play
        if play.queue then return end
        if Battle.rotate(object, spin, flip, color, oldSpin, oldFlip, play) then return end
        Prediction.rotate(object, flip, oldFlip, play, color)
        local previous = play.result
        if Result.rotate(object, flip, oldFlip, play, color) then
            if previous ~= play.result then
                Phase.refresh(play)
                if play.suddenDeath then
                    local phase = Phase.at(play)
                    if phase.id == "revival" then Revival.phase(play)
                    elseif phase.id == "battle" then Battle.start(play) end
                end
            end
            return
        end
        if Revival.rotate(object, spin, flip, color, oldSpin, oldFlip, play) then return end
        if Order.rotate(object, spin, flip, color, oldSpin, oldFlip, play) then
            Opening.ready(play)
            return
        end
        Opening.rotate(object, flip, oldFlip, play, color, spin, oldSpin)
        Storm.rotate(object, flip, oldFlip, play)
        Decks.rotate(object, flip, oldFlip, play, spin, oldSpin, color)
        Wheel.rotate(object, flip, oldFlip, play, color)
        Tanks.rotate(object, spin, flip, color, oldSpin, oldFlip, play)
        Tanks.orient(object, play)
        Payments.rotate(object, flip, oldFlip, play, color)
        return
    end
    local key, step = stages[state.stage].rotate(state, object, spin, flip, color, oldSpin, oldFlip)
    if key == "read" then return Rulebooks.preview(object, step, color, get) end
    if key == "ready" then
        return Swapping.whenReady(state, function() protect(turn, "start") end)
    end
    if key then protect(turn, key, step) end
end

-- Chat only selects an existing catalogue record. It can never set a network destination.
function searchFactions(object, color, value, editing)
    if state.stage ~= "draft" or not Draft.isControl(object, "search") then return end
    if not Tabletop.participating(color) or state.busy or Draft.held() then
        return object.editInput({index=0, value=state.search})
    end
    protect(Draft.search, state, value, editing)
end

function onChat(text, sender)
    if CrestMenu.chat(text, sender) then return false end
    if state.play or state.busy or stages[state.stage].held() then return end
    if state.stage == "draft" and (sender.host or sender.seated) and
        (text == "!find" or text:match("^!find%s")) then
        protect(Draft.search, state, text:sub(6):match("^%s*(.-)%s*$"))
        return false
    end
    local kind, slug = text:match("^https://dune%.zone/(%a+)/([%w%-]+)/?$")
    if state.stage == "draft" and kind == "factions" and (sender.host or sender.seated) then
        if not Draft.add(state, slug) then printToColor("That variant is unavailable.", sender.color) end
    elseif state.stage == "welcome" and kind == "rulesets" and state.catalogue and (sender.host or sender.seated) then
        local index = indexFor(state.catalogue.rulesets, slug)
        if index then rules(index) else message("That ruleset is unavailable.") end
    end
end

function onObjectStateChange(object, previous)
    if state.stage == "draft" then Draft.stateChanged(state, object, previous) end
end

function openingAction(object, color, alt)
    if state.play and not alt then Opening.press(state.play, object, color) end
end

function onObjectSpawn(object)
    BidNeedle.stack(object)
    if state.play then
        if object.getGMNotes():match("^dz:bribes:%d+$") then Medal.snap(object, SpiceSpot.loose, 180) end
        SpiceDelivery.bind(object)
        SharedCase.land(object)
        Tanks.change(object, state.play)
        Tanks.orient(object, state.play)
    end
end

function onObjectDestroy(object)
    SpiceSpot.changed(object)
    RevealFan.forget(object)
    Returns.destroy(object)
    OpeningRail.change(state.play, object)
    Motion.cancel(object)
    Rulebooks.destroy(object)
    if state.play then
        local _, owner = PlanPieces.pick(state.play, object, nil, true)
        Decks.releaseCard(state.play, object, owner ~= nil)
        Plan.hide(object)
        Alliance.destroy(object, state.play)
        Battle.destroy(object, state.play)
        Phase.destroy(object, state.play)
        Opening.destroy(object, state.play)
        Storm.destroy(object, state.play)
        Result.destroy(object, state.play)
        Tanks.change(object, state.play)
        Revival.destroy(object, state.play)
        return
    end
    local stage = stages[state.stage]
    if stage and stage.destroy then stage.destroy(state, object) end
end

function onLoad(saved)
    -- Saved custom models regain native colliders. Retire the old callout
    -- before restoring any motion or waiting for the board to load.
    BattleRail.restore()
    MoveClock.restore()
    Swapping.bind()
    Tabletop.turnsMenu()
    local data
    if saved and saved ~= "" then
        local ok, result = pcall(JSON.decode, saved)
        if not ok or not result then return end
        data = result
    end
    Files.dynamic = type(data and data.files) == "table" and data.files or {}
    if data then
        setSeats(data.count or 6, data.map, data.seats or {})
    else
        local initial = Seating.fresh()
        setSeats(#initial, false, initial)
    end
    if data then
        Pieces.clearUnattached()
        Pieces.resumeSheets(data.queue, data.later, data.sheetId)
    end
    if data and data.map then
        Motion.restore(data.moving)
        SharedCase.restore(data.queue)
        data.moving = nil
        -- onUpdate can run while the base or the saved pieces are still loading.
        state = {play = data, restoring = true}
        if not Tabletop.stationsOpen(data) then Layout.stations(data) end
        if Layout.beforeForces(data) then Layout.cover(data) end
        Phase.resume(data)
        Discoveries.start(data, Decks.stage(data) == "all")
        Sheets.restore()
        Layout.restoreBase(data, function()
            prepareMap(data)
            startStations(data)
            deal(data, true)
        end)
        return
    end
    if data then
        Draft.clear()
        Swapping.clear()
        -- A save can catch the map between spawn and the callback that starts play.
        -- The next Begin must start with an empty table.
        for _, object in ipairs(getObjects()) do
            if object.getGMNotes() == "dz:map" then object.destruct() end
        end
    end
    refresh(data)
end

function onSave()
    if state.play then
        local snapshot = {}
        for k, v in pairs(state.play) do snapshot[k] = v end
        snapshot.seats = seats
        snapshot.sheetId = Pieces.sheetId()
        snapshot.files = next(Files.dynamic) and Files.dynamic or nil
        snapshot.moving = Motion.save()
        return JSON.encode(snapshot)
    end
    if state.pending then return JSON.encode(state.pending) end
    if state.stage == "swap" then Swapping.check(state) end
    local picks = {}
    for i, item in pairs(state.picks or {}) do
        picks[#picks + 1] = {seat = i, id = item.id, ready = item.ready, guest = Swapping.guest(i)}
    end
    local restore = state.failedExtra and state.failedExtra.restore or {}
    local skin = state.skin and state.skin.id
    if not state.board then skin = restore.skin end
    return JSON.encode({
        count = #seats, seats = seats, draft = Draft.save(state), search = state.search, allFactions = state.allFactions,
        stage = state.stage, offers = state.offers, picks = picks, page = state.page, browsePage = state.browsePage,
        allRulesets = state.allRulesets,
        skin = skin,
        rule = state.rules and state.rules.ruleset.slug,
        extra = state.supplement and state.supplement.ruleset.slug or restore.extra
    })
end
