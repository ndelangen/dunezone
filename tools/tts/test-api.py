"""Exercise the live API probe offline, including unsupported userdata lookups."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime


class TestApi(unittest.TestCase):
    def test_discovers_lookups_without_calling_actions(self):
        root = Path(__file__).resolve().parents[2]
        source = subprocess.check_output(["bun", "run", "tts:api", "--lua"], cwd=root, text=True)
        lua = LuaRuntime()
        lua.globals().decode = lambda value: lua.table_from(json.loads(value), recursive=True)
        lua.execute("""
        JSON = {decode = decode, encode = function(value) return value end}
        local function neverCall() error('probe invoked an action') end
        local function unsupported(_, key) error('unsupported member ' .. key) end
        Player = {
          getColors = function() return {'White', 'Grey', 'Black', 'Plum'} end,
          Medium = {Desktop = 0, VR = 1},
          White = setmetatable({
            color = 'White', drawHandStash = neverCall, getHandObjects = neverCall
          }, {__index = unsupported}),
          Black = {color = 'Black'},
          Plum = {color = 'Plum'},
        }
        setmetatable(Player, {__index = unsupported})
        VisualUI = {loading = false, reset = neverCall, getDocument = neverCall}
        """)
        result = lua.execute(source)
        self.assertEqual(list(result.seats.values()), ["Plum", "White"])
        self.assertEqual(list(result.addressable.values()), ["Black", "Plum", "White"])
        self.assertEqual(list(result.methods.manager.values()), ["getColors"])
        self.assertEqual(list(result.methods.player.values()), ["drawHandStash", "getHandObjects"])
        self.assertEqual(list(result.methods.visualUI.values()), ["getDocument", "reset"])
        self.assertEqual(result.devices.Desktop, 0)


if __name__ == "__main__":
    unittest.main()
