-- The same shallow shape as a battle choice. TTS picks the mesh itself.
-- A separate text label follows the top face and never receives input.
local Flat = {y=.53}

function Flat.shape(x, z, width, primary)
    local mesh = Pieces.model("/obj/battle/choice.obj")
    return {
        Name="Custom_Model", ColorDiffuse=Pieces.tint(primary and "#52575C" or "#35393F"),
        Hands=false, Sticky=false, Grid=false, Snap=false, Locked=true,
        DragSelectable=false, Tooltip=false, HideWhenFaceDown=false,
        CustomMesh={
            MeshURL=mesh, ColliderURL=mesh, Convex=true, MaterialIndex=3, TypeIndex=0, CastShadows=false,
            CustomShader={SpecularIntensity=0, SpecularSharpness=2, FresnelStrength=0}
        },
        Transform={posX=x,posY=Flat.y,posZ=z,rotX=0,rotY=0,rotZ=0,
            scaleX=width/2.544,scaleY=.6,scaleZ=1.2/.768}
    }
end

function Flat.caption(text, x, z)
    local size = Lettering.action.size
    local offset = size * (text:find("[fgjpqy]") and .01095 or .00935)
    return {
        Name="3DText", Locked=true, Tooltip=false, DragSelectable=false,
        Text={Text=text,fontSize=size,colorstate=Pieces.tint(Lettering.action.ink)},
        Transform={posX=x,posY=.567,posZ=z+offset,rotX=90,rotY=0,rotZ=0,scaleX=1,scaleY=1,scaleZ=1}
    }
end

function Flat.enable(object)
    if object.isDestroyed() then return end
    object.use_gravity = false
    if object.loading_custom or object.spawning then
        return Wait.frames(function() Flat.enable(object) end, 2)
    end
    if object.getComponentsInChildren then
        for _, collider in ipairs(object.getComponentsInChildren("Collider")) do
            collider.set("isTrigger", true)
        end
    end
    object.setLock(false)
    object.interactable = true
end

local flashes = {}
function Flat.flash(object)
    local id = object.getGUID()
    local flash = {base = flashes[id] and flashes[id].base or object.getColorTint()}
    flashes[id] = flash
    object.setColorTint(Pieces.tint("#81888B"))
    Wait.frames(function()
        if flashes[id] ~= flash then return end
        flashes[id] = nil
        if not object.isDestroyed() then object.setColorTint(flash.base) end
    end, 8)
end

return Flat
