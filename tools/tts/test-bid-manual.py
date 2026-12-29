"""Card-free auctions through the real seat, dial and phase callbacks."""

from importlib import import_module
import unittest


award = import_module("test-award")


class ManualBidTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        award.AwardTest.setUpClass()

    def setUp(self):
        self.table = award.AwardTest()
        self.table.new_table()
        self.game = self.table.game
        self.execute = self.table.execute

    def outside(self):
        self.execute("""
            play.phases = {{id="bidding"}, {id="revival"}, {id="battle"}}
            play.phaseStep = 1
            Decks.phase(play)
            flush()
            assert(not pcall(find, "dz:auction:face"))
        """)

    def test_only_bidding_shows_totals_and_full_hands_can_join_other_auctions(self):
        self.outside()
        self.execute("""
            spiceCases(9)
            receive(card(30), "White")
            receive(card(32), "White")
            find("dz:faction:1").is_face_down = true
            Decks.openBidder(play, "Red")
            flush()
            assert(play.phaseStep == 1 and not play.bidder)
            assert(find("dz:bay:tray:reserve").xml == "")
            assert(clickOpener("Amber","Red"))
            assert(play.bidder.turn == 1 and find("dz:faction:1").is_face_down)
            assert(bidClick("History","White"))
            assert(stormXml:find("bidJournal_White"))
            bidHistory(Player.White,"-1","journal_White_close")
            assert(bidClick("Close","Red"))
            assert(play.phaseStep == 1 and not play.bidder and not pcall(find, "dz:auction:face"))
            assert(lot.getPosition().x == -19.03 and #calls == 0)
            play.phaseStep = 3
            Decks.phase(play)
            flush()
            assert(find("dz:bay:tray:reserve").xml:find("bidHeld1"))
            assert(play.bidder.turn == 2 and not bidButton("Close"))
        """)

    def test_repeat_rounds_without_cards_or_deck_actions(self):
        self.outside()
        self.execute("""
            lot.destruct()
            Decks.openBidder(play,"White")
            flush()
            assert(not bidButton("Start bidding") and not bidButton("Lay out cards"))
            assert(not bidOption("Auto"))
            assert(bidOption("Close"))
            assert(clickOpener("Blue"))
            assert(bidClick("Pass","Red"))
            assert(bidClick("Pass","White"))
            assert(not play.bidder and play.auction.history[1].unsold)
            assert(clickOpener("Amber"))
            win("White", 3)
            assert(not bidButton("Take") and bidButton("Pay"))
            assert(clickOpener("Blue"))
            assert(play.bidder.turn == 2 and play.bidder.amount == 0)
            assert(#play.auction.history == 3 and play.auction.history[2].winner == 1)
            assert(play.phaseStep == 1 and #calls == 0)
        """)

    def test_standalone_survives_reload_and_ends_on_phase_change(self):
        self.outside()
        self.execute("""
            play.auction.count = 3
            Decks.openBidder(play,"White")
            flush()
            assert(bidOption("Unlimited") and clickOpener("Blue"))
            assert(bidClick("+", "Red"))
            Decks.openBidder(play, "Red")
            assert(play.auction.standalone.owner == "White")
        """)
        self.table.reload()
        self.execute("""
            assert(play.bidder.amount == 1 and play.bidder.turn == 2)
            assert(not bidButton("Take") and bidButton("Confirm"))
            assert(bidClick("Close","Red") and play.bidder)
            local stale = bidButton("Confirm")
            play.phaseStep = 2
            Decks.phase(play)
            flush()
            Decks.choose(play, "Red", stale)
            assert(not play.auction.standalone and not play.bidder and not pcall(find, "dz:auction:face"))
            assert(play.auction.count == 3 and not play.auction.untimed)
        """)

    def test_manual_picker_at_load_with_stacks_in_both_slots(self):
        self.execute("""
            lot.destruct()
            stack = pair()
            stack.setPosition({-19.03,1,0})
            loose = card(-21.36)
            play.auction.count = 0 play.bidder = nil play.auction.current = nil
        """)
        self.table.reload()
        self.execute("""
            assert(not play.bidder and clickOpener("Blue"))
            win("Red", 4)
            assert(play.bidder.amount == 4 and clickOpener("Amber"))
            assert(stack.getQuantity() == 2 and stack.getPosition().x == -19.03)
            assert(loose.getPosition().x == -21.36 and #calls == 0)
        """)


if __name__ == "__main__":
    unittest.main()
