"""Exercise the host's actual hammer menu through the compiled auction."""

from importlib import import_module
import unittest

award = import_module("test-award")
order = import_module("test-auction-order")


class ModeratorTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        award.AwardTest.setUpClass()

    def setUp(self):
        self.table = award.AwardTest()
        self.table.new_table()
        self.game = self.table.game
        self.execute = self.table.execute

    def menu(self):
        return self.game.find("dz:bidder:coin").menu

    def control(self, label, player="White"):
        self.menu()[label](player)
        self.game.flush()

    def test_only_host_can_pause_resume_and_correct(self):
        for label in ["Pause bidding", "Skip bidder", "Restart this lot", "End bidding without a sale"]:
            self.control(label, "Red")
        bid = self.game.play.bidder
        self.assertEqual(bid.turn, 1)
        self.assertFalse(bid.paused)
        self.assertFalse(bid.unsold)
        self.assertEqual(len(self.game.play.auction.history), 1)
        self.control("Pause bidding")
        self.control("Resume bidding", "Red")
        self.assertTrue(bid.paused)

    def test_pause_blocks_hammer_and_clock_across_reload(self):
        self.execute('Decks.tick(play, 9) Decks.number(find("dz:bidder:coin"), "White", 3, play)')
        self.control("Pause bidding")
        self.table.reload()
        self.execute("""
            Decks.tick(play, 50)
            Decks.number(find("dz:bidder:coin"), "White", 9, play)
            hammer("White")
        """)
        bid = self.game.play.bidder
        self.assertEqual((bid.amount, bid.turn, bid.seconds), (3, 1, 21))
        self.assertIn("Paused", self.game.find("dz:auction:face").xml)
        self.control("Resume bidding")
        self.game.Decks.tick(self.game.play, 21)
        self.assertEqual((bid.amount, bid.turn, bid.seconds), (3, 2, 30))

    def test_flip_while_paused_defers_the_draft_until_resume(self):
        self.game.spiceCases(9)
        self.table.reload()
        self.execute('Decks.tick(play, 9) Decks.number(find("dz:bidder:coin"), "White", 3, play)')
        self.control("Pause bidding")
        self.game.flip(self.game.find("dz:faction:1"))
        self.table.reload()
        bid = self.game.play.bidder
        self.assertEqual((bid.turn, bid.seconds, bid.paused), (1, 21, True))
        self.assertIsNotNone(bid.start)
        events = self.game.play.auction.history[1].events
        self.assertEqual(len(events), 0)
        self.control("Resume bidding")
        self.assertEqual((bid.turn, bid.seconds, bid.high), (2, 30, 1))
        self.assertEqual(len(events), 1)
        self.assertEqual(events[1].amount, 3)

    def test_last_challenger_fills_while_paused(self):
        self.execute('Decks.number(find("dz:bidder:coin"), "White", 5, play)')
        self.control("Pause bidding")
        self.execute('for i=1,3 do receive(card(30), "Red") end flush()')
        bid = self.game.play.bidder
        self.assertEqual((bid.turn, bid.paused), (1, True))
        self.assertFalse(bid.start.solo)
        history = self.game.play.auction.history[1]
        self.assertFalse(history.winner)
        self.assertEqual(len(history.events), 0)
        self.control("Resume bidding")
        self.assertIsNone(bid.turn)
        self.assertEqual((history.winner, history.amount), (1, 5))

    def test_host_can_correct_a_full_seat_during_pause(self):
        self.control("Pause bidding")
        self.execute('receive(card(30), "White") receive(card(30), "White") flush()')
        bid = self.game.play.bidder
        self.assertEqual((bid.turn, bid.paused), (1, True))
        self.control("Skip bidder")
        self.assertEqual((bid.turn, bid.paused), (2, True))
        self.assertEqual(self.game.play.auction.history[1].events[1].kind, "skip")
        self.control("Resume bidding")
        self.assertEqual(bid.turn, 2)
        self.assertFalse(bid.paused)

    def test_back_reopens_an_opportunity_and_skip_keeps_the_high_bid(self):
        self.game.hammer("White")
        self.control("Back one bidder")
        bid = self.game.play.bidder
        self.assertEqual(bid.turn, 1)
        self.assertFalse(bid.passed["1"])
        self.execute('Decks.number(find("dz:bidder:coin"), "White", 4, play)')
        self.control("Accept this bid")
        self.assertEqual((bid.turn, bid.high, bid.amount), (2, 1, 4))
        self.control("Back one bidder")
        self.assertEqual((bid.turn, bid.high, bid.amount), (2, 1, 4))
        self.control("Skip bidder")
        self.assertIsNone(bid.turn)
        self.assertEqual((bid.high, bid.amount), (1, 4))
        events = self.game.play.auction.history[1].events
        self.assertEqual([row.kind for row in events.values()], ["pass", "back", "bid", "skip"])

    def test_confirm_settles_without_taking_or_paying(self):
        self.execute('Decks.number(find("dz:bidder:coin"), "White", 7, play)')
        self.assertNotIn("End bidding without a sale", self.menu())
        self.control("Confirm winner", "Red")
        self.assertEqual(self.game.play.bidder.turn, 1)
        self.control("Confirm winner")
        self.assertIsNone(self.game.play.bidder.turn)
        self.assertEqual(self.game.play.bidder.high, 1)
        self.assertNotIn("Confirm winner", self.menu())
        self.assertEqual(self.game.play.auction.history[1].events[1].amount, 7)
        self.assertIsNone(self.game.play.auction.payment)
        self.assertEqual(len(self.game.calls), 0)
        self.game.hammer("White")
        self.assertEqual(len(self.game.calls), 1)

    def test_back_skips_full_and_flipped_seats_in_storm_order(self):
        self.table.script = self.table.script.replace(
            'seats = {"White", "Red"}', 'seats = {"White", "Red", "Orange", "Green", "Blue"}'
        )
        self.execute("""
            play.count = 5
            for seat = 3, 5 do play.tanks[seat] = {seat=seat, name="Faction "..seat} end
        """)
        self.table.reload()
        self.execute("""
            for seat = 1, 5 do Ring.sectors()[seat] = 5-seat end
            Decks.number(find("dz:bidder:coin"), "White", 5, play)
            hammer("White")
            hammer("Red")
            hammer("Orange")
            hammer("Green")
            assert(play.bidder.turn == 5)
            spawnObjectData({data={Name="Custom_Tile",GMNotes="dz:faction:4",
                Transform={posX=16,posY=1,posZ=1,rotZ=180}}})
            Player.Orange.getHandCount = function() return 1 end
            local hand = {card(30),card(30),card(30),card(30)}
            Player.Orange.getHandObjects = function() return hand end
        """)
        self.control("Back one bidder")
        bid = self.game.play.bidder
        self.assertEqual((bid.turn, bid.high, bid.amount), (2, 1, 5))
        self.assertFalse(bid.passed["2"])
        self.assertTrue(bid.passed["3"])
        self.assertTrue(bid.passed["4"])

    def test_restart_same_card_keeps_preceding_lots_and_ignores_stale_menu(self):
        self.execute('waiting=card(-21.36) win("White") hammer("White")')
        bid = self.game.play.bidder
        stale = self.menu()["End bidding without a sale"]
        self.execute('Decks.number(find("dz:bidder:coin"), "Red", 3, play)')
        stale("White")
        self.assertEqual(bid.amount, 3)
        self.control("Restart this lot")
        new = self.game.play.bidder
        self.assertEqual((new.lot, new.opener, new.turn, new.amount), (bid.lot, 2, 2, 0))
        history = self.game.play.auction.history
        self.assertEqual((history[1].winner, history[2].restarted, history[3].number), (1, True, 2))
        stale("White")
        self.assertEqual(new.turn, 2)

    def test_paid_sale_cannot_be_restarted_with_an_old_menu(self):
        self.table.sale()
        restart = self.menu()["Restart this lot"]
        self.execute("""
            local coin = find("dz:bidder:coin")
            turn(coin, 15)
            dropOn(coin, find("dz:faction:2"), "White", 0)
        """)
        self.assertIsNotNone(self.game.play.auction.payment)
        restart("White")
        self.assertIsNone(self.game.play.bidder.turn)
        self.assertEqual(self.game.play.bidder.amount, 3)

    def test_end_unbid_returns_the_queue_in_order(self):
        auction = order.AuctionOrderTest()
        auction.open(8, 4)
        self.game = auction.game
        self.control("End bidding without a sale")
        auction.assert_returned()
        history = self.game.play.auction.history
        self.assertTrue(history[len(history)].unsold)


if __name__ == "__main__":
    unittest.main()
