local Extras = {}
local title = "More decks and tokens"
local skill = "dz:supply:leaderSkills"

-- A custom deck can be renamed, translated or authored from scratch. Use the
-- published card types to recognise it and its catalogue ID to pack it once.
function Extras.collect(shared, piece, supply, slot)
    if slot ~= "custom" or supply.asset.type ~= "deck" or supply.membersTruncated
        or not (supply.members and supply.members[1]) then return false end
    for _, member in ipairs(supply.members) do
        if member.asset.type ~= "card-leaderability" then return false end
    end
    local id = supply.asset.id or supply.asset.slug
    shared.skills = shared.skills or {}
    if shared.skills[id] then return true end
    shared.skills[id] = true
    piece.GMNotes = skill
    shared[#shared + 1] = piece
    return true
end

-- Older tables have only a generic custom tag. The published face path
-- identifies the type on both the original GF9 and homebrew cards.
local function skillDeck(data)
    if not data or (data.Name ~= "Deck" and data.Name ~= "CardCustom") then return false end
    if data.GMNotes == skill then return true end
    if data.GMNotes ~= "dz:supply:custom" or not next(data.CustomDeck or {}) then return false end
    for _, sheet in pairs(data.CustomDeck) do
        local address = (sheet.FaceURL or ""):match("^[^?]+") or ""
        if not address:match("/leader%-skill%-cards/[%w%-]+/card%.png$") then return false end
    end
    return true
end

-- Follow the rim from the case, then use the free arc past the bidding
-- dial. Keep both future card wells and the middle of the table clear.
local function spots(objects)
    local free = {}
    for _, degrees in ipairs({30, 38, -22, -30, -38}) do
        local a = math.rad(degrees)
        free[#free + 1] = {x = -20 * math.cos(a), z = 20 * math.sin(a), yaw = 270 + degrees}
    end
    for _, piece in ipairs(objects) do
        local p = piece.getPosition()
        if p.y and p.y >= 0 then
            -- Two diagonal cards can touch even when their centres are
            -- farther apart than the length of one card.
            local clearance = (piece.type == "Card" or piece.type == "Deck") and 3.68 or 3.36
            for i = #free, 1, -1 do
                if (p.x - free[i].x)^2 + (p.z - free[i].z)^2 < clearance^2 then table.remove(free, i) end
            end
        end
    end
    return free
end

local function display(case, contents, objects)
    local indices = {}
    for i, data in ipairs(contents) do
        if skillDeck(data) then indices[#indices + 1] = i end
    end
    if #indices == 0 then return end
    local free = spots(objects)
    -- Taking by descending index works before TTS has assigned the GUIDs.
    -- Pull the native deck without rebuilding it or disturbing the shuffle.
    for i = math.min(#indices, #free), 1, -1 do
        local index, spot = indices[i], free[i]
        local height = 0.57 + 0.0136 * math.max(1, #(contents[index].DeckIDs or {}))
        case.takeObject({index = index - 1, position = {spot.x, height, spot.z},
            rotation = {0, spot.yaw, 180}, smooth = false})
    end
    if #indices > #free then
        printToAll("More leader skills are in the deck case. Right-click it and choose Search.")
    end
end

function Extras.reveal(play)
    -- A reload, a new deal count or a return to the case must never draw it again.
    if play.opening.skillsShown then return end
    play.opening.skillsShown = true
    local objects = getObjects()
    for _, case in ipairs(objects) do
        if case.getGMNotes() == "dz:case" and not Tabletop.privateZone(case)
            and (not case.held_by_color or case.held_by_color == "") then
            local data = case.getData()
            if data.Name == "Custom_Model_Bag" and (data.Nickname == title or data.Memo == "dz:shared") then
                return display(case, data.ContainedObjects or {}, objects)
            end
        end
    end
end

-- A case holds whole native decks. Search sees their public names and
-- lets players take one deck at a time without disturbing the shuffle.
-- Until placement the deck case sits above the two deal controls. Its
-- permanent home mirrors the curved revival tile on the other end of the Tanks.
Extras.center = 9
local angle, radius = Vats.revivalAngle, (Vats.inner + Vats.outer) / 2
local traveling

function Extras.moving(piece)
    return traveling and traveling == piece
end

local function move(piece, centered, animate)
    local p = piece.getPosition()
    local x = centered and 0 or radius * math.sin(angle)
    local z = centered and Extras.center or -radius * math.cos(angle)
    local yaw = centered and 0 or -math.deg(angle)
    local height = 0.5 + Vats.revivalHeight
    piece.setLock(true)
    local function settle()
        if piece.isDestroyed() then return end
        piece.setPosition({x, height, z})
        piece.setRotation({0, yaw, 0})
        piece.interactable = true
    end
    if not animate or (p.x-x)^2 + (p.z-z)^2 < 0.01 then return settle() end
    traveling = piece
    piece.interactable = false
    Motion.run(0, 1.15, function(t)
        if piece.isDestroyed() then traveling = nil return false end
        piece.setPosition({p.x + (x-p.x)*t, height + 2.8*math.sin(math.pi*t), p.z + (z-p.z)*t})
        piece.setRotation({0, yaw*t, 0})
    end, function() traveling = nil settle() end)
end

function Extras.dock(centered, animate)
    for _, piece in ipairs(getObjects()) do
        if piece.getGMNotes() == "dz:case" and not Tabletop.privateZone(piece) then
            local data = piece.getData()
            if data.Memo == "dz:shared" or data.Nickname == title then
                return move(piece, centered, animate)
            end
        end
    end
end

function Extras.case(contents)
    local tile = Medal.segment()
    tile.CustomMesh.TypeIndex = 6
    return {
        Name = "Custom_Model_Bag", Nickname = title, GMNotes = "dz:case", Memo = "dz:shared",
        Description = "Right-click and choose Search to take a deck. Drop it here to put it back.",
        Bag = {Order = 1}, ContainedObjects = contents, Hands = false,
        Locked = true, DragSelectable = false, Sticky = false, Snap = false, Grid = false,
        Transform = tile.Transform, CustomMesh = tile.CustomMesh,
        -- Face the long edge of the table. The original decal is twice
        -- as wide as it is high, centred on a square 100-unit canvas.
        ChildObjects = {{
            Name = "Custom_Model", Hands = false, Sticky = false, Tooltip = false,
            DragSelectable = false, Snap = false, Grid = false,
            ColorDiffuse = Pieces.tint(rimTints.brass),
            CustomMesh = {
                MeshURL = Pieces.model("/obj/decal/tarot-deck.obj"),
                ColliderURL = Pieces.model("/obj/copperplate/collider.obj"),
                Convex = false, TypeIndex = 4, MaterialIndex = 3, CastShadows = false,
                CustomShader = {SpecularIntensity = 0, SpecularSharpness = 2, FresnelStrength = 0}
            },
            Transform = {posX = -1.12, posY = 0.006, posZ = 1.12, rotX = 0, rotY = 270, rotZ = 0,
                scaleX = 0.0224, scaleY = 0.002, scaleZ = 0.0224}
        }}
    }
end

return Extras
