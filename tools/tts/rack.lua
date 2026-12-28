-- Only physical crests live here. Draft choices and deal odds come from Families.
local Rack = {}
local parked = {}
local limit = 64

function Rack.reserve(families)
    limit = math.max(64, families)
end

function Rack.clear()
    parked = {}
end

function Rack.store(item)
    local id, object = item.choice, item.object
    Motion.park(object)
    object.setGMNotes("dz:draft:parked:" .. id)
    object.setName("")
    object.setDescription("")
    object.setVectorLines({})
    parked[#parked+1] = {id=id, object=object}
end

-- Evict after reclaiming the incoming page. Otherwise a full rack can evict
-- precisely the crests the player is turning back to see.
function Rack.trim()
    while #parked > limit do
        local old = table.remove(parked, 1).object
        if not old.isDestroyed() then old.destruct() end
    end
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

-- Each variant can have its own printed token, even in the same family.
function Rack.take(id, data)
    for i = #parked, 1, -1 do
        local entry = parked[i]
        if entry.id == id then
            local object = table.remove(parked, i).object
            if not object.isDestroyed() then
                local t = data.Transform
                object.setGMNotes(data.GMNotes)
                object.setScale({t.scaleX, t.scaleY, t.scaleZ})
                Rack.dress(object, data)
                Motion.unpark(object, {t.posX, t.posY, t.posZ}, {0, t.rotY, 0})
                object.setLock(data.Locked == true)
                object.interactable = not data.Locked
                return object
            end
        end
    end
end

return Rack
