"""Play timed movement and untimed battle turns on the compiled table's faction rim."""

import math
import unittest
from importlib import import_module


revival = import_module("test-revival")

FIXTURE = """
MoveClock.restore()
function startMovement()
    table.insert(play.phases, 3, {id="shipment-and-movement", label="Shipment and Movement",
        symbol="/vector/icon/shipment_disc.svg"})
    for seat in ipairs(play.order) do tile("dz:faction:" .. seat, 1, 0, 0) end
    Ring.start(play)
    step(2)
end
function elapse(seconds)
    Time = {delta_time=0.25}
    for frame=1,seconds*4 do onUpdate() end
end
"""


class MovementClockTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        revival.RevivalTest.setUpClass()

    def setUp(self):
        self.table = revival.RevivalTest()
        self.table.script += FIXTURE
        self.game = self.table.start(count=3)
        self.game.startMovement()
        self.coin = self.game.find("dz:phase:3")

    def flip(self, seat):
        self.game.rotate(self.game.find(f"dz:faction:{seat}"), 0, True, self.game.play.order[seat].name)

    def sweep(self, frames=120, tag="dz:movement:rim"):
        """Sample the visible rim at 60 Hz and unwrap its angle across zero."""
        g = self.game
        g.Time = self.table.lua.table(delta_time=1 / 60)
        rim = g.find(tag)
        angles = [rim.getRotation().y]
        for _ in range(frames):
            g.onUpdate()
            g.flush(1)
            angles.append(angles[-1] + math.remainder(rim.getRotation().y - angles[-1], 360))
        return angles

    def assert_sweep(self, degrees, tag="dz:movement:rim"):
        angles = self.sweep(tag=tag)
        self.assertAlmostEqual(angles[-1] - angles[0], degrees)
        steps = [b - a for a, b in zip(angles, angles[1:]) if abs(b - a) > 1e-8]
        self.assertGreater(len(steps), 8)
        self.assertTrue(all(step * degrees > 0 for step in steps))
        peak = max(map(abs, steps))
        self.assertLess(abs(steps[0]), peak / 2)
        self.assertLess(abs(steps[-1]), peak / 2)

    def test_only_the_endpoint_changes_at_five_updates_per_second(self):
        rim = self.game.find("dz:movement:rim")
        stroke = self.game.find("dz:movement:stroke")
        self.assertEqual(len(rim.getVectorLines()), 18)
        self.assertFalse(stroke.interactable)
        self.assertTrue(stroke.getLock())
        self.assertEqual(stroke.data.ColorDiffuse.a, 0)
        self.assertEqual(stroke.getRotation().y, rim.getRotation().y)
        writes = []
        for layer in (rim, stroke):
            def record(lines, name=layer.getGMNotes(), paint=layer.setVectorLines):
                writes.append((name, len(lines)))
                paint(lines)
            layer.setVectorLines = record

        def points():
            return [tuple(point.values()) for point in stroke.getVectorLines()[1].points.values()]

        full = points()
        self.sweep(121)
        shorter = points()
        self.assertEqual(writes, [("dz:movement:stroke", 1)] * 10)
        self.assertEqual(shorter[:-1], full[:len(shorter)-1])
        self.assertNotEqual(shorter[-1], full[len(shorter)-1])
        self.assertAlmostEqual(shorter[-1][0], -1.418 * math.sin(math.radians(4)), delta=.001)
        self.assertAlmostEqual(self.game.play.turns.elapsed["2"], 121/60)

    def test_paused_clock_travels_on_one_pivot_even_when_redirected(self):
        rim = self.game.find("dz:movement:rim")
        stroke = self.game.find("dz:movement:stroke")
        self.coin.menu["Pause timer"]("Orange")
        for _ in range(2):
            self.flip(2)
            self.sweep(12)
            self.assertEqual(len(stroke.getVectorLines()), 0)
            self.assertEqual(len(rim.getVectorLines()), 19)
            self.assertEqual(sum(line.thickness == .114 for line in rim.getVectorLines().values()), 1)
        self.sweep()
        self.assertEqual(len(rim.getVectorLines()), 18)
        self.assertEqual(len(stroke.getVectorLines()), 1)
        self.assertEqual(stroke.getRotation().y, rim.getRotation().y)

    def test_departing_strokes_overlap_without_losing_time_or_leaving_a_trail(self):
        rim = self.game.find("dz:movement:rim")
        stroke = self.game.find("dz:movement:stroke")
        origin = rim.getRotation().y
        self.flip(2)
        for _ in range(6):
            self.sweep(1)
            self.assertEqual(len(rim.getVectorLines()), 19)
            self.assertEqual(len(stroke.getVectorLines()), 1)
            self.assertEqual(rim.getRotation().y, origin)
            self.assertEqual(stroke.getRotation().y, origin)
        self.assertAlmostEqual(self.game.play.turns.elapsed["3"], .1)
        self.sweep(3)
        self.assertEqual(len(stroke.getVectorLines()), 0)
        self.assertNotEqual(rim.getRotation().y, origin)
        self.assertAlmostEqual(self.game.play.turns.elapsed["3"], .15)

    def test_arriving_stroke_precedes_the_end_of_the_travelling_one(self):
        rim = self.game.find("dz:movement:rim")
        stroke = self.game.find("dz:movement:stroke")
        origin = stroke.getRotation().y
        self.flip(2)
        self.sweep(12)
        self.assertEqual(stroke.getRotation().y, origin)
        self.assertEqual(len(stroke.getVectorLines()), 0)
        for _ in range(90):
            self.sweep(1)
            if len(stroke.getVectorLines()):
                break
        self.assertEqual(len(stroke.getVectorLines()), 1)
        self.assertEqual(stroke.getRotation().y, rim.getRotation().y)
        self.sweep(6)
        self.assertEqual(len(rim.getVectorLines()), 19)
        self.sweep(3)
        self.assertEqual(len(rim.getVectorLines()), 18)

    def test_repair_and_reload_leave_one_countdown_at_the_active_seat(self):
        g = self.game
        self.sweep(1)
        for key in ("stroke", "rim"):
            g.find("dz:movement:" + key).destruct()
            g.onUpdate()
            self.assertEqual(len(g.find("dz:movement:stroke").getVectorLines()), 1)
            self.assertEqual(len(g.find("dz:movement:rim").getVectorLines()), 18)
        self.flip(2)
        self.sweep(5)
        self.table.reload()
        for key in ("stroke", "rim"):
            layer, = [o for o in g.getObjects().values() if o.getGMNotes() == "dz:movement:" + key]
            self.assertAlmostEqual(layer.getRotation().y, g.find("dz:faction:3").getRotation().y)
        self.assertEqual(len(g.find("dz:movement:stroke").getVectorLines()), 1)

    def test_last_half_minute_pause_and_reset_change_only_the_countdown(self):
        g = self.game
        stroke = g.find("dz:movement:stroke")

        def color():
            ink = stroke.getVectorLines()[1].color
            return tuple(round(255*component) for component in (ink.r, ink.g, ink.b))

        g.elapse(149.75)
        self.assertEqual(color(), (255, 208, 115))
        g.elapse(.25)
        self.assertEqual(color(), (252, 146, 60))
        self.coin.menu["Pause timer"]("Orange")
        g.elapse(.25)
        self.assertEqual(color(), (175, 133, 83))
        self.coin.menu["Reset timer"]("Orange")
        g.elapse(.25)
        self.assertEqual(len(stroke.getVectorLines()[1].points), 97)
        self.assertEqual(color(), (175, 133, 83))
        self.coin.menu["Resume timer"]("Orange")
        g.elapse(.25)
        self.assertEqual(color(), (255, 208, 115))

    def test_skip_and_reopen_take_the_long_way_around_the_storm(self):
        # Red sits at 60°, White at 180° and the storm at 100°.
        self.flip(3)
        self.flip(2)
        self.assert_sweep(-240)
        self.flip(2)
        self.assert_sweep(240)

    def test_crest_under_the_storm_is_the_last_stop(self):
        self.game.play.storm = self.game.play.ring[1]
        self.sweep()
        self.flip(3)
        self.flip(2)
        self.assert_sweep(-240)
        self.flip(2)
        self.assert_sweep(240)

    def test_without_a_storm_the_marker_follows_seat_order(self):
        self.game.play.storm = None
        self.table.reload()
        self.assertEqual(self.game.find("dz:movement:active").data.Text.Text, "White to move")
        self.flip(1)
        self.assert_sweep(-120)

    def test_sweep_wraps_through_zero_even_while_the_timer_is_paused(self):
        self.coin.menu["Pause timer"]("Orange")
        self.flip(2)
        self.assert_sweep(-120)
        self.assertEqual(self.game.play.turns.elapsed["3"], 0)

    def test_undo_during_departure_keeps_one_dial_at_the_original_crest(self):
        rim = self.game.find("dz:movement:rim")
        stroke = self.game.find("dz:movement:stroke")
        origin = rim.getRotation().y
        self.flip(2)
        self.sweep(4)
        self.flip(2)
        self.assertTrue(all(yaw == origin for yaw in self.sweep(12)))
        self.assertEqual(len(rim.getVectorLines()), 18)
        self.assertEqual(len(stroke.getVectorLines()), 1)
        self.assertAlmostEqual(self.game.play.turns.elapsed["2"], .2)

    def start_sweep(self):
        self.flip(2)
        # Include the starting angle and six frames of motion after the overlap.
        return self.sweep(14)

    def test_undo_mid_sweep_returns_from_the_current_angle(self):
        start, *_, middle = self.start_sweep()
        self.assertLess(middle, start)
        self.assertGreater(middle, start - 120)
        self.flip(2)
        back = self.sweep()
        self.assertAlmostEqual(back[0], middle)
        self.assertAlmostEqual(back[-1], start)
        self.assertTrue(all(middle <= yaw <= start for yaw in back))

    def test_an_out_of_order_flip_keeps_the_current_sweep_at_speed(self):
        before = self.start_sweep()
        self.flip(1)
        after = self.sweep()
        self.assertAlmostEqual(after[0], before[-1])
        self.assertAlmostEqual(after[-1], -60)
        self.assertGreater(after[0] - after[1], (before[-2] - before[-1]) / 2)

    def test_moving_the_storm_mid_sweep_reroutes_to_the_same_faction(self):
        mid = self.start_sweep()[-1]
        # The new storm lies between the moving marker and Orange at 300°.
        self.assertGreater(mid, 0)
        self.game.play.storm = 13  # 0°
        rerouted = self.sweep()
        self.assertAlmostEqual(rerouted[0], mid)
        self.assertAlmostEqual(rerouted[-1], 300)
        self.assertTrue(all(0 < angle <= 300 for angle in rerouted))
        self.assertEqual(self.game.find("dz:movement:active").data.Text.Text, "Orange to move")

    def test_active_name_tracks_flips_undo_and_reload_without_moving_the_heading(self):
        g = self.game
        title = g.find("dz:phase:title")
        name = g.find("dz:movement:active")
        self.assertFalse(name.interactable)
        self.assertTrue(name.getLock())
        self.assertGreater(name.getPosition().z, title.getPosition().z)
        self.assertEqual(name.data.Text.Text, "Red to move")
        self.flip(1)  # Finishing out of order leaves Red active.
        self.assertEqual(name.data.Text.Text, "Red to move")
        self.flip(2)
        self.assertEqual(name.data.Text.Text, "Orange to move")
        self.assertEqual(title.getPosition().z, 20.36)
        self.assertIn("Shipment and Movement", title.data.Text.Text)
        self.table.reload()
        names = [o for o in g.getObjects().values() if o.getGMNotes() == "dz:movement:active"]
        self.assertEqual(len(names), 1)
        self.assertEqual(names[0].data.Text.Text, "Orange to move")
        self.flip(2)
        self.assertEqual(names[0].data.Text.Text, "Red to move")

    def test_long_homebrew_names_use_one_line(self):
        g = self.game
        g.play.order[3].name = "  [House]\n  Élysée <> " + "ü" * 50
        self.flip(2)
        text = g.find("dz:movement:active").data.Text.Text
        self.assertTrue(text.startswith("House Élysée "))
        self.assertTrue(text.endswith("… to move"))
        self.assertLessEqual(len(text), 34)

    def test_swapping_crests_restarts_the_first_unfinished_factions_clock(self):
        g = self.game
        red, orange = g.find("dz:faction:2"), g.find("dz:faction:3")
        first, second = g.play.ring[2], g.play.ring[3]
        g.elapse(10)
        g.dropOn(red, orange, "Orange")
        self.assertEqual((g.play.ring[2], g.play.ring[3]), (second, first))
        self.assertEqual(g.play.turns.sequence[1], 3)
        self.assertEqual(g.find("dz:movement:active").data.Text.Text, "Orange to move")
        self.assertEqual(g.find("dz:movement:rim").getRotation().y, orange.getRotation().y)
        g.elapse(12)
        g.rotate(orange, 0, True, "Red")
        g.elapse(3)
        self.assertEqual(g.play.turns.elapsed["2"], 13)
        self.assertEqual(g.play.turns.elapsed["3"], 12)
        g.dropOn(orange, red, "Orange")
        g.elapse(1)
        self.assertEqual(g.play.turns.elapsed["2"], 1)
        self.assertTrue(orange.is_face_down)
        self.assertEqual(red.getGMNotes(), "dz:faction:2")

    def test_only_a_successful_swap_restarts_the_clock(self):
        g = self.game
        red, orange = g.find("dz:faction:2"), g.find("dz:faction:3")
        g.elapse(18)
        g.dropOn(red, red, "Orange")
        orange.setLock(True)
        g.dropOn(red, orange, "Orange")
        orange.setLock(False)
        self.assertEqual(g.play.turns.elapsed["2"], 18)
        g.dropOn(red, orange, "Orange")
        g.elapse(23)
        g.dropOn(orange, red, "Red")
        self.assertEqual(g.play.turns.elapsed["2"], 0)
        self.assertEqual(g.play.turns.elapsed["3"], 23)

    def test_another_seat_can_finish_an_absent_players_move_with_an_amount_pending(self):
        g = self.game
        red = g.find("dz:faction:2")
        g.onObjectNumberTyped(red, "Red", 2)
        self.assertIn("Pay 2", red.xml)
        g.rotate(red, 0, True, "Orange")
        self.assertEqual(g.play.turns.done[1], 2)
        self.assertIn("Pay 2", red.xml)

    def test_last_flip_removes_clock_and_undo_restores_it(self):
        g = self.game
        for seat in (2, 3, 1):
            g.elapse(1)
            self.flip(seat)
        self.assertFalse(any(o.getGMNotes().startswith("dz:movement:") for o in g.getObjects().values()))
        self.flip(3)
        g.elapse(1)
        self.assertEqual(g.play.turns.elapsed["3"], 1)
        self.assertEqual(g.find("dz:movement:active").data.Text.Text, "Orange to move")
        self.assertTrue(g.find("dz:movement:rim").getLock())

    def test_flip_back_restarts_only_the_reopened_turn_after_reload(self):
        g = self.game
        tags = [o.getGMNotes() for o in g.getObjects().values()]
        self.assertFalse(any(tag.startswith("dz:order:") for tag in tags))
        self.assertEqual(tags.count("dz:movement:rim"), 1)
        # With the storm in sector zero, Red moves before Orange and White.
        g.elapse(12.5)
        self.assertEqual(g.play.turns.elapsed["2"], 12.5)
        self.flip(2)
        g.elapse(7)
        self.table.reload()
        self.flip(2)
        g.elapse(1)
        self.assertEqual(g.play.turns.elapsed["2"], 1)
        self.flip(2)
        g.elapse(2)
        self.assertEqual(g.play.turns.elapsed["3"], 9)

    def test_halfway_is_private_and_three_minutes_flips_the_active_crest_once(self):
        g = self.game
        red = g.find("dz:faction:2")
        private, public = [], []
        g.printToColor = lambda message, color, *_: private.append(color)
        g.printToAll = lambda message, *_: public.append(message)
        g.elapse(89.75)
        self.assertEqual(private, [])
        g.elapse(0.25)
        self.assertEqual(private, ["Red"])
        g.elapse(89.75)
        self.assertEqual(public, [])
        self.assertFalse(red.is_face_down)
        g.elapse(0.25)
        g.flush()
        self.assertTrue(red.is_face_down)
        self.assertEqual(list(g.play.turns.done.values()), [2])
        self.assertEqual(g.find("dz:movement:active").data.Text.Text, "Orange to move")
        self.assertEqual(len(public), 1)
        g.elapse(15)
        self.assertEqual(len(public), 1)
        self.assertEqual(g.play.turns.elapsed["3"], 15)

    def test_timed_out_faction_can_reclaim_the_turn_repeatedly(self):
        g = self.game
        red = g.find("dz:faction:2")
        for attempt in range(3):
            with self.subTest(attempt=attempt):
                g.elapse(180)
                g.flush()
                self.assertTrue(red.is_face_down)
                g.elapse(4)
                self.flip(2)
                self.assertFalse(red.is_face_down)
                self.assertEqual(g.find("dz:movement:active").data.Text.Text, "Red to move")
                self.assertEqual(g.play.turns.elapsed["2"], 0)
                self.assertEqual(g.play.turns.elapsed["3"], 4 * (attempt + 1))

    def test_double_flip_extends_the_current_turn(self):
        g = self.game
        g.elapse(179.75)
        self.flip(2)
        self.flip(2)
        g.elapse(1)
        self.assertEqual(len(g.play.turns.done), 0)
        self.assertEqual(g.play.turns.elapsed["2"], 1)

    def test_expiry_skips_finished_crests_after_a_pause(self):
        g = self.game
        self.flip(3)
        g.elapse(179.75)
        self.coin.menu["Pause timer"]("Orange")
        g.elapse(2)
        self.assertFalse(g.find("dz:faction:2").is_face_down)
        self.coin.menu["Resume timer"]("Orange")
        g.elapse(0.25)
        g.flush()
        self.assertEqual(g.find("dz:movement:active").data.Text.Text, "White to move")
        self.assertEqual(g.play.turns.elapsed["1"], 0)

    def test_timeout_leaves_a_held_crest_in_hand_until_dropped(self):
        g = self.game
        red = g.find("dz:faction:2")
        red.held_by_color = "Orange"
        red.setPosition(self.table.lua.table(0, 3, 0))
        g.elapse(180)
        self.assertEqual(g.find("dz:movement:active").data.Text.Text, "Orange to move")
        self.assertEqual(red.getPosition().y, 3)
        self.assertFalse(red.is_face_down)
        red.held_by_color = ""
        g.onObjectDrop("Orange", red)
        g.flush()
        self.assertTrue(red.is_face_down)
        self.assertEqual(list(g.play.turns.done.values()), [2])

    def test_seated_players_can_pause_resume_and_reset_for_someone_else(self):
        g = self.game
        g.elapse(5)
        self.coin.menu["Pause timer"]("Orange")
        g.elapse(1)
        self.assertEqual(g.play.turns.elapsed["2"], 5)
        self.coin.menu["Resume timer"]("Red")
        g.elapse(1)
        self.coin.menu["Pause timer"]("Red")
        g.elapse(4)
        self.assertEqual(g.play.turns.elapsed["2"], 6)
        self.coin.menu["Resume timer"]("White")
        g.elapse(2)
        self.assertEqual(g.play.turns.elapsed["2"], 8)
        self.coin.menu["Reset timer"]("Orange")
        g.elapse(1)
        self.assertEqual(g.play.turns.elapsed["2"], 1)

    def test_interruptions_and_phase_exit_stop_charging_time(self):
        g = self.game
        g.elapse(4)
        elapsed = g.play.turns.elapsed
        for field in ("queue", "battle", "auction"):
            with self.subTest(field=field):
                g.play[field] = self.table.lua.table(standalone=True)
                g.elapse(3)
                self.assertEqual(elapsed["2"], 4)
                g.play[field] = None
        g.elapse(1)
        self.assertEqual(elapsed["2"], 5)
        g.step(3)
        g.elapse(5)
        self.assertEqual(elapsed["2"], 5)
        self.assertFalse(any(o.getGMNotes().startswith("dz:movement:") for o in g.getObjects().values()))
        self.assertNotIn("Pause timer", self.coin.menu)

    def test_battle_points_to_the_active_faction_without_a_timer(self):
        g = self.game
        g.step(3)
        self.assertTrue(g.play.turns.battle)
        self.assertFalse(g.play.turns.movement)
        menu = g.find("dz:phase:4").menu
        self.assertFalse({"Pause timer", "Resume timer", "Reset timer"}.intersection(menu.keys()))
        rim = g.find("dz:battleTurn:rim")
        self.assertFalse(rim.interactable)
        self.assertEqual(rim.data.ColorDiffuse.a, 0)
        self.assertEqual(rim.getRotation().y, g.find("dz:faction:2").getRotation().y)
        # Only the two chevrons remain. A timer would add circular arcs and minute ticks.
        tips = set()
        for line in rim.getVectorLines().values():
            self.assertEqual(len(line.points), 3)
            a, tip, b = line.points[1], line.points[2], line.points[3]
            self.assertLess(abs(tip[1]), min(abs(a[1]), abs(b[1])))
            tips.add(math.copysign(1, tip[1]))
        self.assertEqual(tips, {-1, 1})
        g.elapse(360)
        self.assertIsNone(g.play.turns.elapsed)
        self.assertFalse(g.find("dz:faction:2").is_face_down)
        self.assertEqual(g.find("dz:battleTurn:active").data.Text.Text, "Red to battle")

    def test_battle_follows_manual_flips_and_reopens_in_storm_order_after_reload(self):
        g = self.game
        g.step(3)
        self.flip(3)
        g.rotate(g.find("dz:faction:2"), 0, True, "Orange")
        self.assertEqual(g.find("dz:battleTurn:active").data.Text.Text, "White to battle")
        self.assert_sweep(-240, "dz:battleTurn:rim")
        self.table.reload()
        tags = [o.getGMNotes() for o in g.getObjects().values()]
        self.assertEqual(tags.count("dz:battleTurn:rim"), 1)
        self.assertEqual(tags.count("dz:battleTurn:active"), 1)
        self.assertEqual(g.find("dz:battleTurn:active").data.Text.Text, "White to battle")
        self.flip(2)
        self.assert_sweep(240, "dz:battleTurn:rim")
        self.assertEqual(g.find("dz:battleTurn:active").data.Text.Text, "Red to battle")
        self.flip(2)
        self.flip(3)
        g.elapse(2)
        self.assertEqual(g.find("dz:battleTurn:active").data.Text.Text, "Orange to battle")

    def test_battle_order_updates_after_a_swap_and_a_storm_move(self):
        g = self.game
        g.step(3)
        red, orange = g.find("dz:faction:2"), g.find("dz:faction:3")
        g.dropOn(red, orange, "White")
        self.assertEqual(g.find("dz:battleTurn:active").data.Text.Text, "Orange to battle")
        g.play.storm = 13
        g.elapse(2)
        self.assertEqual(g.find("dz:battleTurn:active").data.Text.Text, "Red to battle")
        self.assertEqual(g.find("dz:battleTurn:rim").getRotation().y, red.getRotation().y)
        self.assertIsNone(g.play.turns.elapsed)

    def test_manual_phase_exit_with_unfinished_turns_restores_original_bidding_faces(self):
        g = self.game
        crests = [g.find(f"dz:faction:{i}") for i in (1, 2, 3)]
        g.step(0)
        crests[0].setRotation(self.table.lua.table(0, crests[0].getRotation().y, 180))
        g.step(2)
        self.flip(2)
        g.step(3)
        self.assertFalse(any(o.is_face_down for o in crests))
        self.assertEqual(g.find("dz:battleTurn:active").data.Text.Text, "Red to battle")
        self.flip(3)
        self.table.reload()
        g.step(0)
        self.assertEqual([o.is_face_down for o in crests], [True, False, False])
        self.assertFalse(any(o.getGMNotes().startswith("dz:battleTurn:") for o in g.getObjects().values()))


if __name__ == "__main__":
    unittest.main()
