"""Advance the compiled phase tracker while other factions can still revive."""

import unittest
from importlib import import_module


revival = import_module("test-revival")


class AdvanceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        revival.RevivalTest.setUpClass()

    def setUp(self):
        self.table = revival.RevivalTest()
        self.game = game = self.table.start(count=3)
        self.messages = []
        game.printToColor = lambda text, color, *_: self.messages.append((color, text))
        self.phase = game.find("dz:phase:2")
        self.next = game.find("dz:phase:3")

    def navigate(self, color="Red", action="Next phase"):
        self.phase.menu[action](color)
        self.game.flush(30)

    def test_missing_phase_controls_recover_without_reopening_a_pass(self):
        game = self.game
        game.find("dz:order:3").menu["Pass"]("Orange")
        self.phase.destruct()
        game.find("dz:phase:title").destruct()
        game.flush(3)
        self.phase = game.find("dz:phase:2")
        self.assertFalse(self.phase.getLock())
        self.assertIn("2 not ready", game.find("dz:phase:title").data.Text.Text)
        self.assertEqual(game.pendingSeats(), "1,2")
        self.navigate()
        self.navigate()
        self.assertEqual(game.play.phaseStep, 2)
        self.assertFalse(self.next.getLock())

    def test_pending_names_and_private_reminders_then_nonhost_override(self):
        game = self.game
        game.find("dz:order:3").menu["Pass"]("Orange")
        self.navigate("Orange")
        self.assertEqual(game.play.phaseStep, 1)
        reminders = [color for color, text in self.messages if "Your revival" in text]
        self.assertCountEqual(reminders, ["White", "Red"])
        recipient, message = self.messages[-1]
        self.assertEqual(recipient, "Orange")
        self.assertIn("White, Red", message)
        self.assertNotIn("Orange", message)
        self.assertIn("Repeat", message)
        self.navigate("Orange")
        self.assertEqual(game.play.phaseStep, 2)

    def test_a_new_player_cannot_confirm_someone_elses_warning(self):
        game = self.game
        self.navigate("White")
        self.navigate()
        self.assertEqual(game.play.phaseStep, 1)
        game.Player.Red.steam_id = "new-player"
        self.navigate()
        self.assertEqual(game.play.phaseStep, 1)
        self.navigate()
        self.assertEqual(game.play.phaseStep, 2)

    def test_reversing_direction_requires_a_new_confirmation(self):
        game = self.game
        self.navigate()
        game.rotate(self.phase, -30, False, "Red", 30)
        self.assertEqual(game.play.phaseStep, 1)
        self.navigate(action="Previous phase")
        self.assertEqual(game.play.phaseStep, 0)

    def test_clockwise_turn_and_next_menu_confirm_the_same_direction(self):
        game = self.game
        # TTS calls tryObjectRotate first. E requests +30 degrees and
        # the script owns the transition, so the disc itself stays put.
        self.assertFalse(game.tryObjectRotate(self.phase, 30, 0, "Red", 0, 0))
        game.flush(30)
        self.assertEqual(game.play.phaseStep, 1)
        self.assertTrue(any("Repeat" in message for _, message in self.messages))
        self.navigate()
        self.assertEqual(game.play.phaseStep, 2)
        self.assertTrue(self.phase.getLock())
        self.assertFalse(self.next.getLock())
        game.rotate(self.next, -30, False, "Red", 30)
        self.assertEqual(game.play.phaseStep, 1)
        self.assertFalse(self.phase.getLock())
        self.assertTrue(self.next.getLock())

    def test_flip_drop_and_idle_controls_cannot_move_a_ready_track(self):
        game = self.game
        for i, color in enumerate(("White", "Red", "Orange"), 1):
            game.find(f"dz:order:{i}").menu["Pass"](color)
        self.assertEqual(game.pendingSeats(), "")
        self.assertFalse(self.phase.getLock())
        self.assertTrue(self.next.getLock())
        self.assertTrue(game.find("dz:phase:1").getLock())
        self.assertFalse(game.tryObjectRotate(self.phase, 0, 180, "Red", 0, 0))
        self.assertFalse(game.tryObjectRotate(self.next, 30, 0, "Red", 0, 0))
        game.flip(self.phase)
        game.flip(self.next)
        game.turn(self.next, 30, "Red")
        game.turn(self.next, -30, "Red")
        game.onObjectRotate(self.phase, 30, 0, "Red", 0, 0)
        game.flush(30)
        for name in ("Next phase", "Previous phase"):
            callback = self.next.menu[name]
            if callback:
                callback("Red")
                game.flush(30)
        game.dropOn(self.phase, self.next, "Red")
        game.dropOn(self.next, self.phase, "Red")
        self.assertEqual(game.play.phaseStep, 1)
        self.assertFalse(any("Repeat" in message for _, message in self.messages))

    def test_double_click_cannot_confirm_its_own_warning(self):
        game = self.game
        self.phase.menu["Next phase"]("Red")
        self.phase.menu["Next phase"]("Red")
        self.assertEqual(game.play.phaseStep, 1)
        game.flush(30)
        self.navigate()
        self.assertEqual(game.play.phaseStep, 2)

    def test_override_expires(self):
        self.navigate()
        self.game.flush(241)
        self.navigate()
        self.assertEqual(self.game.play.phaseStep, 1)

    def test_new_attempt_rechecks_the_current_claims(self):
        game = self.game
        self.navigate()
        for seat, color in enumerate(("White", "Red", "Orange"), 1):
            game.find(f"dz:order:{seat}").menu["Pass"](color)
        self.messages.clear()
        self.navigate("Orange")
        self.assertEqual(game.play.phaseStep, 2)
        self.assertFalse(any("revival" in text.lower() for _, text in self.messages))

    def test_a_guest_can_confirm_a_readiness_skip_after_a_seat_change(self):
        game = self.game
        game.play.phases[1].allPlayersMustBeReady = True
        game.step(0)
        vote = game.find("dz:phase:1")
        for color in ("White", "Red"):
            vote.menu["Next phase"](color)
            game.flush(30)
            self.assertEqual(game.play.phaseStep, 0)
        game.Player.Red.steam_id = "another-player"
        vote.menu["Next phase"]("Red")
        game.flush(30)
        self.assertEqual(game.play.phaseStep, 0)
        vote.menu["Next phase"]("Red")
        game.flush(30)
        self.assertEqual(game.play.phaseStep, 1)


if __name__ == "__main__":
    unittest.main()
