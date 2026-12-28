local Vats = tanksPad
Vats.center = (Vats.inner + Vats.outer) / 2 - 0.12

-- Both end pieces follow the same arc. Only X and yaw change sides.
function Vats.endPose(side)
    local radius = (Vats.inner + Vats.outer) / 2
    local angle = Vats.revivalAngle
    return side * radius * math.sin(angle), 0.5 + Vats.revivalHeight,
        -radius * math.cos(angle), -side * math.deg(angle)
end

-- The pad sits only a few hundredths of an inch above the felt. A shallow
-- rise brings its bevel through first. Reloads go straight to the final height.
function Vats.place(piece, height, delay)
    local p = piece.getPosition()
    if not delay or not Time or not Time.time then
        if p.y ~= height then piece.setPosition({p.x, height, p.z}) end
        return
    end
    piece.setPosition({p.x, height - 0.08, p.z})
    Motion.run(delay, 0.66, function(t)
        if piece.isDestroyed() or not piece.getLock() then return false end
        piece.setPosition({p.x, height - 0.08 * (1 - t), p.z})
    end)
end

-- Each model sits on the felt. A buried collider lets troops slide across the
-- edge of the pad without catching on the inlay or the lettering.
local function fixture(key, existing, mesh, z, tint, delay)
    local piece = existing[key]
    if piece and piece.memo ~= mediaVersion then
        piece.destruct()
        piece = nil
    end
    if not piece then
        piece = spawnObjectData({data={
            Name="BlockSquare", GMNotes="dz:tanks:" .. key, Locked=true, Tooltip=false,
            Hands=false, Sticky=false, DragSelectable=false, Grid=false, Snap=false,
            Transform={posX=0,posY=-0.5,posZ=z,rotX=0,rotY=0,rotZ=0,scaleX=1,scaleY=1,scaleZ=1},
            ChildObjects={{
                Name="Custom_Model", Locked=true, Tooltip=false, DragSelectable=false,
                Hands=false, Sticky=false, Grid=false, Snap=false,
                ColorDiffuse=tint and Pieces.tint(tint) or nil,
                CustomMesh={
                    MeshURL=Pieces.model("/obj/vats/" .. mesh .. ".obj"),
                    DiffuseURL=not tint and "https://dune.zone/obj/wells/tray.png" .. mediaVersion or nil,
                    ColliderURL=Pieces.model("/obj/copperplate/collider.obj"),
                    MaterialIndex=3, TypeIndex=4, Convex=false, CastShadows=false,
                    CustomShader={SpecularIntensity=0, SpecularSharpness=2, FresnelStrength=0}
                },
                Transform={posX=0,posY=1,posZ=0,rotX=0,rotY=0,rotZ=0,scaleX=.01,scaleY=.01,scaleZ=.01}
            }}
        }})
        piece.memo = mediaVersion
    elseif piece and key == "label" and math.abs(piece.getPosition().z - z) > 0.01 then
        piece.setPosition({0, -0.5, z})
    end
    if not piece then return end
    piece.setColorTint({r=1, g=1, b=1, a=0})
    Vats.place(piece, -0.5, delay)
    piece.setInvisibleTo({})
    piece.interactable = false
end

-- Keep the faction mark under the casualties. Its centre is the drop
-- location even for homebrew factions that have no emblem.
function Vats.symbol(play, row, angle, count, existing, rise)
    local size = math.min(2.42, 2 * Vats.inner * math.sin(Vats.halfAngle/count) - 0.18)
    local art
    for _, mark in ipairs(play.inlays or {}) do
        if mark.seat == row.seat then art = Inlay.model(mark, size) break end
    end
    local key = "dz:vats:" .. count .. ":" .. (art and art.CustomMesh.MeshURL or "blank")
    if existing and existing.memo ~= key then
        existing.destruct()
        existing = nil
    end
    if not existing then
        if art then art.Transform.posY = 0.998 end
        local r = Vats.center
        existing = spawnObjectData({data={
            Name="BlockSquare", GMNotes="dz:tanks:" .. row.seat, Locked=true, Tooltip=false,
            Hands=false, Sticky=false, DragSelectable=false, Grid=false, Snap=false,
            Transform={posX=r*math.sin(angle),posY=-0.5,posZ=-r*math.cos(angle),
                rotX=0,rotY=-math.deg(angle),rotZ=0,scaleX=1,scaleY=1,scaleZ=1},
            ChildObjects={art}
        }})
        existing.memo = key
    end
    -- Sweep left to right without adding time for larger tables.
    Vats.place(existing, -0.5, rise and (0.25 + 0.13 * angle / Vats.halfAngle))
    existing.setInvisibleTo({})
    existing.interactable = false
    return existing
end

-- A save made before the map arrived may already contain the old pad.
-- Leave its label in place until the one-time casualty migration runs.
function Vats.cover(existing)
    for _, piece in pairs(existing) do
        Tabletop.onlyFor(piece)
        piece.setLock(true)
        piece.interactable = false
    end
end

function Vats.start(existing, rise)
    -- The first saves placed casualties inside today's crest ring. Collect
    -- that row once, before replacing the old label and vector lines.
    local old = existing.label and math.abs(existing.label.getPosition().z + 20.40) < 0.01
    fixture("rim", existing, "pad", 0, nil, rise and 0)
    fixture("label", existing, "name", -Vats.title, Vats.ink, rise and 0.16)
    if old then return 16.45 end
end

return Vats
