"""Exercise the moving battle marker and reloads in the compiled TTS save."""

import json
import math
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
local spawn = spawnObjectData
function spawnObjectData(params)
    local piece = spawn(params)
    local function component()
        local c = {enabled=true}
        c.set = function(k, v) c[k] = v end
        return c
    end
    if (params.data.GMNotes or ""):match("^dz:beacon:") then
        piece.mesh, piece.collider = component(), component()
        piece.getComponent = function(kind) if kind == "MeshRenderer" then return piece.mesh end end
        piece.getComponentsInChildren = function() return {piece.collider} end
    end
    return piece
end
"""


class BeaconTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = save["LuaScript"] + "\nreturn Phase, Beacon, state"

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
        self.phase, self.beacon, self.state = self.lua.execute(self.script)
        self.phase.start(self.play)

    def parts(self):
        return [p for p in self.game.getObjects().values() if p.getGMNotes().startswith("dz:beacon")]

    def assert_inert(self, piece):
        self.assertTrue(piece.getLock())
        self.assertIs(piece.interactable, False)
        self.assertIs(piece.data.DragSelectable, False)
        self.assertIs(piece.data.Hands, False)
        self.assertGreater(piece.getPosition().y, 0)
        self.assertFalse(piece.collider.enabled)
        if piece.type == "BlockSquare":
            self.assertEqual(piece.data.ColorDiffuse.a, 0)
            self.assertFalse(piece.mesh.enabled)

    def show(self):
        self.beacon.show(self.play, self.game.hover)
        self.game.flush(45)
        return self.assert_over_coin()

    def assert_over_coin(self):
        home = self.coin.getPosition()
        parts = self.parts()
        disc = self.game.find("dz:beacon")
        expected = ["dz:beacon"] if disc.getLock() else ["dz:beacon", "dz:beacon:scan", "dz:beacon:projection"]
        self.assertCountEqual([p.getGMNotes() for p in parts], expected)
        for piece in parts:
            p = piece.getPosition()
            self.assertAlmostEqual(p.x, home.x)
            self.assertAlmostEqual(p.z, home.z)
        self.assertGreater(disc.getPosition().y, home.y)
        return disc

    def target_inner_radius(self):
        target = self.game.find("dz:beacon:target")
        return min(math.hypot(p[1], p[3]) for line in target.lines.values() for p in line.points.values())

    def carry(self, disc):
        self.game.Player.White.pointer = self.lua.table(x=2.125, y=2.2, z=3.25)
        disc.setPosition(self.lua.table(2, 1.8, 3))
        self.assertTrue(self.beacon.pick(disc, "White"))
        self.game.flush(5)

    def assert_projected(self, x, z, names):
        for name in names:
            piece = self.game.find("dz:beacon:" + name)
            self.assert_inert(piece)
            p = piece.getPosition()
            self.assertAlmostEqual(p.x, x)
            self.assertAlmostEqual(p.z, z)
            self.assertAlmostEqual(p.y + piece.lines[1].points[1][2], 0.693)

    def test_tracker_rise_and_animated_projection(self):
        self.beacon.show(self.play, self.game.hover)
        disc = self.assert_over_coin()
        start, home = disc.getPosition(), self.coin.getPosition()
        self.assertFalse(self.coin.getLock())
        self.assertTrue(self.game.find("dz:phase:1").getLock())
        self.assertTrue(disc.getLock())
        self.assertFalse(disc.interactable)
        self.game.flush(15)
        self.assert_over_coin()
        self.assertGreater(disc.getPosition().y, start.y)
        self.game.flush(30)
        self.assert_over_coin()
        self.assertTrue(disc.interactable)
        self.assertFalse(disc.getLock())
        self.assertIs(disc.use_gravity, False)
        self.assertGreater(disc.getPosition().y, home.y + 1.4)
        self.assertIsNone(self.game.sample)
        scan = self.game.find("dz:beacon:scan")
        beam = self.game.find("dz:beacon:projection")
        self.assert_inert(beam)
        self.assertEqual(len(beam.lines), 4)
        self.assertIn("/obj/battle/projection.obj", beam.data.CustomMesh.MeshURL)
        self.assertFalse(beam.data.CustomMesh.CastShadows)
        self.assertTrue(0 < beam.data.ColorDiffuse.a < .5)
        self.assertEqual(len(scan.lines), 1)
        self.assert_inert(scan)
        angle, height = disc.getRotation().y, scan.getPosition().y
        self.game.flush(12)
        self.assertNotEqual(disc.getRotation().y, angle)
        self.assertLess(scan.getPosition().y, height)
        for _ in range(90):
            self.game.flush(1)
            y = scan.getPosition().y + scan.lines[1].points[1][2]
            self.assertGreater(y, home.y + .1)
            self.assertLess(y, disc.getPosition().y - .07)
            self.assertAlmostEqual(beam.getRotation().y, disc.getRotation().y)
            self.assertAlmostEqual(beam.getPosition().y + beam.getScale().y, disc.getPosition().y - .08)
            along = (y - beam.getPosition().y) / beam.getScale().y
            self.assertAlmostEqual(scan.getScale().x, .81 - .36 * along)

    def test_translucent_lens_has_one_face_and_an_open_sight(self):
        disc = self.show()
        tint = disc.data.ColorDiffuse
        self.assertTrue(0 < tint.a < .5)
        self.assertTrue(tint.r < tint.g < tint.b)
        for line in disc.lines.values():
            self.assertGreater(line.color.b, line.color.r)
            for p in line.points.values():
                self.assertGreater(p[2], .115)
                self.assertGreater(math.hypot(p[1], p[3]) - line.thickness / 2, .03)

    def test_late_projection_collider_is_disabled_or_cancelled_on_pickup(self):
        self.lua.execute("""
            Wait.condition = function(callback, ready, timeout)
                assert(not timeout)
                finishLoad, loaded = callback, ready
            end
        """)
        for pickup in (False, True):
            with self.subTest(pickup=pickup):
                disc = self.show()
                beam = self.game.find("dz:beacon:projection")
                beam.getComponentsInChildren = self.lua.eval("function() return {} end")
                self.assertFalse(self.game.loaded())
                if pickup:
                    self.carry(disc)
                    self.assertTrue(beam.isDestroyed())
                    beam.getComponentsInChildren = self.lua.eval("function() error('destroyed') end")
                else:
                    beam.collider.enabled = True
                    beam.getComponentsInChildren = lambda kind: self.lua.table(beam.collider)
                self.assertTrue(self.game.loaded())
                self.game.finishLoad()
                self.assertFalse(beam.collider.enabled)

    def test_idle_motion_starts_at_the_end_of_the_rise_even_late_in_a_session(self):
        self.game.flush(480)
        self.beacon.show(self.play, self.game.hover)
        self.game.flush(34)
        disc = self.assert_over_coin()
        self.assertAlmostEqual(disc.getRotation().y, 0)
        self.assertAlmostEqual(disc.getPosition().y, self.coin.getPosition().y + .099 + 1.52)

    def test_beacon_tracks_the_visible_battle_coin_across_pages_and_turns(self):
        # A homebrew track can have a second Battle at a different slot on page one.
        self.play.phases[2] = self.play.phases[self.play.phaseStep + 1]
        second_page = self.play.phaseStep
        for index, slot in ((1, 2), (second_page, second_page - 11 + 1), (len(self.play.phases) + 1, 2)):
            with self.subTest(step=index):
                self.play.phaseStep = index
                self.phase.start(self.play)
                self.coin = self.game.find(f"dz:phase:{slot}")
                self.assertFalse(self.coin.getLock())
                self.show()

    def test_turn_keys_reach_the_battle_coin_only_while_the_beacon_is_idle(self):
        disc = self.show()
        self.state.play = self.play
        requests = []
        self.phase.request = lambda play, coin, color, delta: requests.append((coin.getGUID(), color, delta))
        for spin in (-15, 15):
            self.assertFalse(self.game.tryObjectRotate(disc, spin, 0, "White", 0, 0))
        self.assertEqual(requests, [(self.coin.getGUID(), "White", direction) for direction in (-1, 1)])
        self.carry(disc)
        for spin in (-15, 15):
            self.assertFalse(self.game.tryObjectRotate(disc, spin, 0, "White", 0, 0))
        self.assertEqual(len(requests), 2)

    def test_beacon_turns_the_replacement_coin(self):
        self.state.play = self.play
        disc = self.show()
        tag = self.coin.getGMNotes()
        self.coin.destruct()
        self.game.flush(3)
        self.coin = self.game.find(tag)
        self.assertEqual(self.assert_over_coin().getGUID(), disc.getGUID())
        requests = []
        self.phase.request = lambda play, coin, color, delta: requests.append(coin.getGUID())
        self.assertFalse(self.game.tryObjectRotate(disc, 15, 0, "White", 0, 0))
        self.assertEqual(requests, [self.coin.getGUID()])

    def test_drag_projects_one_target_at_pointer_every_frame(self):
        disc = self.show()
        self.assertGreater(len(disc.lines), 0)
        disc.setPosition(self.lua.table(8, 4, -2))
        player = self.game.Player.White
        player.pointer = self.lua.table(x=-5, y=2, z=4)
        self.assertTrue(self.beacon.pick(disc, "White"))
        self.assertLess(self.target_inner_radius(), 0.1)
        self.assertEqual(len(disc.lines), 0)
        self.assertIn("White", disc.hidden.values())
        self.assertIn("Red", disc.hidden.values())
        self.assertFalse(disc.getLock())
        self.assertCountEqual([p.getGMNotes() for p in self.parts()], ["dz:beacon", "dz:beacon:target", "dz:beacon:dashes"])
        dashes = self.game.find("dz:beacon:dashes")
        self.assertEqual(len(dashes.lines), 12)
        angle = dashes.getRotation().y
        layers = ("target", "dashes")
        self.assert_projected(-5, 4, layers)
        for i in range(1, 8):
            player.pointer = self.lua.table(x=-5+i, y=2, z=4-i)
            self.game.flush(1)
            self.assert_projected(-5+i, 4-i, layers)
        self.assertNotEqual(dashes.getRotation().y, angle)
        self.assertEqual(disc.getPosition().x, 8)

    def test_drag_falls_back_to_disc_when_pointer_is_unavailable(self):
        disc = self.show()
        disc.setPosition(self.lua.table(-3, 2, 7))
        self.assertTrue(self.beacon.pick(disc, "White"))
        self.assert_projected(-3, 7, ("target", "dashes"))
        self.assertEqual(to_python(self.beacon.drop(disc, "White")), dict(x=-3, y=0.693, z=7))

    def test_a_handoff_uses_the_pointer_of_the_player_who_drops_the_marker(self):
        disc = self.show()
        self.carry(disc)
        self.game.Player.Red.getPointerPosition = lambda: self.lua.table(x=3, y=1, z=-2)
        point = self.beacon.drop(disc, "Red")
        self.assertEqual(to_python(point), dict(x=3, y=0.693, z=-2))

    def test_drop_uses_pointer_and_dissolves_without_touching_troops(self):
        disc = self.show()
        self.assertFalse(self.beacon.pick(self.coin, "White"))
        self.assertIsNone(self.beacon.drop(self.coin, "White"))
        self.carry(disc)
        self.assertEqual(self.game.sample.x, 2.125)
        self.assertEqual(self.game.sample.z, 3.25)
        self.assertEqual(self.game.find("dz:beacon:target").getPosition().x, 2.125)
        self.game.Player.White.pointer = self.lua.table(x=1.1, y=2, z=-0.3)
        point = self.beacon.drop(disc, "White")
        self.assertEqual(to_python(point), dict(x=1.1, y=0.693, z=-0.3))
        self.beacon.mark(point)
        self.assertTrue(disc.isDestroyed())
        self.assert_projected(1.1, -0.3, ("target", "iris"))
        self.game.flush(9)
        self.assert_projected(1.1, -0.3, ("target", "iris"))
        self.game.flush(14)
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
        self.carry(first)
        self.reload()
        second = self.show()
        self.assertTrue(first.isDestroyed())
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
        self.carry(next_disc)
        self.beacon.hide()
        self.game.flush()
        self.assertEqual(self.parts(), [])

    def test_failed_drop_and_phase_exit_cancel_old_animations(self):
        first = self.show()
        self.carry(first)
        self.beacon.drop(first, "White")
        self.beacon.show(self.play, self.game.hover)
        self.game.flush(8)
        self.assertTrue(first.isDestroyed())
        self.assert_over_coin()
        self.play.phaseStep += 1
        self.phase.refresh(self.play)
        self.beacon.show(self.play, self.game.hover)
        self.game.flush()
        self.assertEqual(self.parts(), [])
        self.assertTrue(self.coin.getLock())


if __name__ == "__main__":
    unittest.main()
