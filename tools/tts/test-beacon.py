"""Exercise the moving battle marker and reloads in the compiled TTS save."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, responses, to_python


CLOCK = """
Time = setmetatable({}, {__index = function() return now/60 end})
Player.White.getPointerPosition = function() return Player.White.pointer end
function hover(p)
    sample = p
    return 0.693
end
"""


class BeaconTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = save["LuaScript"] + "\nreturn Phase, Beacon"

    def setUp(self):
        self.lua = LuaRuntime()
        self.game = game = self.lua.globals()
        game.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        self.lua.execute(TABLE + CLOCK)
        board = game.spawnObjectData(self.lua.table_from({"data": {"GMNotes": "dz:map"}}, recursive=True))
        phases = responses()["catalogue"]["phases"]
        # Exercise the second group of phase medallions.
        index = 11 + next(i for i, phase in enumerate(phases) if phase["id"] == "battle")
        phases = [dict(phases[0]) for _ in range(11)] + phases
        self.play = self.lua.table_from(dict(map=board.getGUID(), phases=phases, phaseStep=index), recursive=True)
        self.reload()
        self.coin = game.find(f"dz:phase:{index % 11 + 1}")

    def reload(self):
        self.game.discardCallbacks()
        self.phase, self.beacon = self.lua.execute(self.script)
        self.phase.start(self.play)

    def parts(self):
        return [p for p in self.game.getObjects().values() if p.getGMNotes().startswith("dz:beacon")]

    def assert_inert(self, piece):
        self.assertTrue(piece.getLock())
        self.assertIs(piece.interactable, False)
        self.assertIs(piece.data.DragSelectable, False)
        self.assertIs(piece.data.Hands, False)
        self.assertLess(piece.getPosition().y, -0.5)

    def show(self):
        self.beacon.show(self.play, self.game.hover)
        self.game.flush(45)
        return self.game.find("dz:beacon")

    def carry(self, disc):
        self.game.Player.White.pointer = self.lua.table(x=2.125, y=2.2, z=3.25)
        disc.setPosition(self.lua.table(2, 1.8, 3))
        self.assertTrue(self.beacon.pick(disc, "White"))
        self.game.flush(5)

    def test_tracker_rise_and_animated_projection(self):
        self.beacon.show(self.play, self.game.hover)
        disc = self.game.find("dz:beacon")
        start, home = disc.getPosition(), self.coin.getPosition()
        self.assertFalse(self.coin.getLock())
        self.assertTrue(self.game.find("dz:phase:1").getLock())
        self.assertTrue(disc.getLock())
        self.assertFalse(disc.interactable)
        self.assertGreater(start.x, 10)
        self.assertGreater(start.z, 16)
        for i in range(1, 10):
            coin = self.game.find(f"dz:phase:{i}").getPosition()
            self.assertGreater((coin.x - start.x)**2 + (coin.z - start.z)**2, 1.5**2)
        self.game.flush(15)
        self.assertGreater(disc.getPosition().y, start.y)
        self.game.flush(30)
        self.assertTrue(disc.interactable)
        self.assertFalse(disc.getLock())
        self.assertIs(disc.use_gravity, False)
        self.assertGreater(disc.getPosition().y, home.y + 1.4)
        self.assertIsNone(self.game.sample)
        dashes = self.game.find("dz:beacon:dashes")
        scan = self.game.find("dz:beacon:scan")
        self.assertEqual(len(dashes.lines), 12)
        self.assert_inert(dashes)
        self.assert_inert(scan)
        angle, height = dashes.getRotation().y, scan.getPosition().y
        self.game.flush(12)
        self.assertNotEqual(dashes.getRotation().y, angle)
        self.assertLess(scan.getPosition().y, height)

    def test_drop_uses_pointer_and_dissolves_without_touching_troops(self):
        disc = self.show()
        self.assertFalse(self.beacon.pick(self.coin, "White"))
        self.assertIsNone(self.beacon.drop(self.coin, "White"))
        self.carry(disc)
        self.assertEqual(self.game.sample.x, 2.125)
        self.assertEqual(self.game.sample.z, 3.25)
        self.assertEqual(self.game.find("dz:beacon:target").getPosition().x, 2.125)
        self.assertIsNone(self.beacon.drop(disc, "Red"))
        self.game.Player.White.pointer = self.lua.table(x=1.1, y=2, z=-0.3)
        point = self.beacon.drop(disc, "White")
        self.assertEqual(to_python(point), dict(x=1.1, y=0.693, z=-0.3))
        self.beacon.mark(point)
        self.assertTrue(disc.isDestroyed())
        self.assert_inert(self.game.find("dz:beacon:iris"))
        self.game.flush(23)
        [target] = self.parts()
        self.assert_inert(target)
        self.assertEqual(target.getGMNotes(), "dz:beacon:target")
        self.assertEqual(target.getPosition().x, 1.1)
        self.assertEqual(target.getPosition().z, -0.3)
        self.assertAlmostEqual(target.getPosition().y + target.lines[1].points[1][2], 0.693)
        width = target.lines[1].thickness
        self.game.flush(10)
        self.assertLess(target.lines[1].thickness, width)
        self.assertLess(target.lines[1].color.a, 1)
        self.game.flush()
        self.assertEqual(self.parts(), [])
        self.assertFalse(self.coin.isDestroyed())

    def test_reload_returns_a_carried_beacon_and_removes_a_landed_one(self):
        first = self.show()
        origin = first.getPosition()
        self.carry(first)
        self.reload()
        second = self.show()
        self.assertTrue(first.isDestroyed())
        self.assertEqual(len(self.parts()), 4)
        self.assertAlmostEqual(second.getPosition().x, origin.x)
        self.carry(second)
        point = self.beacon.drop(second, "White")
        self.beacon.mark(point)
        self.game.flush(8)
        self.reload()
        self.beacon.mark(point)
        self.game.flush()
        self.assertEqual(self.parts(), [])

    def test_new_battle_supersedes_a_fading_target(self):
        disc = self.show()
        self.carry(disc)
        self.beacon.mark(self.beacon.drop(disc, "White"))
        self.game.flush(28)
        next_disc = self.show()
        self.assertEqual(len(self.parts()), 4)
        self.carry(next_disc)
        self.beacon.hide()
        self.game.flush()
        self.assertEqual(self.parts(), [])

    def test_failed_drop_and_phase_exit_cancel_old_animations(self):
        first = self.show()
        origin = first.getPosition()
        self.carry(first)
        self.beacon.drop(first, "White")
        self.beacon.show(self.play, self.game.hover)
        self.game.flush(8)
        self.assertTrue(first.isDestroyed())
        self.play.phaseStep += 1
        self.beacon.show(self.play, self.game.hover)
        self.game.flush()
        self.assertEqual(self.parts(), [])


if __name__ == "__main__":
    unittest.main()
