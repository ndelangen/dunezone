"""Exercise the opening storm using the compiled save and its physical marker."""

import math
import unittest
from importlib import import_module

from test import to_python


ring = import_module("test-ring")


class StormSpinTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        ring.CrestRing.setUpClass()

    def setUp(self):
        self.table = ring.CrestRing()
        self.table.table(start=False)
        self.game, self.lua, self.storm = self.table.game, self.table.lua, self.table.storm
        self.done = self.lua.eval("""
            function()
                local marker = getObjectFromGUID(play.stormGuid)
                calls = (calls or 0) + 1
                landing = {
                    angle = getObjectFromGUID(play.wedgeGuid).getRotation().y,
                    marker = marker.getPosition(), description = marker.data.Description
                }
            end
        """)

    def start(self):
        self.game.begin()
        self.marker = self.game.find("Storm")
        self.wedge = self.game.find("dz:storm")

    def test_every_total_commits_immediately_and_finishes_after_landing(self):
        self.start()
        game = self.game
        self.storm.hold(game.play, True)
        for distance in range(41):
            with self.subTest(distance=distance):
                game.play.storm = (5 * distance + 1) % 18
                self.storm.start(game.map, game.play)
                expected = to_python(game.play)
                expected["storm"] = (game.play.storm - distance) % 18
                self.assertTrue(self.storm.spin(game.play, distance, self.done))
                self.assertEqual(to_python(game.play), expected)
                game.flush(300)
                self.assertEqual(game.calls or 0, distance)
                game.flush()
                self.assertEqual(game.calls, distance + 1)
                self.assertEqual(game.landing.angle, expected["storm"] * 20)
                self.assertEqual(self.table.ring.sectorAt(game.landing.marker), expected["storm"])
                self.assertIn(f'Sector {expected["storm"] + 1}\n', game.landing.description)
                self.assertTrue(self.marker.getLock())
                self.assertFalse(self.marker.interactable)

    def test_marker_tracks_the_wedge_across_two_extra_laps_and_slows_to_rest(self):
        self.start()
        game = self.game
        for fps, distance in ((30, 0), (60, 19), (144, 40)):
            with self.subTest(fps=fps, distance=distance):
                game.Time = self.lua.table(delta_time=1 / fps)
                game.landing = None
                start = previous = self.wedge.getRotation().y
                origin = self.marker.getPosition()
                self.assertTrue(self.storm.spin(game.play, distance, self.done))
                self.assertTrue(self.marker.getLock())
                self.assertFalse(self.marker.interactable)
                travel = [0]
                while not game.landing and len(travel) <= 6 * fps:
                    game.flush(1)
                    angle = self.wedge.getRotation().y
                    advance = (previous - angle + 180) % 360 - 180
                    self.assertGreaterEqual(advance, -1e-8)
                    travel.append(travel[-1] + advance)
                    previous = angle
                    a = math.radians(angle - start)
                    p = self.marker.getPosition()
                    self.assertAlmostEqual(p.x, origin.x * math.cos(a) + origin.z * math.sin(a))
                    self.assertAlmostEqual(p.z, origin.z * math.cos(a) - origin.x * math.sin(a))
                    self.assertAlmostEqual((self.marker.getRotation().y - angle) % 360, 100)
                    crest = ring.spot(self.table.ring.sectorAt(p))
                    if math.dist((p.x, p.z), crest) < 1.30 + 0.35:
                        self.assertGreater(p.y - 0.09, 0.67 + 0.012 + 0.22)
                self.assertTrue(game.landing)
                self.assertAlmostEqual((len(travel) - 1) / fps, 5.6, delta=1.1 / fps)
                self.assertAlmostEqual(travel[-1], 720 + 20 * distance)
                self.assertGreater(travel[2 * fps] - travel[fps], travel[fps])
                self.assertLess(travel[-1] - travel[-fps], 32)
                self.assertLess(travel[-1] - travel[-fps // 2], 5)
                self.assertFalse(self.marker.getLock())
                self.assertTrue(self.marker.interactable)

    def test_manual_actions_cannot_interrupt_the_choices_or_the_spin(self):
        self.start()
        game, marker, storm = self.game, self.marker, self.storm
        storm.hold(game.play, True)
        for choosing in (True, False):
            if not choosing:
                self.assertTrue(storm.spin(game.play, 8, self.done))
                game.flush(40)
                self.assertFalse(storm.spin(game.play, 2, self.done))
            target = game.play.storm
            self.assertTrue(marker.getLock())
            self.assertFalse(marker.interactable)
            self.assertFalse(storm.advance(game.play, 1))
            self.assertFalse(storm.place(game.play, 9))
            self.assertTrue(storm.number(marker, "White", 3, game.play))
            storm.rotate(marker, 180, 0, game.play)
            if choosing:
                marker.setPosition(self.lua.table(2, 1, 0))
            storm.drop(marker, game.play)
            game.flush()
            self.assertEqual(game.play.storm, target)
            self.assertEqual(self.table.ring.sectorAt(marker.getPosition()), target)
        self.assertEqual(game.calls, 1)
        storm.hold(game.play, False)
        self.assertTrue(marker.interactable)
        self.assertFalse(marker.getLock())
        self.assertTrue(storm.advance(game.play, 2))
        self.assertFalse(storm.spin(game.play, 7, self.done))
        game.flush()
        self.assertEqual(game.play.storm, 13)

    def test_spin_waits_for_the_pieces_and_rejects_bad_totals(self):
        play = self.game.play
        self.assertFalse(self.storm.spin(play, 2, self.done))
        self.start()
        for distance in (-1, 41, 1.5, "20", None):
            self.assertFalse(self.storm.spin(play, distance, self.done))
        self.marker.held_by_color = "White"
        self.assertFalse(self.storm.spin(play, 2, self.done))
        self.marker.held_by_color = None
        self.wedge.loading_custom = True
        self.assertFalse(self.storm.spin(play, 2, self.done))
        self.game.flush()
        self.assertEqual(play.storm, 5)
        self.assertIsNone(self.game.calls)
        self.wedge.loading_custom = False
        self.assertTrue(self.storm.spin(play, 2, self.done))
        self.game.flush()
        self.assertEqual(self.game.calls, 1)

    def test_late_spawn_and_mid_spin_reload_restore_the_lock_and_target(self):
        game = self.game
        self.storm.start(game.map, game.play)
        game.play.opening = self.lua.table_from({"steps": [{"kind": "storm"}], "index": 1}, recursive=True)
        game.flush()
        marker = game.find("Storm")
        self.assertTrue(marker.getLock())
        self.assertFalse(marker.interactable)
        self.assertTrue(self.storm.spin(game.play, 12, self.done))
        game.play.opening.spinning = True
        game.flush(90)
        saved = game.encode(game.play)
        game.discardCallbacks()
        _, storm = self.lua.execute(self.table.script)
        game.begin(saved)
        self.assertEqual(game.play.storm, 11)
        self.assertEqual(game.find("dz:storm").getRotation().y, 220)
        self.assertFalse(storm.spin(game.play, 12, self.done))
        self.assertTrue(marker.getLock())
        self.assertFalse(marker.interactable)
        self.assertIsNone(game.calls)
        game.play.opening.index = 2
        storm.start(game.map, game.play)
        storm.hold(game.play, False)
        self.assertTrue(marker.getLock())
        game.play.opening.spinning = None
        storm.hold(game.play, False)
        self.assertTrue(marker.interactable)
        self.assertFalse(marker.getLock())


if __name__ == "__main__":
    unittest.main()
