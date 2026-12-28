local Reconsider = {}
local cases = {}

-- A moved or resized shield can still cover the case but leave the return
-- spot exposed. Check the footprint against the live hidden zone.
local function covers(zone, spot, inset)
    local p, size = zone.getPosition(), zone.getScale()
    local angle = math.rad(zone.getRotation().y)
    local dx, dz = spot.x - p.x, spot.z - p.z
    return math.abs(dx * math.cos(angle) - dz * math.sin(angle)) + inset < size.x/2
        and math.abs(dx * math.sin(angle) + dz * math.cos(angle)) + inset < size.z/2
end

-- Older saves keep their original shields. Use the previous return point
-- only at a factory seat, allowing for rounding in the saved transform.
local function returnSpot(zone, seat)
    local count = #seats
    local spot = Tabletop.station(count, seat, 5.8, -3.55)
    if count > 9 then return spot end
    local ratio = (count == 9 and 32.375 or 31) / Tabletop.radius(count)
    local center = Tabletop.station(count, seat, 0, 0)
    local x, z = center.x * ratio, center.z * ratio
    local p = zone.getPosition()
    if (p.x-x)^2 + (p.z-z)^2 < 0.001^2 then
        -- Only the nine-seat layout also scaled its pieces with the radius.
        local scale = count == 9 and ratio or 1
        spot.x, spot.z = x + (spot.x-center.x)*scale, z + (spot.z-center.z)*scale
    end
    return spot
end

local function destination(case, owner, mode, seat, width, depth)
    local zone = Plan.zoneOf(case)
    if not zone or not case.getLock() or case.is_face_down or not covers(zone, case.getPosition(), 0) then return end
    local data = zone.getData()
    if data.Name ~= "FogOfWarTrigger" or data.FogColor ~= owner or data.FogReverseHiding then return end
    local height, half = zone.getPosition().y, zone.getScale().y / 2
    local spot = returnSpot(zone, seat)
    local inset = math.max(width, depth) + 0.05
    if height - half > 0.53 or height + half < 1.5 or not covers(zone, spot, inset) then return end

    local yaw = -(seat - 1) * 360 / #seats
    local c, s = math.cos(math.rad(yaw)), math.sin(math.rad(yaw))
    local wheel
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes() or ""
        if tag == "dz:wheel:" .. owner .. ":" .. mode then
            if wheel or piece.is_face_down or not covers(zone, piece.getPosition(), 0) then return end
            wheel = piece
        end
        if tag == "dz:private" then
            if piece.getGUID() ~= zone.getGUID() and covers(piece, spot, -inset) then return end
        else
            local p = piece.getPosition()
            local x, z = p.x - spot.x, p.z - spot.z
            if p.y > 0.45 and p.y < 3 and x*x + z*z < 16 then
                local size = piece.getBoundsNormalized().size
                local radius = math.max(size.x, size.z) / 2
                if math.abs(x*c - z*s) < radius + width and math.abs(x*s + z*c) < radius + depth then return end
            end
        end
    end
    local shield = Plan.zoneOf(wheel)
    if shield and shield.getGUID() == zone.getGUID() then return spot, yaw end
end

local function take(case, owner, play)
    local dial = play.wheels and play.wheels[owner]
    if play.queue or not Seating.occupant(owner) or case.isDestroyed() or not case.interactable
        or (dial and (dial.revealed or dial.seal or dial.pledge or dial.opening)) then return end
    local mode = case.getGMNotes():match("^dz:plan:" .. owner .. ":(%w+)$")
    local seat
    for i, color in ipairs(seats) do if owner == color then seat = i break end end
    if not mode or not seat then return end

    -- Search may already have removed a piece. Read the native bag at the
    -- moment of the gesture, never a saved list or the preview artwork.
    local items = case.getObjects()
    local last = items[#items]
    if not last then return Tabletop.notify("Your battle plan is empty.", owner) end
    local contents = case.getData().ContainedObjects or {}
    local piece = last.index and contents[last.index + 1]
    if not piece or not last.guid or last.guid == "" or piece.GUID ~= last.guid then return end
    local card = (piece.Name == "CardCustom" or piece.Name == "Card") and piece.GMNotes ~= "dz:traitors"
    local tile = piece.Name == "Custom_Tile" and (piece.GMNotes == "dz:leader:" .. seat
        or (piece.GMNotes == "dz:spice" and mode ~= "basic"))
    if not card and not tile then return end
    -- Reserve half a printed card or one tile radius on each side.
    local t = piece.Transform or {}
    local width = (t.scaleX or 1) * (card and 1.17 or 1)
    local depth = (t.scaleZ or 1) * (card and 1.67 or 1)
    local spot, yaw = destination(case, owner, mode, seat, width, depth)
    if not spot then
        return Tabletop.notify("Keep the wheel and case behind your shield and clear the space right of the dials.", owner)
    end
    case.takeObject({guid = last.guid, smooth = false, position = {spot.x, 0.94, spot.z},
        rotation = {0, (yaw + 180) % 360, card and 180 or 0}})
    Plan.change(case, owner)
end

function Reconsider.number(case, color, number, play)
    local row = cases[color]
    if number == 1 and row and row.play == play and row.case == case then take(case, color, play) end
    return true
end

function Reconsider.bind(case, play, owner)
    cases[owner] = {case = case, play = play}
    case.setDescription("Type 1 to take back the last piece. Search for a specific piece. Flip a sealed wheel to withdraw first.")
    case.clearContextMenu()
    case.addContextMenuItem("Take back last piece", function(color)
        Reconsider.number(case, color, 1, play)
    end)
end

return Reconsider
