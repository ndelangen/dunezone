-- Only physical crests live here. Draft choices and deal odds come from Families.
local Rack = {}
local parked = {}
-- TTS numbers states from one. The active face is the main object, so
-- its own key is the only one omitted from States, including on reload.
function Rack.spawn(family, data)
    if #family.rows > 1 then
        data.States = {}
        for i, row in ipairs(family.rows) do
            if i ~= family.index then
                local face = Medal.crest(row, data.Transform.scaleX * 2, family.enabled)
                face.GMNotes = "dz:draft:variant:" .. row.id
                face.Hands, face.Sticky, face.Snap, face.Grid, face.DragSelectable = false, false, false, false, false
                face.Transform.rotY = 180
                data.States[tostring(i)] = face
            end
        end
    end
    return spawnObjectData({data=data})
end

function Rack.clear()
    parked = {}
end

function Rack.store(item)
    local object = item.object
    Motion.park(object)
    object.setGMNotes("dz:draft:parked:" .. item.choice)
    object.setName("")
    object.setDescription("")
    object.setVectorLines({})
    parked[item.family] = object
end

function Rack.dress(object, data)
    object.setName(data.Nickname or "")
    object.setDescription(data.Description or "")
    object.setColorTint(data.ColorDiffuse)
    local lines = data.AttachedVectorLines or {}
    for _, line in ipairs(lines) do
        -- Save data uses points3, while the live object API uses points.
        line.points, line.points3 = line.points3, nil
    end
    object.setVectorLines(lines)
end

function Rack.take(family, data)
    local object = parked[family]
    parked[family] = nil
    if not object or object.isDestroyed() then return end
    if #family.rows > 1 and object.getStateId() ~= family.index then
        object = object.setState(family.index)
        if not object then return end
    end
    local t = data.Transform
    object.setGMNotes(data.GMNotes)
    object.setScale({t.scaleX, t.scaleY, t.scaleZ})
    Rack.dress(object, data)
    Motion.unpark(object, {t.posX, t.posY, t.posZ}, {0, t.rotY, 0})
    object.setLock(data.Locked == true)
    object.interactable = not data.Locked
    return object
end

return Rack
