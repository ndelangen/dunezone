"""Check Copperplate labels against the stronghold insets in a saved table."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


class LetteringTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        script = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))["LuaScript"]
        cls.script = script + "\nreturn Lettering"

    def setUp(self):
        self.lua = LuaRuntime()
        self.game = self.lua.globals()
        self.game.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.lua.execute(TABLE)
        self.lettering = self.lua.execute(self.script)

    def board(self, names):
        labels, details = [], []
        for i, name in enumerate(names, 1):
            labels.append(dict(name=name, x=0.6, y=0.3, width=2.286))
            if name == "Plain":
                details.append({})
                continue
            track = [[-1, 1], [-1, -1], [1, -1], [1, 1], [-1, 1]]
            details.append(dict(band=dict(tracks=[track]), inset=dict(width=0.08)))
            tile = dict(Name="Custom_Model", GMNotes=f"dz:terrain:{i}", Transform=dict(posX=3, posZ=6))
            self.game.spawnObjectData(self.lua.table_from(dict(data=tile), recursive=True))
        return self.lua.table_from(dict(labels=labels, details=details), recursive=True)

    def test_only_the_name_touching_the_inset_shrinks(self):
        play = self.board(["Carthag", "Tabr", "Plain"])
        self.lettering.start(play)
        glyphs = self.game.find("dz:letters:1").data.ChildObjects
        first = glyphs[1].Transform
        self.assertGreater(first.posX, 2.04)
        self.assertLess(glyphs[7].Transform.posX + 86 * first.scaleX, 3.96)
        self.assertAlmostEqual(first.scaleZ, first.scaleX)
        self.assertGreater(first.scaleX, 0.003)
        self.assertEqual(glyphs[8].Transform.scaleX, 0.00385)
        self.assertEqual(glyphs[12].Transform.scaleX, 0.00385)
        self.assertEqual(play.labels[1].width, 2.286)

    def test_older_save_replaces_only_the_affected_batch_once(self):
        play = self.board(["Plain"] * 10 + ["Carthag"])
        self.lettering.start(self.lua.table(labels=play.labels))
        first, second = [self.game.find(f"dz:letters:{n}") for n in (1, 2)]
        self.lettering.start(play)
        self.assertFalse(first.isDestroyed())
        self.assertTrue(second.isDestroyed())
        fitted = self.game.find("dz:letters:2")
        restored = self.game.decode(json.dumps(to_python(play)))
        restored.hideNames = True
        self.lua.execute(self.script).start(restored)
        for piece in (first, fitted):
            self.assertFalse(piece.isDestroyed())
            self.assertEqual(piece.getPosition().y, -3)

    def test_narrow_homebrew_inset_fits_both_vector_and_native_text(self):
        play = self.board(["Carthag", "Cárthag"])
        for face in play.details.values():
            for point in face.band.tracks[1].values():
                point[1] *= 0.48
        self.lettering.start(play)
        glyphs = self.game.find("dz:letters:1").data.ChildObjects
        self.assertGreater(glyphs[1].Transform.posX, 2.58)
        self.assertLess(glyphs[7].Transform.posX, 3.42)
        self.assertEqual(glyphs[8].Text.Text, "Cárthag")
        self.assertGreater(glyphs[8].Text.fontSize, 6)
        self.assertLess(glyphs[8].Text.fontSize, 12)


if __name__ == "__main__":
    unittest.main()
