"""Drive the auction clock through the compiled table's frame callback."""

import json
import unittest
from importlib import import_module

award = import_module("test-award")


class BidClockTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        award.AwardTest.setUpClass()

    def setUp(self):
        self.table = award.AwardTest()
        self.table.new_table()
        self.game = self.table.game
        self.table.execute("Time = {delta_time = 1/60}")

    def elapse(self, seconds):
        self.table.execute(f"for frame = 1, {seconds * 60} do onUpdate() end")

    def test_editing_a_raise_keeps_the_deadline_and_expiry_hands_off(self):
        bid = self.game.play.bidder
        self.assertEqual(bid.seconds, 30)
        self.elapse(17)
        self.assertTrue(self.game.setBid("White", 4))
        self.assertTrue(self.game.bidClick("+", "White"))
        self.assertEqual(bid.amount, 5)
        self.assertTrue(self.game.bidClick("-", "White"))
        self.assertAlmostEqual(bid.seconds, 13)
        self.elapse(14)
        self.assertEqual((bid.turn, bid.high, bid.amount), (2, 1, 4))
        self.assertFalse(bid.passed["1"])
        self.assertAlmostEqual(bid.seconds, 29)
        self.elapse(30)
        self.assertIsNone(bid.turn)
        self.assertEqual(bid.high, 1)
        self.assertEqual(len(self.game.calls), 0)

    def test_expiry_passes_and_a_raise_reopens_bidding(self):
        bid = self.game.play.bidder
        self.elapse(31)
        self.assertEqual(bid.turn, 2)
        self.assertTrue(bid.passed["1"])
        self.assertTrue(self.game.setBid("Red", 3))
        self.game.finishBid("Red")
        self.assertEqual(bid.turn, 1)
        self.assertFalse(bid.passed["1"])
        self.assertEqual(bid.seconds, 30)
        events = json.loads(self.game.onSave())["auction"]["history"][0]["events"]
        self.assertEqual(events[0], {"seat": 1, "kind": "pass", "timeout": True})

    def test_sitting_out_skips_a_previous_passer(self):
        self.game.spiceCases(9)
        self.table.reload()
        self.game.finishBid("White")
        bid = self.game.play.bidder
        self.assertTrue(bid.passed["1"])
        self.table.execute('Decks.rotate(find("dz:faction:2"), 180, 0, play, 0, 0, "Red")')
        self.assertIsNone(bid.turn)
        self.assertFalse(bid.high)

    def test_untimed_auction_waits_for_a_manual_pass(self):
        play = self.game.play
        self.assertTrue(self.game.bidOption("Unlimited", "White"))
        self.assertNotIn("No timer", self.game.find("dz:auction:face").xml)
        self.elapse(35)
        self.assertEqual(play.bidder.turn, 1)
        self.game.finishBid("White")
        self.assertEqual(play.bidder.turn, 2)

    def test_queue_pauses_the_clock(self):
        play = self.game.play
        play.queue = True
        self.elapse(35)
        self.assertEqual(play.bidder.turn, 1)
        self.assertEqual(play.bidder.seconds, 30)

    def test_inspection_does_not_pause_another_bidder_or_block_their_raise(self):
        self.table.execute('lot.held_by_color = "Red" lot.resting = false lot.setPosition({30,2,20})')
        self.elapse(20)
        self.assertTrue(self.game.setBid("White", 5))
        self.elapse(10)
        bid = self.game.play.bidder
        self.assertEqual((bid.turn, bid.high, bid.offers["1"]), (2, 1, 5))
        self.elapse(30)
        self.assertIsNone(bid.turn)
        self.game.finishBid("White")
        self.assertFalse(len(self.game.calls))

    def test_missing_lot_cannot_trigger_a_pass(self):
        play = self.game.play
        self.game.lot.destruct()
        self.elapse(35)
        if play.bidder:
            self.assertNotEqual(play.bidder.turn, 2)
            self.assertFalse(play.bidder.passed and play.bidder.passed["1"])
        self.assertEqual(len(self.game.calls), 0)

    def test_manual_clock_runs_from_crest_selection_and_all_pass_returns_to_picker(self):
        game = self.game
        self.elapse(7)
        self.assertTrue(game.bidOption("Manual"))
        self.elapse(35)
        self.assertIsNone(game.play.bidder)
        self.assertTrue(game.clickOpener("Blue"))
        self.assertEqual((game.play.bidder.turn, game.play.bidder.seconds), (2, 30))
        self.elapse(30)
        self.assertEqual(game.play.bidder.turn, 1)
        self.assertTrue(game.play.bidder.passed["2"])
        self.elapse(30)
        self.assertIsNone(game.play.bidder)
        self.assertTrue(game.bidOption("Unlimited"))
        self.assertTrue(game.clickOpener("Amber"))
        self.elapse(35)
        self.assertEqual((game.play.bidder.turn, game.play.bidder.seconds), (1, 30))
        self.assertEqual(len(game.calls), 0)

    def test_paid_lot_waits_for_the_winner(self):
        self.table.sale()
        self.assertTrue(self.game.payBid("Pay Blue", "White"))
        self.elapse(65)
        self.table.balances(6, pending={award.AMBER_BID: 3})
        self.assertEqual(len(self.game.calls), 0)
        self.assertIsNone(self.game.play.bidder.turn)
        self.assertEqual(self.game.play.bidder.high, 1)


if __name__ == "__main__":
    unittest.main()
