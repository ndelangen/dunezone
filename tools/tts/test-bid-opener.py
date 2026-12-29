"""Choose an opening faction through the compiled auction's live crest row."""

import unittest
from importlib import import_module
from xml.etree import ElementTree


award = import_module("test-award")


class BidOpenerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        award.AwardTest.setUpClass()

    def setUp(self):
        self.table = award.AwardTest()
        self.table.new_table()
        self.game = self.table.game
        self.table.execute("waiting = pair()")

    def crest(self, name):
        face = self.game.find("dz:auction:face")
        root = ElementTree.fromstring(f"<root>{face.xml}</root>")
        button = root.find(f'.//*[@tooltip="Start bid at {name}"]')
        self.assertIsNotNone(button, face.xml)
        self.assertEqual(button.get("onClick"), "Global/bidChoice")
        return button.get("id")

    def click(self, button, color="White"):
        self.game.bidChoice(self.game.Player[color], "-1", button)
        self.game.flush()

    def assert_opener(self, seat):
        play = self.game.play
        self.assertEqual((play.bidder.opener, play.bidder.turn), (seat, seat))
        self.assertIsNone(play.auction.nextOpener)
        history = play.auction.history
        self.assertEqual(history[len(history)].opener, seat)

    def test_winner_can_choose_once_and_natural_order_resumes_on_the_following_lot(self):
        self.game.win("Red", 4)
        self.click(self.crest("Amber"), "Red")
        self.assertIn(">Start bid at Amber</Text>", self.game.find("dz:auction:face").xml)
        play = self.game.play
        self.assertEqual(play.auction.nextOpener.seat, 1)
        self.assertEqual((play.bidder.high, play.bidder.amount, play.bidder.turn), (2, 4, None))
        self.assertFalse(len(self.game.calls))
        self.game.finishBid("Red")
        self.assertEqual(play.bidder.lot, self.game.second.getGUID())
        self.assert_opener(1)
        self.game.win("White")
        self.game.finishBid("White")
        self.assertEqual(play.bidder.lot, self.game.last.getGUID())
        self.assert_opener(2)
        self.game.win("Red")
        self.assertNotIn("Start bid at", self.game.find("dz:auction:face").xml)

    def test_winner_spending_their_last_slot_is_not_offered_as_next_opener(self):
        self.table.execute('receive(card(30), "White") flush()')
        self.game.win("White")
        xml = self.game.find("dz:auction:face").xml
        self.assertNotIn("Start bid at Amber", xml)
        self.assertIn(">Start bid at Blue</Text>", xml)

    def test_choosing_preserves_payment_picker_and_the_choice_survives_reload(self):
        self.table.sale("White")
        self.assertTrue(self.game.bidClick("Pay", "White"))
        self.click(self.crest("Amber"))
        payment = self.game.payButton("Pay Blue")
        self.assertIsNotNone(payment)
        self.click(payment)
        self.table.balances(6, pending={award.AMBER_BID: 3})
        self.table.reload()
        play = self.game.play
        self.assertEqual(play.auction.nextOpener.seat, 1)
        self.assertEqual((play.auction.payment.winner, play.auction.payment.amount), (1, 3))
        self.assertEqual((play.bidder.high, play.bidder.amount), (1, 3))
        self.game.finishBid("White")
        self.table.balances(6, pending={award.AMBER_BID: 3})
        self.assertEqual(len(self.game.calls), 1)
        self.assert_opener(1)

    def test_reload_during_take_keeps_the_choice_without_replaying_the_deal(self):
        self.game.win("Red")
        self.click(self.crest("Amber"), "Red")
        self.game.finishBid("Red", 16)
        self.assertIsNotNone(self.game.play.auction.award)
        self.assertEqual(self.game.play.auction.nextOpener.seat, 1)
        self.table.reload()
        self.assertEqual(len(self.game.calls), 1)
        self.assertEqual(self.game.play.bidder.lot, self.game.second.getGUID())
        self.assert_opener(1)

    def test_only_the_host_can_change_an_untouched_opening_turn(self):
        blue = self.crest("Blue")
        self.click(blue, "Red")
        self.assert_opener(1)
        self.game.Decks.tick(self.game.play, 12)
        self.click(blue)
        self.assert_opener(2)
        self.assertEqual(self.game.play.bidder.seconds, 30)
        self.assertEqual(len(self.game.play.auction.history), 1)
        stale = self.crest("Amber")
        self.game.finishBid("Red")
        self.click(stale)
        self.assertEqual(self.game.play.bidder.opener, 2)
        self.assertTrue(self.game.play.bidder.passed["2"])

    def test_host_opening_the_bid_cannot_redirect_a_card_under_inspection(self):
        blue = self.crest("Blue")
        self.table.execute('lot.held_by_color = "Red" lot.resting = false lot.setPosition({30,2,20})')
        self.click(blue)
        self.assert_opener(1)

    def test_loser_and_late_clicks_during_and_after_take_cannot_choose(self):
        self.game.win("White")
        amber = self.crest("Amber")
        self.click(amber, "Red")
        self.assertIsNone(self.game.play.auction.nextOpener)
        self.game.finishBid("White", 1)
        self.assertIsNotNone(self.game.play.auction.award)
        self.click(amber)
        self.assert_opener(2)
        self.click(amber)
        self.assert_opener(2)

    def test_no_change_during_a_live_raise_or_while_paused(self):
        stale = self.crest("Blue")
        self.assertTrue(self.game.bidOption("Pause bidding"))
        self.click(stale)
        self.assert_opener(1)
        self.assertTrue(self.game.bidOption("Resume bidding"))
        stale = self.crest("Blue")
        self.assertTrue(self.game.setBid("White", 5))
        self.click(stale)
        self.assert_opener(1)
        self.assertEqual(self.game.play.bidder.amount, 5)

    def test_chosen_winner_taking_their_last_slot_is_skipped(self):
        self.game.win("White")
        self.click(self.crest("Amber"))
        self.table.execute('receive(card(30), "White") flush()')
        self.game.finishBid("White")
        self.assertEqual(len(self.game.hands.White), 2)
        self.assert_opener(2)

    def test_choice_is_rechecked_if_the_faction_flips_down_before_take(self):
        self.game.spiceCases(9)
        self.game.win("Red")
        self.click(self.crest("Amber"))
        self.game.flip(self.game.find("dz:faction:1"))
        self.assertTrue(self.game.find("dz:faction:1").is_face_down)
        self.game.finishBid("Red")
        self.assert_opener(2)

    def test_restart_and_phase_exit_clear_the_queued_opener(self):
        self.game.win("White")
        self.click(self.crest("Amber"))
        self.assertTrue(self.game.bidOption("Restart this lot"))
        self.assert_opener(1)
        self.game.win("White")
        self.click(self.crest("Amber"))
        self.assertEqual(self.game.play.auction.nextOpener.seat, 1)
        self.table.execute('play.phases[1].id = "battle" Decks.phase(play)')
        self.assertIsNone(self.game.play.auction.nextOpener)


if __name__ == "__main__":
    unittest.main()
