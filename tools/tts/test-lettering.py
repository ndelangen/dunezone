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

    def test_opening_smaller_than_one_scale_step_keeps_the_ink_inside(self):
        play = self.board(["Carthag"])
        for point in play.details[1].band.tracks[1].values():
            point[1] *= 0.047
        self.lettering.start(play)
        glyphs = self.game.find("dz:letters:1").data.ChildObjects
        first, last = glyphs[1].Transform, glyphs[7].Transform
        self.assertGreater(first.posY, 0)
        self.assertGreater(first.posX, 3 - 0.007)
        self.assertLess(last.posX + 86 * last.scaleX, 3 + 0.007)

    def test_long_native_name_wraps_without_splitting_accented_letters(self):
        name = "É山" * 64
        play = self.board([name])
        for point in play.details[1].band.tracks[1].values():
            point[1] *= 0.28
        self.lettering.start(play)
        label = self.game.find("dz:letters:1").data.ChildObjects[1]
        self.assertGreater(label.Transform.posY, 0)
        lines = label.Text.Text.splitlines()
        self.assertGreater(len(lines), 1)
        self.assertEqual("".join(lines), name)
        self.assertLessEqual(max(map(len, lines)) * 80 * 0.00385 * label.Text.fontSize / 23, 0.4)

    def test_native_letter_uses_available_ink_space_when_padding_does_not_fit(self):
        play = self.board(["É"])
        for point in play.details[1].band.tracks[1].values():
            point[1] *= 0.085
        self.lettering.start(play)
        label = self.game.find("dz:letters:1").data.ChildObjects[1]
        self.assertGreater(label.Transform.posY, 0)
        self.assertEqual(label.Text.Text, "É")
        self.assertLessEqual(label.Text.fontSize * 80 * 0.00385 / 23, 0.09)

    def test_cached_native_label_respects_authored_width_after_one_upgrade(self):
        play = self.board(["Cárthag"])
        self.lettering.start(self.lua.table(labels=play.labels))
        old = self.game.find("dz:letters:1")
        play.insetLabels = True
        play.labels[1].width = 0.65
        self.lettering.start(play)
        self.assertTrue(old.isDestroyed())
        fitted = self.game.find("dz:letters:1")
        text = fitted.data.ChildObjects[1].Text
        self.assertEqual(text.Text, "Cárthag")
        self.assertEqual(text.fontSize, 6)
        self.lua.execute(self.script).start(play)
        self.assertFalse(fitted.isDestroyed())


if __name__ == "__main__":
    unittest.main()
