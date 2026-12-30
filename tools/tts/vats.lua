local Vats = tanksPad
-- Leave equal clearance at both rails for the art and casualties.
local inset = 0.16
Vats.front, Vats.back = Vats.inner + inset, Vats.outer - inset
Vats.center = (Vats.inner + Vats.outer) / 2

-- The revival control and cases follow the same curved rails as the Tanks.
function Vats.pose(angle, radius)
    radius = radius or Vats.center
    return radius * math.sin(angle), 0.5 + Vats.revivalHeight,
        -radius * math.cos(angle), -math.deg(angle)
end

-- Spawn off the table. The translucent felt can otherwise show the
-- models for a frame before TTS applies their visibility masks.
local offX, offY, offZ = table.unpack(Motion.below)
function Vats.place(piece, target, stage, delay)
    piece.interactable = false
    piece.setLock(true)
    if stage then
        Tabletop.onlyFor(piece)
        piece.setPosition(Motion.below)
        if not stage.covered then
            stage[#stage+1] = {piece=piece, target=target, dy=-0.08, delay=delay}
        end
    else
        piece.setPosition(target)
        piece.setInvisibleTo({})
    end
end

function Vats.rise(stage, done)
    Motion.reveal(stage, 0.66, done)
end

-- A buried collider lets troops slide across the edge of the pad.
local function rim(piece, stage)
    if piece and piece.memo ~= mediaVersion then
        piece.destruct()
        piece = nil
    end
    if not piece then
        piece = spawnObjectData({data={
            Name="BlockSquare", GMNotes="dz:tanks:rim", Locked=true, Tooltip=false,
            Hands=false, Sticky=false, DragSelectable=false, Grid=false, Snap=false,
            Transform={posX=offX,posY=offY,posZ=offZ,rotX=0,rotY=0,rotZ=0,scaleX=1,scaleY=1,scaleZ=1},
            ChildObjects={{
                Name="Custom_Model", Locked=true, Tooltip=false, DragSelectable=false,
                Hands=false, Sticky=false, Grid=false, Snap=false,
                CustomMesh={
                    MeshURL=Pieces.model("/obj/vats/pad.obj"),
                    DiffuseURL="https://dune.zone/obj/wells/tray.png" .. mediaVersion,
                    ColliderURL=Pieces.model("/obj/copperplate/collider.obj"),
                    MaterialIndex=3, TypeIndex=4, Convex=false, CastShadows=false,
                    CustomShader={SpecularIntensity=0, SpecularSharpness=2, FresnelStrength=0}
                },
                Transform={posX=0,posY=1,posZ=0,rotX=0,rotY=0,rotZ=0,scaleX=.01,scaleY=.01,scaleZ=.01}
            }}
        }})
        piece.memo = mediaVersion
    end
    if not piece then return end
    piece.setColorTint({r=1, g=1, b=1, a=0})
    Vats.place(piece, {0, -0.5, 0}, stage, 0)
end

-- Keep the faction mark under the casualties. Its centre is the drop
-- location even for homebrew factions that have no emblem.
function Vats.symbol(play, row, angle, count, existing, stage)
    local x, _, z, yaw = Vats.pose(angle)
    local width = 2 * Vats.front * math.sin(Vats.halfAngle / count)
    local size = 0.76 * math.min(width, Vats.back - Vats.front)
    local art
    for _, mark in ipairs(play.inlays or {}) do
        if mark.seat == row.seat then art = Inlay.model(mark, size) break end
    end
    local key = "dz:vats:" .. count .. ":" .. string.format("%.3f", size) .. ":" .. (art and art.CustomMesh.MeshURL or "blank")
    if existing and existing.memo ~= key then
        existing.destruct()
        existing = nil
    end
    if existing then
        existing.setRotation({0, yaw, 0})
    else
        if art then art.Transform.posY = 0.998 end
        existing = spawnObjectData({data={
            Name="BlockSquare", GMNotes="dz:tanks:" .. row.seat, Locked=true, Tooltip=false,
            Hands=false, Sticky=false, DragSelectable=false, Grid=false, Snap=false,
            Transform={posX=offX,posY=offY,posZ=offZ,
                rotX=0,rotY=yaw,rotZ=0,scaleX=1,scaleY=1,scaleZ=1},
            ChildObjects={art}
        }})
        existing.memo = key
    end
    -- Sweep left to right without adding time for larger tables.
    Vats.place(existing, {x, -0.5, z}, stage, 0.25 + 0.13 * angle / Vats.halfAngle)
    return existing
end

function Vats.start(existing, stage)
    rim(existing.rim, stage)
    local label = existing.label
    if not label then return end
    -- The earliest saves placed casualties inside today's crest ring. Keep
    -- their label hidden until the first reveal can collect that row once.
    local old = label.memo == "dz:legacy:casualties" or math.abs(label.getPosition().z + 20.40) < 0.01
    if old and stage and stage.covered then
        label.memo = "dz:legacy:casualties"
        return Vats.place(label, nil, stage)
    end
    label.destruct()
    if old then return 16.45 end
end

return Vats
