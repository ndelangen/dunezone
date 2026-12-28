"""Use the host's empty-space menu in the compiled TTS save."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, responses, to_python


class NativeTurnsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

    def setUp(self):
        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        fixtures = responses()
        game.fetch = lambda key: json.dumps(fixtures[key])
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE + """
            function printToColor(message, color) private, recipient = message, color end
            function printToAll(message) public = message end
            function print(message) host = message end
        """)
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))

    def load(self, saved=""):
        self.game.clearContextMenu()
        self.lua.execute(self.save["LuaScript"])
        self.game.onLoad(saved)
        self.game.flush()

    def toggle(self, color="White"):
        self.game.globalMenu["Toggle TTS turns (host)"](color, self.lua.table(0, 0, 0))

    def test_only_the_current_host_can_toggle_even_before_setup(self):
        g = self.game
        self.load()
        self.assertFalse(g.Turns.enable)
        g.Player.Red.seated, g.Player.Red.admin = True, True
        self.toggle("Red")
        self.assertFalse(g.Turns.enable)
        self.assertEqual((g.recipient, g.private), ("Red", "Only the host can change TTS turns."))
        self.assertIsNone(g.public)
        g.Player.White.host, g.Player.Red.host = False, True
        self.toggle("Red")
        self.assertTrue(g.Turns.enable)
        self.assertEqual(g.public, "TTS turns are on.")
        self.toggle("White")
        self.assertTrue(g.Turns.enable)

    def test_deal_and_reload_keep_native_settings_and_phase_order(self):
        g = self.game
        settings = dict(enable=True, type=2, order=["Red", "White"], turn_color="Red",
                        reverse_order=True, skip_empty_hands=True, pass_turns=False)
        g.Turns = self.lua.table_from(settings, recursive=True)
        picks = [dict(id=letter * 32, seat=i, ready=False) for i, letter in enumerate("ab", 1)]
        self.load(json.dumps(dict(stage="swap", count=2, rule="kiss", picks=picks)))
        for key in ("crest:1", "crest:2", "start"):
            g.flip(g.find("dz:swap:" + key))
        saved = g.onSave()
        self.assertIn("map", json.loads(saved))
        self.load(saved)
        self.assertEqual(to_python(g.Turns), settings)
        play = json.loads(g.onSave())
        self.toggle()
        self.assertEqual(g.public, "TTS turns are off.")
        self.assertEqual(to_python(g.Turns), dict(settings, enable=False))
        self.assertEqual(json.loads(g.onSave()), play)

    def test_refused_or_ignored_changes_report_the_actual_state(self):
        g = self.game
        self.load()
        for throws in (False, True):
            with self.subTest(throws=throws):
                g.throws = throws
                self.lua.execute("""
                    host = nil
                    Turns = setmetatable({}, {
                        __index = {enable=true},
                        __newindex = function() if throws then error("Turns are required") end end
                    })
                """)
                self.toggle()
                self.assertTrue(g.Turns.enable)
                self.assertEqual(g.host, "TTS turns stayed on.")
                self.assertIsNone(g.public)
        g.Turns = None
        self.toggle()
        self.assertEqual(g.host, "TTS turns are unavailable.")


if __name__ == "__main__":
    unittest.main()
