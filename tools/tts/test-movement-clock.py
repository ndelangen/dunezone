"""Play timed movement and untimed battle turns on the compiled table's faction rim."""

import math
import unittest
from importlib import import_module
from xml.etree import ElementTree


revival = import_module("test-revival")
battle_stage = import_module("test-battle-stage")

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

    def test_undo_mid_sweep_returns_from_the_current_angle(self):
        self.flip(2)
        start, *_, middle = self.sweep(6)
        self.assertLess(middle, start)
        self.assertGreater(middle, start - 120)
        self.flip(2)
        back = self.sweep()
        self.assertAlmostEqual(back[0], middle)
        self.assertAlmostEqual(back[-1], start)
        self.assertTrue(all(middle <= yaw <= start for yaw in back))

    def test_an_out_of_order_flip_keeps_the_current_sweep_at_speed(self):
        self.flip(2)
        before = self.sweep(6)
        self.flip(1)
        after = self.sweep()
        self.assertAlmostEqual(after[0], before[-1])
        self.assertAlmostEqual(after[-1], -60)
        self.assertGreater(after[0] - after[1], (before[-2] - before[-1]) / 2)

    def test_moving_the_storm_mid_sweep_reroutes_to_the_same_faction(self):
        self.flip(2)
        mid = self.sweep(6)[-1]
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


class PhaseCompletionTest(unittest.TestCase):
    """Run the full phase change, including the two players' wheels and combat controls."""

    @classmethod
    def setUpClass(cls):
        battle_stage.BattleStageTest.setUpClass()

    def setUp(self):
        self.stage = battle_stage.BattleStageTest()
        self.stage.setUp()
        self.game = self.stage.game
        self.crests = [self.game.find(f"dz:faction:{seat}") for seat in (1, 2)]

    def tick(self, frames=20, delta=1 / 60):
        self.game.Time = self.stage.table.lua.table(delta_time=delta)
        for _ in range(frames):
            self.game.onUpdate()
            self.game.flush(1)
        self.game.Time = None

    def start_movement(self):
        play = self.stage.state()
        play["phaseStep"] -= 1
        del play["turns"]
        red = self.crests[1]
        red.setRotation(self.stage.table.lua.table(0, red.getRotation().y, 180))
        self.stage.table.load(play)
        self.assertTrue(self.stage.state()["turns"]["faces"]["2"])

    def pass_both(self):
        self.game.flip(self.crests[0])
        self.game.rotate(self.crests[1], 0, True, "Red")

    def assert_advanced_to(self, step):
        self.tick()
        self.assertEqual(self.stage.state()["phaseStep"], step)
        self.game.flush()
        self.tick(60)
        play = self.stage.state()
        self.assertEqual(play["phaseStep"], step)
        self.assertFalse(self.game.find(f"dz:phase:{step + 1}").getLock())
        self.assertFalse(any(crest.is_face_down for crest in self.crests))
        self.assertFalse(self.stage.pieces("dz:movement:rim"))
        if step == self.stage.step:
            self.assertTrue(play["turns"]["battle"])
            self.assertFalse(play["turns"]["done"])
            self.assertEqual(len(self.stage.pieces("dz:beacon")), 1)
        else:
            self.assertNotIn("battle", play)
            self.assertFalse(self.stage.pieces("dz:beacon"))
            self.assertFalse(self.stage.pieces("dz:battleTurn:rim"))
            self.assertFalse(self.stage.pieces("dz:battleTurn:active"))

    def test_passing_all_crests_advances_each_phase_once_and_clears_old_bidding_marks(self):
        self.start_movement()
        self.pass_both()
        self.assert_advanced_to(self.stage.step)
        self.pass_both()
        self.assert_advanced_to(self.stage.step + 1)

    def test_last_movement_timeout_also_starts_battle(self):
        self.start_movement()
        self.game.flip(self.crests[0])
        self.tick(180 * 4 - 1, 0.25)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step - 1)
        self.assertFalse(self.crests[1].is_face_down)
        self.tick(1, 0.25)
        self.assert_advanced_to(self.stage.step)

    def test_quick_undo_cancels_the_pending_phase_change(self):
        self.pass_both()
        self.tick(8)
        self.game.flip(self.crests[0])
        self.tick(60)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step)
        self.assertEqual(self.stage.state()["turns"]["done"], [2])
        self.game.flip(self.crests[0])
        self.assert_advanced_to(self.stage.step + 1)

    def test_reset_waits_until_a_player_releases_a_held_crest(self):
        self.pass_both()
        red = self.crests[1]
        red.held_by_color = "Red"
        red.setPosition(self.stage.table.lua.table(0, 3, 0))
        self.tick(60)
        self.assertEqual(red.getPosition().y, 3)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step)
        red.held_by_color = ""
        self.game.onObjectDrop("Red", red)
        self.game.flush()
        self.assert_advanced_to(self.stage.step + 1)

    def test_load_with_all_battle_turns_finished_advances_once(self):
        saved = self.stage.state()
        saved["turns"]["done"] = [1, 2]
        saved["turns"]["faces"]["2"] = True
        self.stage.table.load(saved)
        self.assert_advanced_to(self.stage.step + 1)

    def test_completed_turns_wait_for_the_map_to_finish_restoring(self):
        self.pass_both()
        saved = self.game.onSave()
        table = self.stage.table
        layout = table.lua.execute(table.save["LuaScript"] + "\nreturn Layout")
        pending = []
        layout.restoreBase = lambda play, ready: pending.append(ready)
        self.game.onLoad(saved)
        self.tick(60)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step)
        self.assertTrue(all(crest.is_face_down for crest in self.crests))
        ready, = pending
        ready()
        self.game.flush()
        self.assert_advanced_to(self.stage.step + 1)

    def test_reset_waits_for_a_missing_crest_and_turns_its_replacement_face_up(self):
        self.pass_both()
        red = self.crests[1]
        red.held_by_color = "Red"
        self.tick(30)
        data = red.getData()
        red.destruct()
        self.tick(30)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step)
        replacement = self.game.spawnObjectData(self.stage.table.lua.table(data=data))
        self.assertTrue(replacement.is_face_down)
        self.crests[1] = replacement
        replacement.loading_custom = True
        self.tick(30)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step)
        replacement.loading_custom = False
        self.assert_advanced_to(self.stage.step + 1)

    def test_last_flip_waits_for_a_carried_beacon_and_the_battle_it_opens(self):
        self.game.flip(self.crests[0])
        beacon = self.game.find("dz:beacon")
        beacon.held_by_color = "White"
        self.game.onObjectPickUp("White", beacon)
        beacon.setPosition(self.stage.table.lua.table(0, 1, 0))
        self.game.rotate(self.crests[1], 0, True, "Red")
        self.tick(60)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step)
        self.assertFalse(beacon.isDestroyed())
        beacon.held_by_color = ""
        self.game.onObjectDrop("White", beacon)
        self.game.flush()
        self.tick(60)
        self.assertEqual(self.stage.state()["battle"]["name"], "Hill")
        self.stage.flip("control")
        self.assert_advanced_to(self.stage.step + 1)

    def test_completed_turns_wait_for_the_standalone_bidder_to_close(self):
        self.game.find("dz:items:1").menu["Open bidder"]("White")
        self.game.flush()
        self.pass_both()
        self.tick(60)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step)
        self.assertEqual(self.stage.state()["turns"]["done"], [1, 2])
        face = self.game.find("dz:auction:face")
        controls = ElementTree.fromstring(f"<root>{face.xml}</root>")
        close, = [node for node in controls.iter()
                  if node.text == "Close" and node.get("onClick") == "Global/bidChoice"]
        self.game.bidChoice(self.game.Player.White, "-1", close.get("id"))
        self.game.flush()
        self.assert_advanced_to(self.stage.step + 1)

    def test_finished_turns_wait_for_cancellation(self):
        self.stage.mark()
        self.pass_both()
        self.tick(60)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step)
        self.assertEqual(self.stage.state()["battle"]["stage"], "preparing")
        self.stage.flip("control")
        self.assert_advanced_to(self.stage.step + 1)
        self.assertFalse(self.stage.state().get("battleResults"))

    def test_finished_turns_wait_for_both_votes_before_advancing(self):
        self.stage.reveal()
        self.pass_both()
        self.stage.flip("left", "Red")
        self.tick(60)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step)
        self.assertEqual(self.stage.state()["battle"]["stage"], "revealed")
        self.stage.flip("left")
        self.assert_advanced_to(self.stage.step + 1)
        self.assertEqual([r["outcome"] for r in self.stage.state()["battleResults"]], ["left"])


if __name__ == "__main__":
    unittest.main()
