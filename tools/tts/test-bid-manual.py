"""Use the central bidder with a hand-placed card or one deliberate draw."""

import unittest
from importlib import import_module


order = import_module("test-auction-order")


class ManualDealTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        order.AuctionOrderTest.setUpClass()

    def setUp(self):
        self.board = order.AuctionOrderTest()
        self.table = order.award.AwardTest()
        self.table.new_table()
        self.board.table = self.table
        self.game = self.board.game = self.table.game

    def empty(self):
        self.table.execute(order.PILES)
        self.game.pack("treachery", 4, 100000)
        self.game.Decks.phase(self.game.play)
        self.assertTrue(self.game.bidOption("Manual"))

    def test_loose_card_beside_a_stack_is_offered_without_reordering_the_stack(self):
        self.empty()
        self.game.pack("current", 4, 200000)
        self.game.pack("waiting", 1, 300000)
        self.game.Decks.phase(self.game.play)
        self.assertIn(">Loose card</Text>", self.game.find("dz:auction:face").xml)
        stack = self.board.order("current")
        draw = self.board.order("treachery")
        self.assertTrue(self.game.bidClick("Offer one card"))
        self.assertEqual(self.board.order("waiting"), stack)
        self.assertEqual(self.board.order("current"), ["300001"])
        self.assertEqual(self.board.order("treachery"), draw)
        self.table.reload()
        self.board.start_prepared()
        self.table.execute("passBid() passBid()")
        self.assertEqual(self.board.order("treachery"), ["300001"] + stack + draw)

    def test_a_stack_on_the_hammer_can_offer_its_top_card(self):
        self.empty()
        self.game.pack("current", 3, 200000)
        self.assertTrue(self.game.bidClick("Offer one card"))
        self.assertEqual(self.board.order("current"), ["200001"])
        self.assertEqual(self.board.order("waiting"), ["200002", "200003"])
        self.board.start_prepared()

    def test_old_manual_save_waits_for_the_host_then_accepts_a_bid(self):
        self.table.execute("play.auction.count = 0 play.bidder = nil play.auction.current = nil")
        self.table.reload()
        self.assertTrue(self.game.bidClick("Start bidding", "Red"))
        self.assertIsNotNone(self.game.play.auction.prepared)
        self.board.start_prepared()
        self.assertTrue(self.game.bidClick("+", "White"))
        self.assertTrue(self.game.bidClick("Confirm", "White"))
        self.assertTrue(self.game.bidOption("Pause bidding"))
        self.assertTrue(self.game.play.bidder.paused)
        self.assertTrue(self.game.bidOption("Resume bidding"))
        self.assertTrue(self.game.bidClick("Pass", "Red"))
        self.assertTrue(self.game.bidButton("Take"))

    def test_one_click_offers_only_one_card_and_all_pass_restores_the_deck(self):
        self.empty()
        draw = self.board.order("treachery")
        self.assertTrue(self.game.bidClick("Offer one card", "Red"))
        self.assertEqual(self.board.order("treachery"), draw)
        self.assertTrue(self.game.bidClick("Offer one card", "White"))
        self.assertEqual(self.board.order("current"), draw[:1])
        self.assertEqual(self.board.order("treachery"), draw[1:])
        self.assertFalse(self.game.at("waiting"))
        self.board.start_prepared()
        self.table.execute("passBid() passBid()")
        self.assertEqual(self.board.order("treachery"), draw)
        self.assertFalse(self.game.at("current"))
        self.assertIsNotNone(self.game.play.auction.closed)

    def test_offering_from_the_waiting_pile_preserves_the_draw(self):
        self.empty()
        draw = self.board.order("treachery")
        self.game.pack("waiting", 3, 300000)
        self.assertTrue(self.game.bidClick("Offer one card"))
        self.assertEqual(self.board.order("waiting"), ["300002", "300003"])
        self.assertEqual(self.board.order("current"), ["300001"])
        self.assertEqual(self.board.order("treachery"), draw)
        self.table.reload()
        self.board.start_prepared()
        self.table.execute("passBid() passBid()")
        self.assertEqual(self.board.order("treachery"), ["300001", "300002", "300003"] + draw)

    def test_replacing_a_staged_card_invalidates_the_old_start_button(self):
        self.empty()
        self.table.execute('Decks.drop(pack("current", 1, 200000), play, "White") flush()')
        stale = self.game.bidButton("Start bidding")
        self.assertTrue(stale)
        self.table.execute('at("current").destruct() Decks.drop(pack("current", 1, 300000), play, "White") flush()')
        self.game.Decks.choose(self.game.play, "White", stale)
        self.assertEqual(self.game.play.auction.preparedLot, "300001")
        self.assertFalse(self.game.bidButton("Pass"))
        self.board.start_prepared()
        self.assertEqual(self.game.play.bidder.lot, "300001")

    def test_returning_a_paid_card_after_take_requires_a_new_auction(self):
        self.assertTrue(self.game.bidOption("Manual"))
        self.table.sale()
        self.assertTrue(self.game.payBid("Pay Blue"))
        self.assertEqual(self.game.play.auction.payment.recipient, "Red")
        self.assertTrue(self.game.bidClick("Take"))
        self.table.execute("""
            assert(#calls == 1 and #hands.White == 1 and hands.White[1] == lot)
            table.remove(hands.White)
            lot.setPosition({-19.03,1,0})
            Decks.drop(lot, play, "White")
            flush()
        """)
        self.assertFalse(self.game.bidButton("Take"))
        self.board.start_prepared()
        self.assertIsNone(self.game.play.bidder.high)
        self.assertEqual(self.game.play.bidder.amount, 0)
        self.table.balances(6, 9)

    def test_switching_to_auto_after_a_manual_drop_leaves_the_queue_in_place(self):
        self.empty()
        self.table.execute("""
            pack("waiting", 2, 300000)
            local offered = pack("current", 1, 200000)
            Decks.drop(offered, play, "White")
            flush()
            assert(bidClick("Start bidding"))
            offered.setPosition({30,2,20})
            Decks.drop(offered, play, "White")
            assert(bidOption("Auto", "White", 0))
            flush()
        """)
        self.assertEqual(self.board.order("current"), [])
        self.assertEqual(self.board.order("waiting"), ["300001", "300002"])

    def test_all_pass_returns_a_hand_placed_card_above_the_draw(self):
        self.empty()
        draw = self.board.order("treachery")
        self.table.execute('Decks.drop(pack("current", 1, 200000), play, "White") flush()')
        self.board.start_prepared()
        self.table.execute("passBid() passBid()")
        self.assertEqual(self.board.order("treachery"), ["200001", *draw])
        self.assertEqual(self.board.order("current"), [])
        self.assertEqual(self.board.order("waiting"), [])

    def test_returning_a_preview_after_mode_changes_still_requires_start(self):
        self.empty()
        self.assertTrue(self.game.bidOption("Auto"))
        self.assertTrue(self.game.bidClick("Lay out cards"))
        self.table.execute("""
            local preview = at("current")
            assert(preview.getGUID() == play.auction.preparedLot)
            local position = preview.getPosition()
            preview.setPosition({30,2,20})
            Decks.drop(preview, play, "White")
            flush()
            assert(bidOption("Manual"))
            assert(bidOption("Auto"))
            preview.setPosition({position.x,position.y,position.z})
            Decks.drop(preview, play, "White")
            flush()
        """)
        self.assertFalse(self.game.bidButton("Pass"))
        self.board.start_prepared()
        self.assertEqual(self.game.play.bidder.lot, "100001")


if __name__ == "__main__":
    unittest.main()
