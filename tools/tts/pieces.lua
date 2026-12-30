local Pieces = {}

-- A card in TTS is 0.0272 inches thick. Above the sand at 0.650, keep ink,
-- storm and sector lines below a card, with Polar Sink above the moving storm.
Pieces.board = {
    center = {sand = 0.600, rock = 0.604, stronghold = 0.608, polar = 0.619},
    sector = 0.660, wedge = 0.664, lettering = 0.670, polarLettering = 0.679
}

-- An extension in a publication ID or cache token must survive a format change.
local function imageParts(url)
    return (url or ""):match("^([^?]*)(.*)$")
end

-- Older saves use PNG for the same prints.
function Pieces.jpgPath(url)
    local file, query = imageParts(url)
    return file:gsub("%.png$", ".jpg"), query
end

local function png(url)
    local file, query = imageParts(url)
    return file:gsub("%.jpg$", ".png") .. query
end

-- The original address identifies the print, even when two prints share a file.
function Pieces.printUrl(href)
    assert(type(href) == "string", "An image has not been published yet.")
    local path = (href:gsub("^https://dune%.zone/", "/"))
    local file = path:match("^([^?]+)%?v=[%w._~%%%-]+$") or path
    assert(file:match("^/published/[%w_%-]+/[%w_%.%-]+/[%w_%-]+%.jpg$") and not file:find("..", 1, true),
        "Expected a published image on dune.zone.")
    if file:match("^/published/boards/") then return "https://dune.zone" .. path end
    if file:match("^/published/board%-skins/") or file:match("^/published/custom%-board%-skins/") then
        path = png(path)
    end
    return api .. "images/" .. path:sub(12)
end

local function image(href)
    return Files.resolve(Pieces.printUrl(href))
end

Pieces.image = image

function Pieces.rounded(url)
    return Files.resolve(png(url) .. (url:find("?",1,true) and "&" or "?") .. "shape=plan")
end

-- A save can catch a decal or relief at its staging point. Its attachment
-- callback will not survive a reload. Only discard our unmounted models,
-- before the board and tracker restore any missing copies.
function Pieces.clearUnattached()
    for _, object in ipairs(getObjects()) do
        local tag = object.getGMNotes() or ""
        if (tag:match("^dz:decal:") or tag:match("^dz:readout:") or tag:match("^/obj/[%a_]+/[%w_%-]+%.obj$"))
            and object.getLock() and math.abs(object.getPosition().y + 2) < 0.001 then
            local mesh = object.getData().CustomMesh
            if tag:match("^dz:readout:") or mesh and (tag:match("^dz:decal:") or Files.matches(mesh.MeshURL, tag)) then
                object.destruct()
            end
        end
    end
end

function Pieces.model(path)
    assert(path:match("^/obj/[%a_]+/[%w_%-]+%.obj$"), "Invalid Dune Zone mesh.")
    return Files.url(path)
end

local pendingRelief = {}
-- The project's vector exporter fits the symbol in a 100-unit square, with its origin at a corner.
function Pieces.relief(base, symbol, size, height, tint, turn, keepAttachments)
    local path = symbol:gsub("^/vector/", "/obj/"):gsub("%.svg$", ".obj")
    local id = base.getGUID()
    if not keepAttachments then pendingRelief[id] = nil end
    for _, old in ipairs(base.getAttachments() or {}) do
        if old.gm_notes == path then return end
        if not keepAttachments then base.removeAttachment(old.index).destruct() end
    end
    local url = Pieces.model(path)
    local function fit(piece)
        -- The same medallion can already be showing the next faction.
        if not keepAttachments then
            if pendingRelief[id] ~= fit then return piece.destruct() end
            pendingRelief[id] = nil
        end
        if not base or base.isDestroyed() then return piece.destruct() end
        local p, yaw = base.getPosition(), base.getRotation().y + (turn or 0)
        local a = math.rad(yaw)
        local dx = size * (math.cos(a) + math.sin(a)) / 2
        local dz = size * (math.cos(a) - math.sin(a)) / 2
        piece.setPosition({p.x - dx, p.y + height, p.z - dz})
        piece.setRotation({0, 180 + yaw, 0})
        base.addAttachment(piece)
    end
    if not keepAttachments then pendingRelief[id] = fit end
    local p = base.getPosition()
    local relief = spawnObjectData({data = {
        Name = "Custom_Model", GMNotes = path, Locked = true, DragSelectable = false,
        Tooltip = false, ColorDiffuse = tint,
        CustomMesh = {MeshURL = url, TypeIndex = 4, MaterialIndex = 3, Convex = false, CastShadows = false},
        Transform = {posX = p.x, posY = -2, posZ = p.z, rotX = 0, rotY = 180, rotZ = 0,
            scaleX = size / 100, scaleY = 0.0034, scaleZ = size / 100}
    }, callback_function = fit})
    relief.interactable = false
end

-- Models are addressed relative to the same API as the board, never an editor-provided URL.
function Pieces.skin(skin)
    if not skin.shading then return image(skin.front) end
    local hash, key = skin.shading:match("^skins/([a-f0-9]+)%.([a-z0-9]+)%.png$")
    assert(hash and #hash == 64 and (key == "gf9" or key == "fancy" or key == "treachery"), "Invalid board skin.")
    return Files.resolve(api .. skin.shading)
end

function Pieces.landscape(board, skin)
    local function address(path)
        assert(path:match("^boards/[%da-f]+/[%d%-a-z]+%.obj$"), "Invalid board model.")
        return Files.resolve(api .. path)
    end
    local function model(name, path, texture, x, y, z, tag)
        local mesh = address(path)
        return {
            Name = "Custom_Model", Nickname = name, GMNotes = tag,
            Hands = false, Sticky = false, Locked = true, DragSelectable = false,
            CustomMesh = {MeshURL = mesh, DiffuseURL = texture, ColliderURL = mesh,
                Convex = false, MaterialIndex = 3, TypeIndex = 4, CastShadows = false,
                CustomShader = {SpecularIntensity = 0, SpecularSharpness = 2, FresnelStrength = 0}},
            Transform = {posX = x, posY = y, posZ = z, rotX = 0, rotY = 0, rotZ = 0,
                scaleX = 1, scaleY = 1, scaleZ = 1}
        }
    end
    local shapes = {}
    local tint = {sand = gameColors.mapSand, rock = gameColors.mapRock, stronghold = gameColors.mapStronghold, polar = "#FFFFFF"}
    local texture = skin and Pieces.skin(skin)
    for i, part in ipairs(board.territories) do
        local path = skin and part.model:gsub("%.obj$", "-skin.obj") or part.model
        local piece = model(part.name, path, texture, part.x, Pieces.board.center[part.type], part.z, "dz:terrain:" .. i)
        if not skin or skin.shading then piece.ColorDiffuse = Pieces.tint(tint[part.type]) end
        shapes[#shapes + 1] = piece
    end
    return shapes
end

local function transform(scale, faceDown)
    return {
        posX = 0, posY = 0, posZ = 0, rotX = 0, rotY = 180, rotZ = faceDown and 180 or 0,
        scaleX = scale, scaleY = scale, scaleZ = scale
    }
end

function Pieces.tile(name, front, back, diameter, stackable, edge)
    local size = transform(diameter / 2)
    size.scaleY = 1
    local print = Pieces.printUrl(front)
    local url = Files.resolve(print)
    return {
        Name = "Custom_Tile", Nickname = name, Transform = size,
        Memo = not stackable and url ~= print and "dz:front:" .. print or nil,
        ColorDiffuse = edge and Pieces.tint(edge),
        Hands = true, HideWhenFaceDown = true,
        CustomImage = {
            ImageURL = url, ImageSecondaryURL = back and image(back) or url, ImageScalar = 1,
            CustomTile = {Type = 2, Thickness = 0.1, Stackable = stackable == true, Stretch = true}
        }
    }
end

-- Leader slots and rounded dial art need the original print after a reload.
function Pieces.tileFront(data)
    return (data.Memo or ""):match("^dz:front:(.+)$") or (data.CustomImage and data.CustomImage.ImageURL)
end

-- Fresh tiles can all have blank GUIDs. Take verified singles from the
-- highest index down so each draw leaves the remaining indices intact.
function Pieces.looseTiles(bag, tag)
    local contents, indices = bag.getData().ContainedObjects or {}, {}
    for _, entry in ipairs(bag.getObjects()) do
        local tile = entry.index and contents[entry.index + 1]
        if entry.gm_notes == tag and tile and tile.GMNotes == tag and tile.Name == "Custom_Tile"
            and (tile.Number or 1) <= 1 and not (tile.ContainedObjects and #tile.ContainedObjects > 0) then
            indices[#indices+1] = entry.index
        end
    end
    table.sort(indices)
    return indices
end

-- TTS calls a stack of custom tiles a Tile. It counts as just one object in a
-- bag. Peel off all but the last tile so the quantity on the case stays exact.
function Pieces.deposit(coins, bag, prepare, accepted)
    if not bag or bag.isDestroyed() then return end
    local q = bag.getPosition()
    local function put(coin)
        if not coin or coin.isDestroyed() or bag.isDestroyed() then return end
        if coin.held_by_color and coin.held_by_color ~= "" then return end
        -- A split can outlast the public placement of the bag or tile.
        if prepare and prepare(coin) == false then return end
        if bag.putObject(coin) and accepted then accepted() end
    end
    local amount = coins.getQuantity()
    if amount <= 1 then return put(coins) end
    local id = coins.getGUID()
    for i = 1, amount - 1 do
        if not coins.takeObject({
            position = {q.x, q.y + 1 + (i % 16) * 0.14, q.z}, smooth = false, callback_function = put
        }) then break end
    end
    -- As the stack becomes one tile, TTS replaces its object handle.
    -- The GUID survives. Wait for the new tile before putting it away.
    Wait.frames(function()
        local last = getObjectFromGUID(id)
        if last and last.getQuantity() <= 1 and (not last.held_by_color or last.held_by_color == "") then put(last) end
    end, 2)
end

function Pieces.spice(front)
    local token = Pieces.tile("Spice", front, front, 0.8, true, gameColors.spiceStack)
    token.GMNotes, token.Hands = "dz:spice", false
    return token
end

-- Map markers use a spice token as their unit. A Discovery has to fit the
-- same territory whether taken by hand from its case or placed by a card.
function Pieces.boardToken(token, physicalSize)
    local radius = 0.4 * (physicalSize or 1)
    token.Transform.scaleX, token.Transform.scaleZ = radius, radius
    token.Hands, token.HideWhenFaceDown = false, false
    token.CustomImage.CustomTile.Stackable = false
    token.CustomImage.CustomTile.Thickness = 0.08
end

function Pieces.tint(hex)
    local color = tonumber((hex or ""):match("^#(%x%x%x%x%x%x)") or "C19B66", 16) or 0xC19B66
    return {
        r = math.floor(color / 65536) / 255, g = math.floor(color / 256) % 256 / 255,
        b = color % 256 / 255, a = 1
    }
end

function Pieces.trim(r, y, thickness, color)
    local points = {}
    for i = 0, 47 do
        local a = i * math.pi / 24
        points[#points + 1] = {x = r * math.cos(a), y = y, z = r * math.sin(a)}
    end
    return {points3 = points, loop = true, thickness = thickness, color = color}
end

-- The native container stays locked to the felt. A flat collider makes
-- the whole symbol usable, including the space between the spokes.
function Pieces.personalCase(name, tag, symbol, radius, contents)
    local size = transform(radius)
    size.scaleY = 0.10
    return {
        Name = "Custom_Model_Bag", Nickname = name, GMNotes = tag, Transform = size,
        Bag = {Order = 1}, ContainedObjects = contents, Hands = false, Locked = true,
        DragSelectable = false, Sticky = false, Snap = false, Grid = false,
        ColorDiffuse = Pieces.tint("#FFFCC7"),
        CustomMesh = {
            MeshURL = Pieces.model("/obj/cases/" .. symbol .. "-symbol.obj"),
            ColliderURL = Pieces.model("/obj/cases/collider.obj"), Convex = true,
            TypeIndex = 6, MaterialIndex = 3, CastShadows = false,
            CustomShader = {SpecularIntensity = 0.08, SpecularSharpness = 5, FresnelStrength = 0.05}
        }
    }
end

function Pieces.items(seat, extras)
    local items = Pieces.personalCase("Faction items", "dz:items:" .. seat, "worthless", .7, extras)
    items.Transform.rotY = 90
    items.Description = "Drop pieces here to store them. Right-click for Search, rulebooks, the table guide and view settings."
    return items
end

function Pieces.bag(name, contents, hex)
    local first = contents[1]
    local spice = first and first.GMNotes == "dz:spice"
    local face = first and first.CustomImage and first.CustomImage.ImageURL
    if not face and first and first.CustomDeck then
        local _, sheet = next(first.CustomDeck)
        if sheet then face = sheet.BackURL end
    end
    local size = transform(spice and 1 or 0.76)
    size.rotY = 0
    size.scaleY = spice and 0.15 or size.scaleX * 1.18
    local rings = {Pieces.trim(0.90, 0.508, 0.056, Pieces.tint("#F3C57C"))}
    if spice then
        rings[#rings + 1] = Pieces.trim(0.858, 0.504, 0.022, Pieces.tint("#94512C"))
    end
    return {
        Name = "Custom_Model_Bag", Nickname = name, Transform = size, GMNotes = "dz:case",
        Bag = {Order = 1}, ContainedObjects = contents, Hands = false,
        Locked = spice == true, DragSelectable = not spice, Sticky = false, Snap = false, Grid = false,
        AttachedVectorLines = rings, ColorDiffuse = Pieces.tint(face and "#FFFFFF" or hex),
        CustomMesh = {
            MeshURL = Pieces.model(spice and "/obj/cases/spice.obj" or "/obj/cases/reserve.obj"),
            ColliderURL = Pieces.model("/obj/cases/collider.obj"), DiffuseURL = face,
            Convex = true, TypeIndex = 6, MaterialIndex = 3, CastShadows = true,
            CustomShader = {SpecularIntensity = 0.08, SpecularSharpness = 5, FresnelStrength = 0.05}
        }
    }
end

-- The memo follows the individual card through a shuffle. Keep its title,
-- tooltip and GM notes free of any clue about a hidden face.
function Pieces.battlePriority(object)
    local memo = object.memo or ""
    local group = memo:match("^dz:battle:([12])$") or memo:match("^dz:print:([12])\n")
    return tonumber(group) or 3
end

function Pieces.cardFaces(card, sheet)
    local front, back = (card.Memo or ""):match("^dz:print:[123]\n([^\n]+)\n([^\n]+)$")
    if front then return front, back end
    if sheet then return sheet.FaceURL, sheet.BackURL end
end

-- Each distinct pair of faces has a one-card sheet. Copies share its ID.
-- Leave names off individual cards so a hidden card never announces its face.
function Pieces.deck(name, cards)
    assert(#cards > 0, "The deck is empty.")
    local sheets, indices, contents = {}, {}, {}
    for i, card in ipairs(cards) do
        local front, back = Pieces.printUrl(card.front), Pieces.printUrl(card.back)
        local key = front .. "\n" .. back
        local index = indices[key] or nextDeckId()
        local sheet = string.format("%d", index)
        if not indices[key] then
            indices[key] = index
            sheets[sheet] = {
                FaceURL = Files.resolve(front), BackURL = Files.resolve(back), NumWidth = 1, NumHeight = 1,
                BackIsHidden = true, UniqueBack = false, Type = 0
            }
        end
        local priority = card.asset and card.asset.data and card.asset.data.battlePriority
        local rank = (priority == 1 or priority == 2) and priority
        local memo = rank and "dz:battle:" .. rank or nil
        if sheets[sheet].FaceURL ~= front or sheets[sheet].BackURL ~= back then
            memo = "dz:print:" .. (rank or 3) .. "\n" .. key
        end
        contents[i] = {
            Memo = memo,
            Name = "CardCustom", Transform = transform(0.9), CardID = index * 100,
            GMNotes = card.treachery and "dz:treachery" or nil,
            Hands = true, HideWhenFaceDown = true, CustomDeck = {[sheet] = sheets[sheet]}
        }
    end
    if #contents == 1 then return contents[1] end
    for i = #contents, 2, -1 do
        local j = math.random(i)
        contents[i], contents[j] = contents[j], contents[i]
    end
    local ids = {}
    for i, card in ipairs(contents) do ids[i] = card.CardID end
    return {
        Name = "Deck", Nickname = name, Transform = transform(0.9, true),
        DeckIDs = ids, CustomDeck = sheets, ContainedObjects = contents, HideWhenFaceDown = true
    }
end

function Pieces.reserveSheets(data)
    for id in pairs(data.CustomDeck or {}) do sheetId = math.max(sheetId, tonumber(id) or 0) end
    for _, child in ipairs(data.ContainedObjects or {}) do Pieces.reserveSheets(child) end
    for _, child in ipairs(data.ChildObjects or {}) do Pieces.reserveSheets(child) end
end

-- TTS merges custom sheet tables by numeric ID. After a reload, an ID
-- already used by a real card (even inside a bag) must never be reassigned.
function Pieces.resumeSheets(queue, later, savedId)
    sheetId = math.max(sheetId, tonumber(savedId) or 0)
    for _, piece in ipairs(getObjects()) do
        if piece.type == "Card" or piece.type == "Deck" or piece.type == "Bag"
            or piece.type == "Custom_Model_Bag" or (piece.getGMNotes() or ""):match("^dz:alliance:")
            then Pieces.reserveSheets(piece.getData()) end
    end
    for _, data in ipairs(queue or {}) do Pieces.reserveSheets(data) end
    for _, data in ipairs(later or {}) do Pieces.reserveSheets(data) end
end

local function token(member, edge)
    local asset = member.asset
    assert(asset.type:match("^token%-"), "Expected a token.")
    assert(member.back and member.backMode ~= "dangling", "A token has no published back.")
    local size = asset.data and asset.data.physicalSize or 1
    assert(type(size) == "number" and size >= 0.2 and size <= 2, "Invalid token size.")
    local piece = Pieces.tile(asset.name, member.front, member.back, size * 1.4, true, edge)
    if asset.type == "token-plate" then piece.CustomImage.CustomTile.Type = 0 end
    return piece
end

function Pieces.asset(supply, edge)
    assert(supply and supply.asset and not supply.membersTruncated, "Incomplete catalogue entry.")
    assert(supply.backMode ~= "dangling", "The asset references a missing back.")
    local name, kind = supply.asset.name, supply.asset.type
    if kind:match("^card%-") then
        return Pieces.deck(name, {supply})
    end
    if kind:match("^token%-") then return token(supply, edge) end
    assert(kind == "deck" or kind == "bundle", "Unsupported asset type.")
    assert(supply.members and #supply.members > 0, "The container is empty.")
    local contents = {}
    for _, member in ipairs(supply.members) do
        local count = member.count
        assert(type(count) == "number" and count >= 1 and count <= 100 and count % 1 == 0,
            "Invalid number of copies.")
        assert(#contents + count <= 500, "Too many pieces in this container.")
        if kind == "deck" then
            assert(member.asset.type:match("^card%-"), "Expected a card in the deck.")
            for i = 1, count do
                contents[#contents + 1] = {
                    front = member.front, back = supply.back, asset = member.asset,
                    treachery = member.asset.type == "card-treachery"
                }
            end
        else
            for i = 1, count do contents[#contents + 1] = token(member, edge) end
        end
    end
    if kind == "deck" then
        -- Even a one-card supply deck starts face down.
        local deck = Pieces.deck(name, contents)
        deck.Transform.rotZ = 180
        return deck
    end
    return Pieces.bag(name, contents)
end

return Pieces
