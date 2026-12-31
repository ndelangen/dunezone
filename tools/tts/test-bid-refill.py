"""Refill a short auction draw only from the public treachery discards."""

from importlib import import_module
import unittest

order = import_module("test-auction-order")


class RefillTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        order.AuctionOrderTest.setUpClass()

    def prepare(self, draw=2, spent=4, count=4, fresh=False):
        self.table = order.award.AwardTest()
        self.table.new_table()
        self.game = self.table.game
        self.orders = order.AuctionOrderTest()
        self.orders.game = self.game
        self.orders.table = self.table
        self.table.execute(order.PILES)
        self.game.fresh = fresh
        if draw:
            self.game.draw = self.game.pack("treachery", draw, 100000)
        self.game.spent = self.game.pack("spent", spent, 300000)
        self.game.pack("reserve", 2, 200000)
        self.game.play.auction.count = count
        self.table.execute("""
            spent.setRotation({0, 180, 0})
            shuffles = 0
            spent.shuffle = function()
                assert(spent.type == "Deck")
                shuffles = shuffles+1
                local cards, ids = spent.data.ContainedObjects, spent.data.DeckIDs
                cards[1], cards[#cards] = cards[#cards], cards[1]
                ids[1], ids[#ids] = ids[#ids], ids[1]
            end
        """)
        discards = [str(300001 + i) for i in range(spent)]
        discards[0], discards[-1] = discards[-1], discards[0]
        self.orders.cards = [str(100001 + i) for i in range(draw)] + discards

    def deal(self, frames=None):
        self.game.Decks.phase(self.game.play)
        self.game.dealLots(frames)

    def test_refill_preserves_original_top_and_no_sale_returns_exact_order(self):
        for draw, spent, count in [(2, 5, 4), (0, 6, 4), (1, 4, 3), (2, 1, 3), (1, 1, 2), (0, 1, 2), (1, 2, 8)]:
            for fresh in (False, True):
                with self.subTest(draw=draw, spent=spent, count=count, fresh=fresh):
                    self.prepare(draw, spent, count, fresh)
                    self.deal()
                    self.assertEqual(self.game.shuffles, int(spent > 1))
                    self.assertFalse(self.game.at("spent"))
                    self.orders.assert_offer(0, min(count, draw + spent))
                    self.game.passBid()
                    self.game.passBid()
                    self.orders.assert_returned()

    def test_reload_before_or_after_merge_does_not_repeat_shuffle_or_merge(self):
        for frames in (2, 8):
            with self.subTest(frames=frames):
                self.prepare()
                self.deal(frames)
                self.assertTrue(self.game.Decks.dealing())
                self.table.reload()
                self.assertEqual(self.game.shuffles, 1)
                self.assertFalse(self.game.play.auction.refill)
                self.orders.start_prepared()
                self.orders.assert_offer(0, 4)

    def test_reload_waits_for_both_piles_then_for_the_merged_draw(self):
        for frames, slot in ((2, "spent"), (2, "treachery"), (8, "treachery")):
            with self.subTest(frames=frames, slot=slot):
                self.prepare()
                self.deal(frames)
                self.game.unsteady = self.game.at(slot)
                self.game.unsteady.spawning = True
                self.game.unsteady.resting = True
                self.game.saved = self.game.onSave()
                self.game.discardCallbacks()
                self.table.execute("""
                    local size = unsteady.getQuantity()
                    Wait.frames(function()
                        assert(not unsteady.isDestroyed() and unsteady.getQuantity() == size)
                        unsteady.spawning = false
                        unsteady.resting = false
                    end, 12)
                    Wait.frames(function()
                        assert(play.auction.refill and not unsteady.isDestroyed())
                        assert(unsteady.getQuantity() == size)
                        unsteady.resting = true
                    end, 24)
                """)
                self.table.start()
                self.assertEqual(self.game.shuffles, 1)
                self.assertFalse(self.game.play.auction.refill)
                self.orders.start_prepared()
                self.orders.assert_offer(0, 4)

    def test_unsettled_piles_release_the_bidder_without_merging_or_dealing(self):
        for frames in (2, 8):
            with self.subTest(frames=frames):
                self.prepare()
                self.deal(frames)
                self.game.at("treachery").resting = False
                self.game.flush(70)
                self.assertFalse(self.game.Decks.dealing())
                self.assertFalse(self.game.play.auction.refill)
                self.assertFalse(self.game.at("current"))
                expected = self.orders.cards[:2] if frames == 2 else self.orders.cards
                self.assertEqual(self.orders.order("treachery"), expected)

    def test_unrelated_or_ambiguous_cards_never_refill(self):
        for change in (
            'spent.data.ContainedObjects[2].GMNotes = "dz:traitor"',
            'draw.data.ContainedObjects[2].GMNotes = "dz:traitor"',
            'draw.setRotation({0,180,0})',
            'spent.held_by_color = "White"',
            'spent.setLock(true)',
            'spent.resting = false',
            'spent.zones = {{type="Hand"}}',
            'pack("spent",2,400000)',
        ):
            with self.subTest(change=change):
                self.prepare()
                self.table.execute(change)
                self.deal()
                self.assertEqual(self.game.shuffles, 0)
                self.assertFalse(self.game.spent.is_face_down)
                self.assertFalse(self.game.at("current"))
                self.assertFalse(self.game.Decks.dealing())

    def test_changed_draw_during_shuffle_stops_without_merging(self):
        self.prepare()
        self.deal(1)
        self.table.execute("""
            local cards = draw.data.ContainedObjects
            cards[1], cards[2] = cards[2], cards[1]
            flush()
        """)
        self.assertFalse(self.game.Decks.dealing())
        self.assertFalse(self.game.at("current"))
        self.assertEqual(self.orders.order("treachery"), ["100002", "100001"])
        self.assertEqual(self.orders.order("spent"), self.orders.cards[2:])

    def test_anonymous_card_cannot_replace_a_different_face_during_the_shuffle(self):
        self.prepare(fresh=True)
        self.deal(1)
        self.table.execute("""
            local cards = spent.data.ContainedObjects
            cards[2].CardID = cards[1].CardID
            spent.data.DeckIDs[2] = cards[2].CardID
            flush()
        """)
        self.assertFalse(self.game.Decks.dealing())
        self.assertFalse(self.game.at("current"))
        self.assertEqual(self.orders.order("treachery"), ["100001", "100002"])
        self.assertEqual(self.game.spent.getQuantity(), 4)

    def test_only_new_member_guids_can_be_matched_by_face(self):
        for fresh in (False, True):
            with self.subTest(fresh=fresh):
                self.prepare(fresh=fresh)
                self.deal(1)
                self.table.execute('spent.data.ContainedObjects[1].GUID = "beef11" flush()')
                if fresh:
                    self.orders.start_prepared()
                    self.orders.assert_offer(0, 4)
                else:
                    self.assertFalse(self.game.at("current"))
                    self.assertEqual(self.orders.order("treachery"), ["100001", "100002"])

    def test_stop_if_setup_or_mode_changes_before_merge(self):
        for change in (
            'play.auction.count = 0',
            'play.phaseStep = 1',
            'play.queue = true',
            'spent.setPosition({30,2,20})',
            'draw.setLock(true)',
            'pack("current", 1, 200000)',
        ):
            with self.subTest(change=change):
                self.prepare()
                self.deal(1)
                self.table.execute(change + ' flush()')
                self.assertFalse(self.game.Decks.dealing())
                self.assertIsNone(self.game.play.auction.refill)
                self.assertEqual(self.orders.order("treachery"), ["100001", "100002"])
                self.assertEqual(self.game.spent.getQuantity(), 4)

    def test_manual_bidding_and_full_draw_do_not_touch_discards(self):
        for count in (0, 2):
            self.prepare(count=count)
            self.deal()
            self.assertEqual(self.game.shuffles, 0)
            self.assertFalse(self.game.spent.is_face_down)
            if count:
                self.assertEqual(self.orders.order("current"), ["100001"])
            else:
                self.assertFalse(self.game.at("current"))


if __name__ == "__main__":
    unittest.main()
