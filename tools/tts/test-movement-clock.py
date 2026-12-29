"""Play Shipment and Movement with the compiled table's ring crests and phase coin."""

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

    def test_expiry_skips_finished_crests_and_the_last_timeout_waits_for_phase_advance(self):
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
        g.elapse(180)
        g.flush()
        self.assertEqual(g.play.phaseStep, 2)
        self.assertTrue(all(g.find(f"dz:faction:{i}").is_face_down for i in (1, 2, 3)))
        self.assertFalse(any(o.getGMNotes().startswith("dz:movement:") for o in g.getObjects().values()))
        self.table.reload()
        self.flip(1)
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

    def test_seated_players_can_pause_and_resume_for_someone_else(self):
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
        self.coin.menu["Reset timer"]("Red")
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


if __name__ == "__main__":
    unittest.main()
