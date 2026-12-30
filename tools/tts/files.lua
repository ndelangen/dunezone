local Files = {}
local site = "https://dune.zone"
local root = site .. "/published/files/"

-- Older factions can still name the retired blank CHOAM emblem.
tableFiles["/obj/emblem/choam.obj"] = tableFiles["/obj/generic/choam.obj"]
tableFiles["/obj/outline/emblem-choam.obj"] = tableFiles["/obj/outline/generic-choam.obj"]
tableFiles["/obj/prediction/emblem-choam.png"] = tableFiles["/obj/prediction/generic-choam.png"]

-- The catalogue can gain artwork and table sizes after a player downloads the starter.
-- Only these generated paths can use the site's original address if the save lacks a hash.
local models = {decal=true, emblem=true, generic=true, icon=true, outline=true, troop=true, troop_modifier=true}
local function cataloguePath(path)
    local group = path:match("^/obj/([a-z_]+)/[a-zA-Z0-9_%-]+%.obj$")
    return models[group] or path:match("^/obj/prediction/emblem%-[a-zA-Z0-9_%-]+%.png$")
        or path:match("^/obj/prediction/generic%-[a-zA-Z0-9_%-]+%.png$")
        or path:match("^/obj/table/%d+%.obj$") or path:match("^/obj/table/%d+%-collider%.obj$")
        or path == "/obj/table/rail.png"
end

function Files.url(path)
    local file = tableFiles[path]
    if file == nil and cataloguePath(path) then return site .. path end
    local hash, ext = (file or ""):match("^([0-9a-f]+)%.([a-z]+)$")
    assert(hash and #hash == 64 and ext == path:match("%.([a-z]+)$"), "Invalid Dune Zone file " .. path)
    return root .. file
end

-- Saves made before the file manifest used the logical path, sometimes with a version query.
function Files.matches(url, path)
    return tableFiles[path] and url == Files.url(path)
        or (url or ""):match("^[^?]+") == site .. path
end

-- A saved table can still print a deck, add a token or open a dial without
-- requesting the catalogue again. Keep the exact edition of each file.
Files.dynamic = {}

function Files.include(files)
    if type(files) ~= "table" then return end
    for path, file in pairs(files) do Files.dynamic[path] = file end
end

function Files.resolve(url, files)
    local path = url:sub(#site + 1)
    local ext = path:match("^[^?]+"):match("%.(%a+)$")
    if ext == "jpg" then
        path = path:gsub("^/api/tts/v1/images/", "/published/"):gsub("^/api/tts/v1/covers/", "/user-images/")
    end
    local file = (files or Files.dynamic)[path]
    if type(file) ~= "string" then return url end
    if file == path and path:match("^/user%-images/") then return site .. file end
    local hash, kind = file:match("^/published/files/([0-9a-f]+)%.(%a+)$")
    if hash and #hash == 64 and ext == kind then return site .. file end
    return url
end

return Files
