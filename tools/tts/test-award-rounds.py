"""Check bidding eligibility and the switch between automatic and manual rounds."""

import unittest
from importlib import import_module

award = import_module("test-award")


class AwardRoundTest(award.AwardTest):
    def prepare_turns(self):
        self.execute("""
            lot.destruct()
            play.phases = {{id="storm"}, {id="bidding"}}
            play.auction.count = 1
            function enter(step)
                play.phaseStep = step
                Decks.phase(play)
                flush()
            end
            function refill()
                draw = card(-19.03)
                draw.setPosition({-19.03, 1, 3.34})
            end
            refill()
        """)

    def test_opener_cannot_bid_before_the_host_starts(self):
        old_raise = self.game.bidButton("+")
        self.assertIsNotNone(old_raise)
        self.prepare_turns()
        self.execute("""
            enter(1)
            assert(bidClick("Lay out cards", "White"))
            assert(play.auction.prepared == play.phaseStep)
        """)
        game = self.game
        opener = game.play.bidder.opener
        color = "White" if opener == 1 else "Red"
        game.Decks.choose(game.play, color, old_raise)
        self.assertFalse(game.setBid(color, 7))
        self.assertFalse(game.bidClick("+", color))
        self.assertEqual((game.play.bidder.turn, game.play.bidder.amount), (opener, 0))
        self.assertTrue(game.bidClick("Start bidding", "White"))
        self.assertTrue(game.setBid(color, 7))
        self.assertEqual(game.play.bidder.amount, 7)

    def test_reentering_bidding_leaves_the_draw_until_the_host_lays_out_cards(self):
        self.prepare_turns()
        self.execute("""
            for step=1,3,2 do
                enter(step)
                assert(draw.getPosition().z == 3.34)
                dealLots()
                assert(draw.getPosition().z == 0)
                draw.destruct()
                refill()
                enter(step + 1)
            end
        """)
        self.reload()
        self.execute("""
            for _, step in ipairs({3, 2, 1, 2, 3}) do
                enter(step)
                assert(draw.getPosition().z == 3.34)
            end
            dealLots()
            assert(draw.getPosition().z == 0)
            draw.destruct()
            refill()
            enter(4)
            enter(5)
            assert(draw.getPosition().z == 3.34)
            dealLots()
            assert(draw.getPosition().z == 0)
        """)

    def test_host_can_start_an_earlier_round_after_skipping_it(self):
        self.prepare_turns()
        self.execute("""
            enter(1)
            enter(2)
            enter(3)
            assert(draw.getPosition().z == 3.34)
            dealLots()
            assert(draw.getPosition().z == 0)
            draw.destruct()
            refill()
        """)
        self.reload()
        self.execute("""
            enter(2)
            enter(1)
            assert(draw.getPosition().z == 3.34)
            dealLots()
            assert(draw.getPosition().z == 0)
        """)

    def test_legacy_round_waits_for_the_host(self):
        self.prepare_turns()
        self.game.play.auction.round = 1
        self.reload()
        self.execute("""
            enter(1)
            assert(draw.getPosition().z == 3.34)
            dealLots()
            assert(draw.getPosition().z == 0)
            draw.destruct()
            refill()
            enter(2)
            enter(3)
            assert(draw.getPosition().z == 3.34)
        """)

    def test_cards_in_the_current_well_do_not_start_or_end_a_manual_auction(self):
        self.game.spiceCases(9)
        self.reload()
        self.execute("""
            assert(bidOption("Manual", "White"))
            assert(not play.bidder and not bidButton("Start bidding"))
            waiting = card(-21.36)
            lot.setPosition({30,2,20})
            Decks.drop(lot, play, "White")
            flush()
            assert(not play.bidder and waiting.getPosition().x == -21.36)
            assert(clickOpener("Blue", "White") and play.bidder.turn == 2)
            waiting.setPosition({-19.03,1,0})
            Decks.drop(waiting, play, "Red")
            flush()
            assert(play.bidder.turn == 2 and bidButton("Pass") and not bidButton("Start bidding"))
            assert(setBid("Red", 4))
            waiting.setPosition({-19.03,1,3.34})
            Decks.drop(waiting, play, "Red")
            flush()
            assert(play.bidder.turn == 2 and play.bidder.amount == 4 and bidButton("Confirm"))
            assert(#calls == 0 and waiting.getPosition().z == 3.34)
        """)

    def test_a_manual_winner_pays_and_the_next_opener_starts_without_dealing(self):
        self.execute("""
            spiceCases(9)
            waiting = pair()
            assert(bidOption("Manual", "White"))
            assert(clickOpener("Amber", "White"))
            win("White", 3)
            assert(not bidButton("Take") and payBid("Pay Blue", "White"))
            assert(not bidButton("Pay") and not bidButton("Take"))
            assert(clickOpener("Blue", "White"))
            assert(play.bidder.turn == 2 and play.bidder.amount == 0)
            assert(#calls == 0 and #hands.White == 0 and #hands.Red == 0)
            assert(waiting.getQuantity() == 2 and waiting.getPosition().x == -21.36)
            assert(lot.getPosition().x == -19.03 and lot.getPosition().z == 0)
        """)
        self.balances(6, pending={"Spice from Amber\nTurn 1 · Bidding · Lot 2": 3})

    def test_guest_can_cancel_a_pending_offer_and_resume(self):
        self.execute("""
            waiting = card(-21.36)
            lot.setPosition({30,2,20})
            Decks.drop(lot, play, "White")
            assert(bidOption("Manual", "Red", 0))
            assert(not play.auction.current and play.auction.count == 0)
            assert(bidOption("Auto", "Red"))
            assert(not play.auction.count and waiting.getPosition().x == -21.36)
            dealLots()
            assert(waiting.getPosition().x == -19.03 and play.bidder.lot == waiting.getGUID())
        """)

    def test_manual_mode_can_be_switched_back_with_no_eligible_factions(self):
        self.game.spiceCases(9)
        self.execute("""
            find("dz:faction:1").is_face_down = true
            find("dz:faction:2").is_face_down = true
        """)
        self.reload()
        self.execute("""
            assert(not play.auction.count and not play.bidder.turn)
            assert(bidOption("Manual", "White"))
            assert(play.auction.count == 0 and not play.bidder)
            assert(bidOption("Auto", "White"))
            assert(not play.auction.count and not play.bidder.turn)
        """)

    def test_auto_deals_leave_the_faction_reserve_alone(self):
        self.execute("""
            lot.destruct()
            local reserve = pair()
            reserve.setPosition({-21.51, 1, -3.49})
            Decks.drop(reserve, play, "Red")
            local function untouched()
                local p = reserve.getPosition()
                assert(not reserve.isDestroyed() and reserve.getQuantity() == 2)
                assert(p.x == -21.36 and p.z == -3.34 and reserve.is_face_down)
            end
            Decks.phase(play)
            dealLots()
            assert(not play.auction.current)
            untouched()
            local draw = pair()
            draw.setPosition({-19.03, 1, 3.34})
            Decks.phase(play)
            flush()
            dealLots()
            assert(draw.isDestroyed() and play.auction.current == second.getGUID())
            for _, card in ipairs({second, last}) do
                assert(play.auction.current == card.getGUID())
                card.setPosition({30,2,20})
                Decks.drop(card, play, "White")
                flush()
            end
            assert(not play.auction.current)
            untouched()
        """)


if __name__ == "__main__":
    unittest.main()
