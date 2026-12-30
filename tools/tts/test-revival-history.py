"""Revisit Revival across turn boundaries and reload the saved claims."""

import unittest
from importlib import import_module


revival = import_module("test-revival")


class RevivalHistoryTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        revival.RevivalTest.setUpClass()

    def setUp(self):
        self.table = revival.RevivalTest()
        self.game = self.table.start()

    def test_returning_to_either_turn_preserves_paid_claims_and_passes(self):
        table, game = self.table, self.game
        game.find("dz:order:1").menu["Pass"]("White")
        table.take("Red")
        game.step(4)
        table.take("White")
        game.find("dz:order:2").menu["Mark as revived"]("Red")

        game.step(1)
        table.assert_status("Passed", 1)
        table.assert_status("Taken", 2)
        table.take("Red")
        self.assertEqual(table.quantity(2), 4)
        game.find("dz:revival:coin").menu["Undo pass (White)"]("White")
        game.step(2)
        table.reload()
        game.step(4)
        table.take("White")
        self.assertEqual(table.quantity(), 4)
        self.assertTrue(game.play.revival.claims["2"].manual)
        game.step(1)
        table.assert_status("Pending", 1)
        table.assert_status("Taken", 2)

    def test_returning_to_an_interrupted_revival_requires_the_reserve_check(self):
        table, game = self.table, self.game
        game.step(4)
        game.find("dz:revival:coin").click("White")
        table.assert_status("Moving")
        table.reload()
        game.step(1)
        table.assert_status("Pending")
        game.step(4)
        table.assert_status("Check")
        table.take()
        self.assertEqual(table.quantity(), 2)

    def test_older_save_keeps_its_last_revival_and_checks_unknown_turns_by_hand(self):
        table, game = self.table, self.game
        game.step(4)
        table.take()
        game.play.revivalHistory = None
        table.reload()
        game.step(1)
        table.assert_status("Check")
        table.take()
        self.assertEqual(table.quantity(), 4)
        game.find("dz:order:1").menu["Mark as revived"]("White")
        game.step(4)
        self.assertEqual(game.play.revival.claims["1"].count, 2)
        table.assert_status("Pending", 2)
        game.step(7)
        table.take()
        self.assertEqual(table.quantity(), 6)


if __name__ == "__main__":
    unittest.main()
