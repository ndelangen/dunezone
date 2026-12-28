local Layout = {}

local function scalePieces(piece, scale)
    -- Spice travels between seats and the shared bank. Its diameter must
    -- stay identical or TTS cannot combine the coins into a single stack.
    if piece.GMNotes == "dz:spice" then return end
    local t = piece.Transform
    t.scaleX, t.scaleY, t.scaleZ = t.scaleX * scale, t.scaleY * scale, t.scaleZ * scale
    if piece.Name == "Custom_Model_Bag" or piece.Name == "Bag" then
        for _, member in ipairs(piece.ContainedObjects) do scalePieces(member, scale) end
    end
end

local function place(plan, object, x, z, seat)
    local t = object.Transform
    local yaw = (seat or 0) * 360 / #seats
    local angle = math.rad(yaw)
    if seat then
        local scale = Tabletop.scale(#seats)
        x, z = x * scale, z * scale - Tabletop.radius(#seats)
        scalePieces(object, scale)
    end
    t.posX = x * math.cos(angle) - z * math.sin(angle)
    t.posZ = z * math.cos(angle) + x * math.sin(angle)
    t.rotY = (t.rotY - yaw) % 360
    t.posY = object.Locked and 0.51 or 1.15
    local tag = object.GMNotes or ""
    if tag == "dz:bank" or tag:match("^dz:purse:") then t.posY = 0.51 + t.scaleY/2 end
    if tag:match("^dz:alliance:") and object.CustomMesh then t.posY = 0.51 + 0.125*t.scaleY end
    -- A native tile stack's origin is the centre of its bottom tile.
    if tag:match("^dz:troop:") then t.posY = 0.65 end
    plan[#plan + 1] = object
end

function Layout.plan(board, kits, shared, spice, skin, dialing)
    local plan, roster, warnings = {}, {}, {}
    -- Only a thin dark substrate shows through the cut lines between territories.
    local map = {
        Name = "backgammon_piece_white", Nickname = board.name, Tooltip = false,
        Locked = true, Hands = false, DragSelectable = false, Sticky = false,
        ColorDiffuse = Pieces.tint("#402018"),
        Transform = {rotX = 0, rotY = 0, rotZ = 0, scaleX = 32.8, scaleY = 0.68, scaleZ = 32.8}
    }
    place(plan, map, 0, 0)
    for _, part in ipairs(Terrain.plan(board, skin)) do plan[#plan + 1] = part end
    Decks.plan(plan, shared, spice, place)
    -- Raise the shields first. Deal around the table so every seat sees
    -- its pieces arriving while slower custom models finish loading.
    local stations, longest = {}, 0
    for i, kit in ipairs(kits) do
        local seat = kit.seat - 1
        local station = {}
        local pieces, issues, printed = Kit(kit.definition, kit.variant, kit.extras, spice, kit.seat)
        Shield.plan(plan, kit, place)
        Wheel.plan(station, kit, place, dialing)
        Forces.plan(station, kit, place, dialing, spice, printed)
        for _, piece in ipairs(pieces) do place(station, piece.object, piece.x, piece.z, seat) end
        stations[i], longest = station, math.max(longest, #station)
        for _, issue in ipairs(issues) do warnings[#warnings + 1] = issue end
        roster[i] = seats[seat + 1] .. "   " .. kit.variant.name .. " / " .. (kit.variant.variantName or "Original")
    end
    for i = 1, longest do
        for _, station in ipairs(stations) do
            if station[i] then plan[#plan + 1] = station[i] end
        end
    end
    return plan, roster, warnings
end

return Layout
