local Strike = {}
local current, restored
local tag = "dz:battle:pointer"
local rootY, tipY, half = 1.55, .71, .96

local function disable(object)
    object.interactable = false
    if object.getComponentsInChildren then
        for _, collider in ipairs(object.getComponentsInChildren("Collider")) do collider.set("enabled",false) end
    end
end

-- The two OBJ faces share a unit edge along local Z. Drop an altitude
-- to the longest side and stretch both faces from its foot. Even an
-- oblique pointer has exactly one straight edge on either side.
local function length(a,b)
    return (a.x-b.x)^2 + (a.y-b.y)^2 + (a.z-b.z)^2
end

local function draw(scene, x, z, reach)
    local a = {x=x-half,y=rootY,z=z}
    local b = {x=x+half,y=rootY,z=z}
    local c = {x=x+(scene.tipX-x)*reach, y=rootY+(tipY-rootY)*reach, z=z+(scene.tipZ-z)*reach}
    local ab, ac, bc = length(a,b), length(a,c), length(b,c)
    if ac >= bc and ac > ab then b,c = c,b
    elseif bc > ab then a,c = c,a end
    local width = math.sqrt(length(a,b))
    local ux,uy,uz = (b.x-a.x)/width, (b.y-a.y)/width, (b.z-a.z)/width
    local left = (c.x-a.x)*ux + (c.y-a.y)*uy + (c.z-a.z)*uz
    local fx,fy,fz = a.x+ux*left, a.y+uy*left, a.z+uz*left
    local vx,vy,vz = c.x-fx, c.y-fy, c.z-fz
    local height = math.sqrt(vx*vx+vy*vy+vz*vz)
    if height < .00001 then return end
    -- Unity applies Euler rotations in Z, X, Y order. Local X runs
    -- along the baseline, local Z from the foot to the opposite point.
    local yaw = math.atan2(vx,vz)
    local pitch = math.atan2(-vy,math.sqrt(vx*vx+vz*vz))
    local roll = math.atan2(math.sin(pitch)*(ux*math.sin(yaw)+uz*math.cos(yaw))+uy*math.cos(pitch),
        ux*math.cos(yaw)-uz*math.sin(yaw))
    local rotation = {math.deg(pitch),math.deg(yaw),math.deg(roll)}
    for index, object in ipairs(scene.faces) do
        if not object.isDestroyed() then
            object.setScale({math.max(.00001,index == 1 and left or width-left), 1, height})
            disable(object)
            object.setRotation(rotation)
            object.setPosition({fx,fy,fz})
        end
    end
    scene.rootX,scene.rootZ = x,z
end

function Strike.clear()
    local previous = current
    current = nil
    if previous then
        for _, face in ipairs(previous.faces) do if not face.isDestroyed() then face.destruct() end end
    end
    if not restored then
        restored = true
        for _, piece in ipairs(getObjects()) do
            if piece.getGMNotes() == tag then piece.destruct() end
        end
    end
end

local function move(scene)
    local x,z = scene.rootX,scene.rootZ
    local cross = (z-scene.tipZ)*(scene.z-scene.tipZ) < 0
    local function between(a,b,tip,t)
        if not cross then return a+(b-a)*t end
        if t < .5 then return a+(tip-a)*2*t end
        return tip+(b-tip)*(2*t-1)
    end
    Motion.run(0,.2,function(t)
        if current ~= scene then return false end
        draw(scene, between(x,scene.x,scene.tipX,t),between(z,scene.z,scene.tipZ,t),1)
    end)
end

local function surface(side)
    local tint = Pieces.tint("#211C16")
    tint.a = .86
    return spawnObjectData({data={
        Name="Custom_Model", GMNotes=tag, ColorDiffuse=tint, Locked=true,
        Tooltip=false, Sticky=false, DragSelectable=false, Hands=false, Snap=false, Grid=false,
        Transform={posX=0,posY=-7,posZ=0,rotX=0,rotY=0,rotZ=0,scaleX=1,scaleY=1,scaleZ=1},
        CustomMesh={
            MeshURL=Pieces.model("/obj/battle/pointer-" .. side .. ".obj"),
            ColliderURL=Pieces.model("/obj/battle/point-collider.obj"), Convex=true,
            TypeIndex=0, MaterialIndex=3, CastShadows=false,
            CustomShader={SpecularIntensity=0, SpecularSharpness=2, FresnelStrength=0}
        }
    }})
end

function Strike.show(b)
    local p, center = b.point, b.center
    local above = b.above
    if above == nil then above = center.z > p.z end
    local z = center.z + (above and -3.576 or 2.688)
    local scene = {x=center.x,z=z,tipX=p.x,tipZ=p.z}
    if current and current.tipX == p.x and current.tipZ == p.z
        and not current.faces[1].isDestroyed() and not current.faces[2].isDestroyed() then
        if current.x == center.x and current.z == z then return end
        if not current.rootX then current.x,current.z = center.x,z return end
        scene.faces,scene.rootX,scene.rootZ = current.faces,current.rootX,current.rootZ
        current = scene
        return move(scene)
    end
    Strike.clear()
    scene.faces = {surface("left"),surface("right")}
    current = scene
    for _, face in ipairs(scene.faces) do face.interactable = false end
    -- Load in isolation. No pointer mesh or collider touches the table.
    local function rise()
        if current ~= scene then return end
        for _,face in ipairs(scene.faces) do
            if face.isDestroyed() then return Strike.clear() end
            if face.spawning or face.loading_custom then return Wait.frames(rise,2) end
            disable(face)
        end
        Motion.run(0,.2,function(_,t)
            if current ~= scene then return false end
            draw(scene,scene.x,scene.z,1-(1-t)^3)
        end)
    end
    Wait.time(rise,.14)
end

return Strike
