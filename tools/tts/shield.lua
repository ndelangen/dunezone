local Shield = {}
local shieldRoot = api
local instructions = "Drop your faction token here for your sheet.\n"
    .. "Right-click the Worthless symbol for the guide and shield settings.\n"
local oldInstructions = "Drop your faction token here for your sheet or your lamp for this step.\n"
    .. "Right-click your lamp to hide or show shields.\n"

function Shield.plan(plan, kit, place)
    local def = kit.definition
    local id = kit.variant.id
    if not def.token or not id:match("^[a-z0-9]+$") or #id ~= 32 then return end
    local model = Files.resolve(shieldRoot .. "shield.obj")
    local front = shieldRoot .. "shields/" .. id .. ".png"
    if shieldRoot == api then
        -- TTS caches by URL. The shield depends on the name and portrait as well as the token.
        local revision = def.shieldRevision
        if type(revision) ~= "string" or #revision ~= 64 or not revision:match("^[0-9a-f]+$") then return end
        front = Files.resolve(front .. "?v=" .. revision)
    end
    local leader = def.data.hero
    local shield = {
        Name = "Custom_Model", GMNotes = "dz:shield:" .. kit.seat,
        Nickname = kit.variant.name .. " / " .. (kit.variant.variantName or "Original"),
        Description = instructions .. (leader and leader.name .. "\n" or "") .. (def.data.rules.startText or ""),
        IgnoreFoW = true, Hands = false, Snap = false, Grid = false, Locked = true, Sticky = false, DragSelectable = false,
        Transform = {rotX = 0, rotY = 0, rotZ = 0, scaleX = 1.98, scaleY = 1.93, scaleZ = 1.06},
        CustomMesh = {
            MeshURL = model, DiffuseURL = front, ColliderURL = Files.resolve(shieldRoot .. "shield-foot.obj"),
            MaterialIndex = 3, TypeIndex = 4, CastShadows = false, Convex = false,
            CustomShader = {SpecularIntensity = 0.06, SpecularSharpness = 3, FresnelStrength = 0}
        }
    }
    place(plan, shield, 0, 6.05, kit.seat - 1)
end

function Shield.start(play, bindSeat)
    local shields = {}
    for _, piece in ipairs(getObjects()) do
        local tag = piece.getGMNotes() or ""
        local screen = tonumber(tag:match("^dz:shield:(%d+)$"))
        if screen then
            local description = piece.getData().Description or ""
            if description:sub(1, #oldInstructions) == oldInstructions then
                piece.setDescription(instructions .. description:sub(#oldInstructions + 1))
            end
            local mesh = piece.getCustomObject()
            if mesh and mesh.cast_shadows then
                -- An older save retains its material even after updating Global.
                mesh.cast_shadows = false
                piece.setCustomObject(mesh)
                piece = piece.reload()
            end
            shields[screen] = piece
        end
    end
    play.hiddenShields = play.hiddenShields or {}
    play.hiddenShieldViews = play.hiddenShieldViews or {}
    local everyone = {"Grey", "Black"}
    for _, color in ipairs(available) do everyone[#everyone + 1] = color end

    local function refresh()
        local viewers = {}
        for _, color in ipairs(everyone) do
            if play.hiddenShieldViews[color] then viewers[#viewers + 1] = color end
        end
        local function toggleView(color)
            if not Tabletop.participating(color) then return end
            play.hiddenShieldViews[color] = not play.hiddenShieldViews[color]
            refresh()
        end
        for seat in ipairs(seats) do
            local shield = shields[seat]
            local key = tostring(seat)
            local down = play.hiddenShields[key]
            local function toggle(color)
                if not Tabletop.participating(color) then return end
                play.hiddenShields[key] = not play.hiddenShields[key]
                refresh()
            end
            local present = shield and not shield.isDestroyed()
            if present then
                -- Keep the drop target for faction sheets at the same spot.
                local p = shield.getPosition()
                shield.setLock(true)
                if down and p.y >= 0 then shield.setPosition({p.x, -12, p.z})
                elseif not down and p.y < 0 then shield.setPosition({p.x, 0.51, p.z}) end
                shield.interactable = not down
                shield.setInvisibleTo(down and everyone or viewers)
                shield.clearContextMenu()
                shield.addContextMenuItem(down and "Show this shield" or "Hide this shield", toggle)
            end
            local label = present and (down and "Raise this shield" or "Lower this shield")
            bindSeat(seat, "Toggle shields for me", toggleView, label, toggle)
        end
    end
    refresh()
end

function Shield.sheetPose(play, seat)
    -- Rest the sheet inside the folded wings, clear of the leader row.
    local scale = Tabletop.scale(play.count)
    local at = Tabletop.station(play.count, seat, 2.35, 4.12)
    return {
        at = {at.x, 0.51 + 1.99 * scale, at.z}, scale = 0.925 * scale,
        yaw = 180 - (seat - 1) * 360 / play.count, pitch = 76
    }
end

function Shield.read(play, seat, token, color)
    if not play.order then return end
    local scale = Tabletop.scale(play.count)
    local p, center = token.getPosition(), Tabletop.station(play.count, seat, 0, 5.15)
    if (p.x - center.x)^2 + (p.z - center.z)^2 > (2.05 * scale)^2 then return end
    local row = nil
    for _, entry in ipairs(play.order) do
        if entry.seat == seat then row = entry break end
    end
    if not row then return end
    local tag = "dz:shield:" .. seat
    for _, piece in ipairs(getObjects()) do
        if piece.getGMNotes() == tag then
            -- Older saves carry the variant ID only in the shield texture.
            if not row.id then
                local mesh = piece.getData().CustomMesh
                row.id = mesh and (mesh.DiffuseURL or ""):match("/shields/([a-z0-9]+)%.png")
            end
            -- The crest picks the faction. Sheets uses the reader's seat for privacy.
            for reader, viewer in ipairs(seats) do
                if viewer == color then
                    local key = "shield:" .. reader
                    if not Sheets.close(key) then
                        Sheets.show(key, row, color, Shield.sheetPose(play, reader))
                    end
                    return true
                end
            end
            Tabletop.notify("Take a seat to read a faction sheet.", color)
            return true
        end
    end
end

return Shield
