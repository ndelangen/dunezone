"""Check territory name visibility and fit inside stronghold insets."""

import json
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fresh_save
from test import TABLE, to_python


class LetteringTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        script = fresh_save()["LuaScript"]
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

    def blocks(self):
        return [p for p in self.game.getObjects().values() if p.getGMNotes().startswith("dz:letters:")]

    def test_preload_paces_445_glyphs_and_keeps_view_changes_under_cover(self):
        play = self.board(["Plain"] * 89)
        play.hideNames = True
        self.lettering.start(play, True, 15)
        self.assertEqual(len(self.blocks()), 1)
        self.lettering.toggleNames(play, "Red")
        for count in range(2, 10):
            self.game.flush(1)
            self.assertEqual(len(self.blocks()), count)
            piece = self.game.find(f"dz:letters:{count}")
            self.assertLess(piece.getPosition().y, -3)
            self.assertIn("Red", piece.hidden.values())
            self.assertNotIn("Red", piece.hiders["dz:names"].values())
            self.assertIn("Grey", piece.hiders["dz:names"].values())
        self.assertEqual(sum(len(p.data.ChildObjects) for p in self.blocks()), 445)

    def test_saved_preload_reuses_placed_blocks_and_finishes_within_the_window(self):
        play = self.board(["Plain"] * 191)
        self.lettering.start(play, True, 15)
        first = self.game.find("dz:letters:1")
        self.game.discardCallbacks()
        restored = self.game.decode(json.dumps(to_python(play)))
        self.lua.execute(self.script).start(restored, True, 15)
        self.game.flush(14)
        self.assertEqual(len(self.blocks()), 20)
        self.assertFalse(first.isDestroyed())
        self.assertTrue(all(p.getPosition().y < -3 for p in self.blocks()))

    def test_reveal_cancels_pending_preload(self):
        play = self.board(["Plain"] * 25)
        self.lettering.start(play, True, 15)
        self.lettering.start(play)
        self.game.flush()
        self.assertEqual(len(self.blocks()), 3)
        self.assertTrue(all(p.getPosition().y == -0.5 for p in self.blocks()))

    def test_personal_view_covers_all_batches_through_preload_and_reveal(self):
        play = self.board(["Plain"] * 10 + ["Cárthag"])
        self.lettering.toggleNames(play, "White")
        self.lettering.start(play, True)
        first, second = [self.game.find(f"dz:letters:{n}") for n in (1, 2)]
        self.assertEqual(second.data.ChildObjects[1].Name, "3DText")
        first.attachInvisibleHider("other", True, self.lua.table("Blue"))
        for piece in (first, second):
            self.assertEqual(list(piece.hiders["dz:names"].values()), ["White"])
        self.lettering.toggleNames(play, "Red")
        for piece in (first, second):
            self.assertLess(piece.getPosition().y, -3)
            self.assertIn("Grey", piece.hidden.values())
            self.assertEqual(set(piece.hiders["dz:names"].values()), {"White", "Red"})
            # Layout clears the setup cover as each batch rises.
            piece.setPosition(self.lua.table(0, -0.25, 0))
            piece.setInvisibleTo(self.lua.table())
        self.lettering.toggleNames(play, "White")
        for piece in (first, second):
            self.assertEqual(piece.getPosition().y, -0.25)
            self.assertEqual(list(piece.hiders["dz:names"].values()), ["Red"])
        self.lettering.toggleNames(play, "Red")
        for piece in (first, second):
            self.assertIsNone(piece.hiders["dz:names"])
        self.assertEqual(list(first.hiders["other"].values()), ["Blue"])

    def test_personal_view_overrides_both_storm_defaults_after_reload(self):
        play = self.board(["Carthag"])
        self.lettering.start(play)
        piece = self.game.find("dz:letters:1")
        self.lettering.toggleNames(play, "White")
        play.hideNames = True
        self.lettering.start(play)
        self.assertEqual(piece.getPosition().y, -3)
        self.lettering.toggleNames(play, "Red")
        self.assertEqual(piece.getPosition().y, -0.5)
        self.assertEqual(len(piece.hiders["dz:names"]), 17)
        self.assertNotIn("Red", piece.hiders["dz:names"].values())
        self.assertIn("Grey", piece.hiders["dz:names"].values())
        self.assertIn("Black", piece.hiders["dz:names"].values())

        restored = self.game.decode(json.dumps(to_python(play)))
        piece.hiders = self.lua.table()
        lettering = self.lua.execute(self.script)
        lettering.start(restored)
        self.assertEqual(piece.getPosition().y, -0.5)
        self.assertNotIn("Red", piece.hiders["dz:names"].values())
        lettering.toggleNames(restored, "Red")
        self.assertEqual(piece.getPosition().y, -3)
        restored.hideNames = False
        lettering.start(restored)
        self.assertEqual(piece.getPosition().y, -0.5)
        self.assertEqual(list(piece.hiders["dz:names"].values()), ["White"])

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
