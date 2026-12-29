-- The shared case shows the bottom face in Search. A marked card hides it.
local SharedCase = {}
local cover = "dz:double-back"
local title = "More decks and tokens"
-- Fit the case's outer curve a quarter inch inside the map's 14.83-inch rim.
local openingScale = (14.83 - 0.25) / (2 * tanksPad.decksRadius - tanksPad.inner)
local openingZ = -tanksPad.decksRadius * openingScale
local packingMark = "dz:packing:"
local loadingBook = packingMark .. "book"
local function isCase(data)
    return data.Name == "Custom_Model_Bag" and data.GMNotes == "dz:case"
        and (data.Memo == "dz:shared" or data.Nickname == title)
end

function SharedCase.shared(piece)
    return piece and not piece.isDestroyed() and piece.getGMNotes() == "dz:case" and isCase(piece.getData())
end

-- The case owns the cover from construction to withdrawal. Setup and
-- other callers work with the real card count, including single cards.
local function doubleBack(back)
    local index = nextDeckId()
    return {
        Name="CardCustom", GMNotes=cover, HideWhenFaceDown=true, CardID=index*100,
        Transform={posX=0,posY=0,posZ=0,rotX=0,rotY=180,rotZ=180,scaleX=0.9,scaleY=0.9,scaleZ=0.9},
        CustomDeck={[tostring(index)]={
            FaceURL=back, BackURL=back, NumWidth=1, NumHeight=1,
            BackIsHidden=true, UniqueBack=false, Type=0
        }}
    }
end

function SharedCase.size(data)
    local cards = data.ContainedObjects
    if not cards then return 1 end
    return #cards - (cards[#cards] and cards[#cards].GMNotes == cover and 1 or 0)
end

local packing = {}
local issue = "Check the deck and the case. The cards are still on the table."

local private = Tabletop.inHandOrHidden

function SharedCase.find()
    for _, piece in ipairs(getObjects()) do
        if SharedCase.shared(piece) and not private(piece) then return piece end
    end
end

function SharedCase.ensure()
    local case = SharedCase.find()
    if case then return case end
    return spawnObjectData({data=SharedCase.case({})})
end

local function backOf(data)
    local cards = data.ContainedObjects
    local last = cards and cards[#cards] or data
    if not last.CardID then return end
    local key = math.floor(last.CardID / 100)
    for _, sheets in ipairs({last.CustomDeck or {}, data.CustomDeck or {}}) do
        local sheet = sheets[key] or sheets[tostring(key)]
        if sheet and sheet.BackURL and sheet.BackURL ~= "" then return sheet.BackURL, sheet.FaceURL end
    end
end

-- Protect stock supplies before the bag can be searched. A one-card
-- expansion travels as a deck of two and keeps its own data on extraction.
local function wrap(data)
    local single = data.Name == "CardCustom" or data.Name == "Card"
    if not single and data.Name ~= "Deck" and data.Name ~= "DeckCustom" then return end
    local contents = data.ContainedObjects
    if contents and contents[#contents] and contents[#contents].GMNotes == cover then return end
    local back = backOf(data)
    if not back then return end
    local guard = doubleBack(back)
    if single then
        local sheets = {}
        for id, sheet in pairs(data.CustomDeck) do sheets[id] = sheet end
        data = {
            Name="Deck", Nickname=data.Nickname, GMNotes=data.GMNotes, Transform=data.Transform,
            HideWhenFaceDown=true, DeckIDs={data.CardID}, CustomDeck=sheets, ContainedObjects={data}
        }
    end
    data.Transform.rotZ = 180
    for id, sheet in pairs(guard.CustomDeck) do data.CustomDeck[id] = sheet end
    table.insert(data.DeckIDs, guard.CardID)
    table.insert(data.ContainedObjects, guard)
    return data
end

local function prepare(case)
    local changed = false
    for i, data in ipairs(case.ContainedObjects or {}) do
        local deck = wrap(data)
        if deck then case.ContainedObjects[i], changed = deck, true end
    end
    return changed
end

local function protected(piece)
    if piece.type ~= "Deck" or not piece.is_face_down then return false end
    local list = piece.getObjects()
    if #list < 2 or list[#list].gm_notes ~= cover then return false end
    local back, face = backOf(piece.getData())
    return back ~= nil and face == back
end

-- Take only the marked card. A two-card deck becomes a single native card.
local function uncover(piece)
    if piece.isDestroyed() or piece.type ~= "Deck" then return piece end
    for _, card in ipairs(piece.getObjects()) do
        if card.gm_notes == cover then
            local removed = piece.takeObject({index=card.index, position=Motion.below, smooth=false})
            local remainder = piece.remainder
            if removed then removed.destruct() end
            return remainder or piece
        end
    end
    return piece
end

local function mark(piece)
    piece.memo, piece.interactable = packingMark .. (piece.memo or ""), false
    piece.setLock(true)
end

local function release(piece)
    local memo = piece.memo or ""
    if memo:sub(1, #packingMark) == packingMark then
        piece.memo, piece.interactable = memo:sub(#packingMark+1), true
        piece.setLock(false)
    end
end

-- Pull matching packs by descending index. Native handles can change
-- twice, on leaving Search and again when a singleton sheds its cover.
function SharedCase.withdraw(case, matches, spot, done, joining, resume)
    local piles = {}
    local function pin(piece)
        if joining then
            piece.memo, piece.interactable = joining, false
            piece.setLock(true)
        else mark(piece) end
    end
    if resume then
        for _, piece in ipairs(getObjects()) do
            if piece.memo == joining then piles[#piles + 1] = piece end
        end
    else
        local contents, height = case.getData().ContainedObjects or {}, spot[2]
        for i = #contents, 1, -1 do
            local data = contents[i]
            if matches(data) then
                local half = 0.0136 * math.max(1, #(data.ContainedObjects or {}))
                local pack = case.takeObject({index=i-1, position={spot[1], height+half, spot[3]},
                    rotation={0,180,180}, smooth=false})
                if pack then
                    pin(pack)
                    piles[#piles+1] = pack
                    height = height + 2*half + 0.03
                end
            end
        end
    end
    if #piles == 0 then done({}) return false end
    local function finish(failed)
        for _, piece in ipairs(piles) do
            if piece.isDestroyed() then failed = true
            else
                if joining and piece.memo == joining then
                    piece.memo, piece.interactable = "", true
                    piece.setLock(false)
                else release(piece) end
                if private(piece) then failed = true end
                if failed then SharedCase.land(piece) end
            end
        end
        if failed then done(nil) else done(piles) end
    end
    local function ready()
        for _, piece in ipairs(piles) do
            if not piece.isDestroyed() and piece.spawning then return false end
        end
        return true
    end
    local function failed() finish(true) end
    Wait.condition(function()
        for i, piece in ipairs(piles) do
            if piece.isDestroyed() or private(piece) then return failed() end
            local card = uncover(piece)
            if not card then return failed() end
            if card ~= piece then
                piles[i] = card
                pin(card)
            end
        end
        Wait.condition(function() finish(false) end, ready, 60, failed)
    end, ready, 60, failed)
    return true
end

-- TTS can replace a two-card deck during its flight out of Search. Inspect
-- the landed deck too, even if it has a new GUID and no longer has a name.
function SharedCase.land(piece)
    if piece.type ~= "Deck" then return end
    local function landed()
        if piece.isDestroyed() or (piece.memo or ""):match("^dz:joining%-")
            or (piece.memo or ""):sub(1, #packingMark) == packingMark then return end
        if piece.spawning or (piece.held_by_color and piece.held_by_color ~= "")
            or (piece.isSmoothMoving and piece.isSmoothMoving()) then
            return Wait.frames(landed, 2)
        end
        uncover(piece)
    end
    Wait.frames(landed, 8)
end

function SharedCase.take(container, piece)
    if piece.type == "Deck" and SharedCase.shared(container) then SharedCase.land(piece) end
end

-- A save can interrupt either side of the transfer. Restore loose cards only.
function SharedCase.restore(queue)
    for _, data in ipairs(queue or {}) do
        if isCase(data) then prepare(data) end
    end
    for _, piece in ipairs(getObjects()) do
        if piece.type == "Card" or piece.type == "Deck" then release(piece) end
        -- A save loses the callback that puts a late PDF into the case.
        -- The library reissues only copies that never made it inside.
        if piece.getGMNotes() == loadingBook then piece.destruct()
        elseif piece.type == "Card" and piece.getGMNotes() == cover then piece.destruct()
        elseif piece.type == "Deck" and not (piece.memo or ""):match("^dz:joining%-") then
            uncover(piece)
        elseif SharedCase.shared(piece) then
            -- Only legacy bags need replacement. Preserve their current
            -- transform and contents, including any homebrew additions.
            local data = piece.getData()
            if prepare(data) then
                local updated = spawnObjectData({data=data})
                if updated then piece.destruct() end
            end
        end
    end
end

-- Keep real cards in their original deck. TTS puts a lower card at the
-- bottom, including when a single remaining card becomes a new deck.
function SharedCase.store(case, pile, role, titleOverride, done)
    local original = pile.getData()
    local back = backOf(original)
    if not back or case.isDestroyed() then return done(issue) end
    local tag = role or original.GMNotes or ""
    local n = math.max(1, pile.getQuantity())
    local name = titleOverride or original.Nickname or ""
    Pieces.reserveSheets(original)
    -- If put back by hand, clear the case collider before adding the
    -- cover. Otherwise the new two-card deck can fall in before naming.
    local pos, target = pile.getPosition(), case.getPosition()
    if (pos.x-target.x)^2 + (pos.z-target.z)^2 < 9 then
        pile.setPosition({pos.x, target.y+3, pos.z})
    end
    local data = doubleBack(back)
    local t = data.Transform
    t.posX, t.posY, t.posZ = table.unpack(Motion.below)
    data.Locked = true
    local guard = spawnObjectData({data=data})
    if not guard then return done(issue) end
    guard.interactable = false
    Tabletop.onlyFor(guard)
    mark(pile)
    pile.setRotation({0, 180, 180})
    local function fail()
        if not guard.isDestroyed() then guard.destruct() end
        if not pile.isDestroyed() then
            release(pile)
            uncover(pile)
        end
        done(issue)
    end
    local function insert()
        if pile.isDestroyed() or guard.isDestroyed() or case.isDestroyed() then return fail() end
        local p = pile.getPosition()
        guard.setPosition({p.x, p.y - 1, p.z})
        guard.setLock(false)
        release(pile)
        local deck = pile.putObject(guard)
        if not deck then return fail() end
        pile = deck
        mark(pile)
        Wait.frames(function()
            if pile.isDestroyed() or case.isDestroyed() or pile.getQuantity() ~= n + 1
                or not protected(pile) then return fail() end
            pile.setName(name)
            pile.setGMNotes(tag)
            release(pile)
            local id = pile.getGUID()
            case.putObject(pile)
            Wait.frames(function()
                if not pile.isDestroyed() or case.isDestroyed() then return fail() end
                for _, item in ipairs(case.getObjects()) do
                    if item.guid == id then return done() end
                end
                fail()
            end, 2)
        end, 3)
    end
    Wait.condition(insert, function()
        return guard.isDestroyed() or pile.isDestroyed()
            or (not guard.spawning and not guard.loading_custom and not pile.spawning)
    end, 12, fail)
end

-- A player can put a retrieved deck back by hand. Intercept it before
-- Search has a chance to display the face of the bottom card.
function SharedCase.accept(case, piece, inspect)
    if (piece.type ~= "Deck" and piece.type ~= "Card") or not SharedCase.shared(case) then return true end
    if protected(piece) then return true end
    local data = piece.getData()
    if not backOf(data) then return false end
    for _, card in ipairs(data.ContainedObjects or {data}) do
        if card.GMNotes == cover then return false end
    end
    local allow, role, name = inspect(data)
    if not allow then return false end
    if not packing[piece] then
        packing[piece] = {role=role, name=name}
        Wait.frames(function()
            local function finish(problem)
                packing[piece] = nil
                if problem then printToAll(problem) end
            end
            if piece.isDestroyed() or case.isDestroyed() or piece.getLock() or private(piece)
                or (piece.held_by_color and piece.held_by_color ~= "") then return finish() end
            SharedCase.store(case, piece, packing[piece].role, packing[piece].name, finish)
        end, 2)
    end
    return false
end

-- A case holds whole native decks. Search sees their public names and
-- lets players take one deck at a time without disturbing the shuffle.
-- After the opening deals the case docks beside the Tanks.
local traveling

function SharedCase.moving(piece)
    return traveling and traveling == piece
end

local function move(piece, centered, animate, done)
    if SharedCase.moving(piece) then return Wait.frames(function() move(piece, centered, animate, done) end, 2) end
    local p = piece.getPosition()
    local x, height, z, yaw = Vats.pose(Vats.decksAngle, Vats.decksRadius)
    local scale = centered and openingScale or 1
    if centered then x, z, yaw = 0, openingZ, 0 end
    piece.setLock(true)
    local function settle()
        if piece.isDestroyed() then return done() end
        piece.setScale({scale, 1, scale})
        piece.setPosition({x, height, z})
        piece.setRotation({0, yaw, 0})
        piece.interactable = true
        done()
    end
    if not animate or (p.x-x)^2 + (p.z-z)^2 < 0.01 then return settle() end
    local startScale = piece.getScale()
    local startYaw = piece.getRotation().y
    local turn = (yaw - startYaw + 180) % 360 - 180
    traveling = piece
    piece.interactable = false
    Motion.run(0, 1.15, function(t)
        if piece.isDestroyed() then traveling = nil done() return false end
        piece.setScale({startScale.x + (scale-startScale.x)*t, 1, startScale.z + (scale-startScale.z)*t})
        piece.setPosition({p.x + (x-p.x)*t, p.y + (height-p.y)*t + 2.8*math.sin(math.pi*t), p.z + (z-p.z)*t})
        piece.setRotation({0, startYaw + turn*t, 0})
    end, function() traveling = nil settle() end)
end

function SharedCase.dock(centered, animate, done)
    done = done or function() end
    local piece = SharedCase.find()
    if piece then return move(piece, centered, animate, done) end
    done()
end

function SharedCase.case(contents)
    local data = Medal.case("decks", "/obj/decal/tarot-deck.obj", 1.08, contents)
    local t = data.Transform
    t.posX, t.posY, t.posZ = 0, 0.5 + Vats.revivalHeight, openingZ
    t.scaleX, t.scaleZ = openingScale, openingScale
    data.Nickname, data.GMNotes, data.Memo = title, "dz:case", "dz:shared"
    data.Description = "Right-click and choose Search to take a deck, token or rulebook. Drop it here to put it back."
    prepare(data)
    return data
end

-- Pack the queued case before its model loads. A slow catalogue or an
-- older save can leave us with a live case whose contents must stay intact.
function SharedCase.books(queue, copies, centered, packed)
    local queued
    for _, data in ipairs(queue or {}) do
        if isCase(data) then queued = data break end
    end
    local case = not queued and SharedCase.find()
    if not case then
        if queued then
            for _, data in ipairs(copies) do table.insert(queued.ContainedObjects, data) end
        elseif queue and #queue > 0 then
            queue[#queue+1] = SharedCase.case(copies)
        else
            if not spawnObjectData({data = SharedCase.case(copies)}) then return end
            SharedCase.dock(centered)
        end
        for _, data in ipairs(copies) do packed[data.CustomPDF.PDFUrl] = true end
        return
    end

    -- Load one PDF at a time off the table. The case refuses deposits
    -- during its move to the Tanks, so wait for it to settle.
    local function insert(index)
        local data = copies[index]
        if not data or case.isDestroyed() then return end
        local tag, t = data.GMNotes, data.Transform
        data.GMNotes, data.Locked = loadingBook, true
        t.posX, t.posY, t.posZ = table.unpack(Motion.below)
        local function put(piece)
            if piece.isDestroyed() then return end
            if case.isDestroyed() then return piece.destruct() end
            if case.spawning or case.loading_custom or SharedCase.moving(case) then
                return Wait.frames(function() put(piece) end, 3)
            end
            piece.setGMNotes(tag)
            piece.setLock(false)
            if case.putObject(piece) then packed[data.CustomPDF.PDFUrl] = true
            else piece.destruct() end
            insert(index+1)
        end
        spawnObjectData({data = data, callback_function = put})
    end
    insert(1)
end

return SharedCase
