local Extras = {}

-- A case holds whole native decks. Search sees their public names and
-- lets players take one deck at a time without disturbing the shuffle.
function Extras.case(contents)
    return {
        Name = "Custom_Model_Bag", Nickname = "More decks and tokens", GMNotes = "dz:case",
        Description = "Right-click and choose Search to take a deck. Drop it here to put it back.",
        Bag = {Order = 1}, ContainedObjects = contents, Hands = false,
        Locked = true, DragSelectable = false, Sticky = false, Snap = false, Grid = false,
        Transform = {rotX = 0, rotY = 0, rotZ = 0, scaleX = 1, scaleY = 1, scaleZ = 1},
        CustomMesh = {
            MeshURL = Pieces.model("/obj/cases/deck.obj"),
            ColliderURL = Pieces.model("/obj/cases/deck-collider.obj"),
            DiffuseURL = "https://dune.zone/obj/table/rail.png" .. mediaVersion,
            Convex = true, TypeIndex = 6, MaterialIndex = 3, CastShadows = true,
            CustomShader = {SpecularIntensity = 0.08, SpecularSharpness = 5, FresnelStrength = 0.05}
        },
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
            Transform = {posX = -1.12, posY = 0.56, posZ = 1.12, rotX = 0, rotY = 270, rotZ = 0,
                scaleX = 0.0224, scaleY = 0.002, scaleZ = 0.0224}
        }}
    }
end

return Extras
