"""Check the seat emblems in the compiled Tabletop Simulator script."""

import json
import math
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fixture_script, static_url
from test import TABLE


ATREIDES = {"emblemObj": "/obj/emblem/atreides.obj", "color": "#216123"}
CHOAM = {"emblemObj": "/obj/generic/choam.obj", "color": "#B11B20"}


class InlayTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.script = fixture_script()

    def setUp(self):
        self.lua = LuaRuntime()
        self.game = self.lua.globals()
        self.game.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.lua.execute(TABLE)
        self.reload()

    def reload(self):
        self.inlay, self.table, self.seats, self.vats, self.tanks = self.lua.execute(self.script + """
function seatPlayers(n)
    game.session.seats = {}
    for i = 1, n do game.session.seats[i] = available[i] end
end
return Inlay, Tabletop, seatPlayers, Vats, Tanks
""")
        self.seats(6)

    def objects(self):
        return list(self.game.getObjects().values())

    def test_tanks_replace_legacy_tokens_with_the_seat_art_or_a_clear_bay(self):
        symbol = self.vats.symbol
        row = self.lua.table(seat=1)
        game = self.lua.table_from({"inlays": [{**CHOAM, "seat": 1}]}, recursive=True)
        old = self.lua.execute('return spawnObjectData({data={Name="Custom_Tile",GMNotes="dz:tanks:1"}})')
        base = symbol(game, row, 0, 6, old)
        self.assertTrue(old.isDestroyed())
        self.assertTrue(base.getLock())
        self.assertFalse(base.interactable)
        self.assertAlmostEqual(base.getPosition().z, -self.vats.center)
        crest = base.data.ChildObjects[1]
        self.assertEqual(crest.CustomMesh.MeshURL, static_url(CHOAM["emblemObj"]))
        self.assertEqual(crest.CustomMesh.ColliderURL, static_url("/obj/copperplate/collider.obj"))
        self.assertGreater(base.getPosition().y + crest.Transform.posY + 10 * crest.Transform.scaleY, 0.504)
        self.assertEqual(symbol(game, row, 0, 6, base).getGUID(), base.getGUID())
        empty = symbol(self.lua.table(), row, 0, 6, base)
        self.assertFalse(empty.interactable)
        self.assertFalse(len(empty.data.ChildObjects))
        self.assertTrue(base.isDestroyed())

    def test_tank_symbols_keep_even_margins_along_the_arc(self):
        for count in range(2, 17):
            self.seats(count)
            rows = [{"seat": seat} for seat in range(1, count + 1)]
            inlays = [{**ATREIDES, **row} for row in rows]
            self.tanks.start(self.lua.table_from({"count": count, "tanks": rows, "inlays": inlays}, recursive=True))
            self.game.flush()
            for seat in range(1, count + 1):
                mark = self.game.find(f"dz:tanks:{seat}")
                p = mark.getPosition()
                angle = math.atan2(p.x, -p.z)
                self.assertAlmostEqual(angle, self.vats.halfAngle * ((2 * seat - 1) / count - 1))
                self.assertAlmostEqual(mark.getRotation().y, -math.degrees(angle))
                r = math.hypot(p.x, p.z)
                art = mark.data.ChildObjects[1].Transform
                half = 50 * art.scaleX
                self.assertAlmostEqual(art.scaleX, art.scaleZ)
                self.assertAlmostEqual(art.posX, -half)
                self.assertAlmostEqual(art.posZ, -half)
                self.assertAlmostEqual(r - self.vats.inner, self.vats.outer - r)
                self.assertGreater(r - half - self.vats.inner, .4)
                self.assertGreater(self.vats.outer - math.hypot(r + half, half), .4)
                # Even a square homebrew mark must clear the radial edges.
                self.assertGreater((r - half) * math.tan(self.vats.halfAngle / count) - half, .15)

    def test_reload_retires_the_label_and_realigns_reused_marks(self):
        rows = [{"seat": seat} for seat in range(1, 17)]
        play = self.lua.table_from({"count": 16, "tanks": rows,
                                    "inlays": [{**ATREIDES, **row} for row in rows]}, recursive=True)
        self.seats(16)
        self.tanks.start(play)
        self.game.flush()
        label = self.lua.execute('return spawnObjectData({data={Name="BlockSquare", GMNotes="dz:tanks:label"}})')
        label.setPosition(self.lua.table(0, -0.5, -20.86))
        # A narrow bay keeps the same mark size with or without a label.
        mark = self.game.find("dz:tanks:1")
        mark.setPosition(self.lua.table(0, -0.5, -19.4))
        mark.setRotation(self.lua.table(0, 0, 0))
        self.reload()
        self.seats(16)
        self.tanks.start(play)
        self.game.flush()
        self.assertTrue(label.isDestroyed())
        self.assertNotIn("dz:tanks:label", [o.getGMNotes() for o in self.objects()])
        self.assertEqual(self.game.find("dz:tanks:1").getGUID(), mark.getGUID())
        first, last = mark.getPosition(), self.game.find("dz:tanks:16").getPosition()
        self.assertAlmostEqual(first.x, -last.x)
        self.assertAlmostEqual(first.z, last.z)
        self.assertAlmostEqual(math.hypot(first.x, first.z), 19.65)
        self.assertAlmostEqual(mark.getRotation().y, -math.degrees(math.atan2(first.x, -first.z)))

    def test_alignment_and_clearance(self):
        for count in range(2, 17):
            self.seats(count)
            for seat in range(1, count + 1):
                self.inlay.set(seat, self.lua.table_from(ATREIDES))
                mark, = self.objects()
                mesh = mark.data.CustomMesh
                self.assertEqual(mesh.MeshURL, static_url(ATREIDES["emblemObj"]))
                self.assertEqual(mesh.ColliderURL, static_url("/obj/copperplate/collider.obj"))
                self.assertFalse(mark.interactable)
                self.assertTrue(mark.getLock())
                # TTS mirrors OBJ X on import. Check the center, top and right in player space.
                for x, z in ((50, 50), (50, 100), (100, 50)):
                    p = mark.positionToWorld(self.lua.table(-x, 10, -z))
                    target = self.table.station(count, seat, (x - 50) * 0.076, (z - 50) * 0.076)
                    self.assertAlmostEqual(p[1], target.x)
                    self.assertAlmostEqual(p[3], target.z)
                    self.assertTrue(0.5 < p[2] < 0.51)
                self.assertLess(mark.positionToWorld(self.lua.table(0, -254, 0))[2], 0.5)
                self.inlay.clear()

    def test_retired_choam_emblem_keeps_its_saved_path_and_draws_the_generic_mark(self):
        path = "/obj/emblem/choam.obj"
        self.inlay.set(2, self.lua.table_from({**CHOAM, "emblemObj": path}))
        mark, = self.objects()
        self.assertIn(path, mark.getGMNotes())
        self.assertEqual(mark.data.CustomMesh.MeshURL, static_url(CHOAM["emblemObj"]))

    def test_swap_and_missing_artwork(self):
        self.inlay.set(2, self.lua.table_from(ATREIDES))
        first, = self.objects()
        self.assertGreater(first.data.ColorDiffuse.g, first.data.ColorDiffuse.r)
        self.inlay.set(2, self.lua.table_from(CHOAM))
        second, = self.objects()
        self.assertTrue(first.isDestroyed())
        self.assertEqual(second.data.CustomMesh.MeshURL, static_url(CHOAM["emblemObj"]))
        self.assertGreater(second.data.ColorDiffuse.r, second.data.ColorDiffuse.g)
        for path in (None, "/obj/table/2.obj", "https://example.com/obj/emblem/atreides.obj"):
            self.inlay.set(2, self.lua.table(emblemObj=path))
            self.assertFalse(self.objects())

    def test_saved_game_reuses_matching_art_and_restores_missing_marks(self):
        kits = self.lua.table_from([
            {"seat": 5, "definition": {"data": {"themeColor": "#000000"}}, "variant": ATREIDES},
            {"seat": 2, "definition": {**CHOAM, "data": {"themeColor": CHOAM["color"]}}, "variant": ATREIDES},
        ], recursive=True)
        play = self.lua.table(inlays=self.inlay.prepare(kits))
        self.inlay.set(5, self.lua.table_from(ATREIDES))
        mark, = self.objects()
        mark.interactable = True
        self.inlay.set(4, self.lua.table_from(CHOAM))
        self.reload()
        self.inlay.start(play)
        self.inlay.start(play)
        self.assertEqual(len(self.objects()), 2)
        self.assertFalse(mark.isDestroyed())
        self.assertFalse(mark.interactable)
        self.assertGreater(mark.data.ColorDiffuse.r, 0.062)
        self.assertLess(mark.data.ColorDiffuse.g, 0.15)
        other, = [o for o in self.objects() if o.getGUID() != mark.getGUID()]
        self.assertEqual(other.data.CustomMesh.MeshURL, static_url(CHOAM["emblemObj"]))
        self.assertTrue(other.getGMNotes().startswith("dz:inlay:2:"))

    def test_resize_replaces_only_the_mark(self):
        private = self.game.spawnObjectData(self.lua.table(data=self.lua.table(
            Name="FogOfWarTrigger", GMNotes="dz:private"
        )))
        self.inlay.set(2, self.lua.table_from(CHOAM))
        mark, = [o for o in self.objects() if o.type == "Custom_Model"]
        self.seats(16)
        self.inlay.set(2, self.lua.table_from(CHOAM))
        self.assertTrue(mark.isDestroyed())
        self.assertEqual(len(self.objects()), 2)
        self.inlay.clear()
        self.assertEqual([o.getGUID() for o in self.objects()], [private.getGUID()])


if __name__ == "__main__":
    unittest.main()
