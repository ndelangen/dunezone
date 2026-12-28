"""Check the battle beacon's drop target and outside stroke in the compiled save."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


TRACK = """
local all = getObjects
scans = 0
function getObjects()
    scans = scans + 1
    return all()
end
"""


class BattleTerritoryTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.script = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))["LuaScript"]

    def setUp(self):
        self.lua = LuaRuntime()
        self.game = self.lua.globals()
        self.game.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.lua.execute(TABLE + TRACK)
        self.terrain = self.lua.execute(self.script + "\nreturn Terrain")
        # The labels deliberately lie outside the faces. Both rings wind the same way.
        hole = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]
        pole = [p.copy() for p in reversed(hole)]
        shell = [[-4, -4], [4, -4], [4, 0], [2, 0], [2, 4], [-4, 4], [-4, -4]]
        self.play = self.lua.table_from(dict(
            labels=[dict(name="Custom basin", x=1, y=1), dict(name="Polar Sink", polar=True, x=1, y=1)],
            details=[dict(boundaries=rings, width=0.07, decals=[]) for rings in ([shell, hole], [pole])],
        ), recursive=True)
        self.basin, self.pole = [self.spawn(i) for i in (1, 2)]

    def spawn(self, i):
        data = dict(Name="Custom_Model", GMNotes=f"dz:terrain:{i}", Transform=dict(posX=3, posZ=-2, posY=0.6))
        obj = self.game.spawnObjectData(self.lua.table_from(dict(data=data), recursive=True))
        self.terrain.paint(obj, self.play)
        return obj

    def hit(self, x, z):
        return to_python(self.terrain.battleAt(self.play, self.lua.table(x=x, y=10, z=z)))

    def test_hover_uses_full_boundaries_with_holes_and_concavities(self):
        for _ in range(60):
            self.assertEqual(self.hit(3, -2), dict(index=2, name="Polar Sink"))
            self.assertEqual(self.hit(6, -3), dict(index=1, name="Custom basin"))
            self.assertEqual(self.hit(4, -2)["index"], 1)
            self.assertIsNone(self.hit(6, -1))
            self.assertIsNone(self.hit(0, 9))
        self.assertLessEqual(self.game.scans, 1)

    def test_rim_surrounds_holes_and_preserves_normal_borders(self):
        normal = to_python(self.basin.lines)
        self.terrain.battleHighlight(self.play, 1)
        lines = to_python(self.basin.lines)
        self.assertEqual(lines[:2], normal)
        outer, inner = lines[2:]
        self.assertLess(outer["points"][0][0], -4)
        self.assertGreater(inner["points"][0][0], -1)
        for line in (outer, inner):
            self.assertEqual(line["points"][0], line["points"][-1])
            self.assertAlmostEqual(line["color"]["r"], 201 / 255)
        self.terrain.battleHighlight(self.play, 2)
        self.assertEqual(to_python(self.basin.lines), normal)
        self.assertEqual(len(self.pole.lines), 2)
        self.terrain.battleHighlight(self.play, None)
        self.assertEqual(len(self.pole.lines), 1)

    def test_guide_expiry_and_repeated_frames_do_not_erase_the_target(self):
        self.terrain.guide(self.basin, self.play, self.lua.table(0, 1, 1), 2)
        self.terrain.guide(self.pole, self.play, self.lua.table(0, 1, 1), 2)
        self.terrain.battleHighlight(self.play, 1)
        marked = to_python(self.basin.lines)
        self.terrain.guide(self.basin, self.play, self.lua.table(0, 1, 1), 1)
        self.basin.setVectorLines = lambda lines: self.fail("Repeated hover redrew the same territory")
        for _ in range(60):
            self.terrain.battleHighlight(self.play, 1)
        self.game.flush()
        self.assertEqual(to_python(self.basin.lines), marked)
        self.assertEqual(len(self.pole.lines), 1)
        self.assertEqual(self.game.scans, 1)

    def test_map_edge_closes_the_outline(self):
        coast = [[10, 1.8], [11.93, 1.8], [11.93, 2.2], [10, 2.2], [10, 1.8]]
        self.play.details[1].boundaries = self.lua.table_from([coast], recursive=True)
        self.terrain.battleHighlight(self.play, 1)
        trace = to_python(self.basin.lines[2].points)
        self.assertEqual(len(trace), 4)
        self.assertAlmostEqual(trace[0][0], 11.93)
        self.assertAlmostEqual(trace[-1][0], 11.93)
        self.assertGreater(trace[0][2], 2.2)
        self.assertLess(trace[-1][2], 1.8)

    def test_saved_target_rebuilds_and_clears(self):
        self.terrain.battleHighlight(self.play, 2)
        marked = to_python(self.pole.lines)
        self.pole.setVectorLines(self.lua.table())
        self.terrain = self.lua.execute(self.script + "\nreturn Terrain")
        self.play = self.lua.table_from(json.loads(json.dumps(to_python(self.play))), recursive=True)
        self.terrain.paint(self.pole, self.play)
        self.terrain.clearGuides(self.play)
        self.assertEqual(to_python(self.pole.lines), marked)
        self.terrain.battleHighlight(self.play, None)
        self.assertEqual(len(self.pole.lines), 1)


if __name__ == "__main__":
    unittest.main()
