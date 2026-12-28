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

    def flip(self, color="Red"):
        self.game.rotate(self.phase, 0, True, color, 20)

    def test_pending_names_and_private_reminders_then_nonhost_override(self):
        game = self.game
        game.turn(game.find("dz:order:3"), 15, "Orange")
        self.flip("Orange")
        self.assertEqual(game.play.phaseStep, 1)
        reminders = [color for color, text in self.messages if "Your revival" in text]
        self.assertCountEqual(reminders, ["White", "Red"])
        recipient, message = self.messages[-1]
        self.assertEqual(recipient, "Orange")
        self.assertIn("White, Red", message)
        self.assertNotIn("Orange", message)
        self.assertIn("Repeat", message)
        self.flip("Orange")
        self.assertEqual(game.play.phaseStep, 2)

    def test_a_new_player_cannot_confirm_someone_elses_warning(self):
        game = self.game
        self.flip("White")
        self.flip()
        self.assertEqual(game.play.phaseStep, 1)
        game.Player.Red.steam_id = "new-player"
        self.flip()
        self.assertEqual(game.play.phaseStep, 1)
        self.flip()
        self.assertEqual(game.play.phaseStep, 2)

    def test_a_drag_requires_the_same_drag_even_if_the_flip_targets_the_same_phase(self):
        game = self.game
        game.rotate(self.next, 0, True, "Red", 20)
        game.dropOn(self.phase, self.next, "Red", 20)
        self.assertEqual(game.play.phaseStep, 1)
        game.dropOn(self.phase, self.next, "Red", 20)
        self.assertEqual(game.play.phaseStep, 2)

    def test_override_expires(self):
        self.flip()
        self.game.flush(241)
        self.flip()
        self.assertEqual(self.game.play.phaseStep, 1)

    def test_new_attempt_rechecks_the_current_claims(self):
        game = self.game
        self.flip()
        for seat, color in enumerate(("White", "Red", "Orange"), 1):
            game.rotate(game.find(f"dz:order:{seat}"), 15, False, color, 20)
        self.messages.clear()
        self.flip("Orange")
        self.assertEqual(game.play.phaseStep, 2)
        self.assertFalse(any("revival" in text.lower() for _, text in self.messages))

    def test_ordinary_readiness_still_needs_the_host_to_override(self):
        game = self.game
        game.play.phases[1].allPlayersMustBeReady = True
        game.step(0)
        vote = game.find("dz:phase:1")
        for color in ("Red", "Red", "White"):
            game.rotate(vote, 0, True, color, 20)
            self.assertEqual(game.play.phaseStep, 0)
        game.rotate(vote, 0, True, "White", 20)
        self.assertEqual(game.play.phaseStep, 1)


if __name__ == "__main__":
    unittest.main()
