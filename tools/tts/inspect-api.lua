-- TTS exposes most objects as userdata. Check declared names without calling the methods.
local function functions(receiver, names)
  local found = {}
  for _, name in ipairs(names) do
    local ok, value = pcall(function() return receiver[name] end)
    if ok and type(value) == 'function' then table.insert(found, name) end
  end
  return found
end

local colors = Player.getColors()
table.sort(colors)
local seats, addressable, devices = {}, {}, {}
for _, color in ipairs(colors) do
  if color ~= 'Grey' and color ~= 'Black' then table.insert(seats, color) end
  local ok, player = pcall(function() return Player[color] end)
  if ok and player and player.color == color then table.insert(addressable, color) end
end
for key, value in pairs(Player.Medium) do devices[key] = value end

return JSON.encode({
  colors = colors, seats = seats, addressable = addressable, devices = devices,
  methods = {
    manager = functions(Player, methods.manager),
    player = functions(Player.White, methods.player),
    visualUI = functions(VisualUI, methods.visualUI),
  },
})
