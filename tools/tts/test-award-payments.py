"""Check payment, cancellation and pending receipts after a winning bid."""

import unittest
from importlib import import_module

award = import_module("test-award")


class AwardPaymentTest(award.AwardTest):
    def test_paid_sale_survives_manual_mode_and_reload(self):
        self.sale()
        game = self.game
        self.assertTrue(game.payBid("Pay Blue", "White"))
        self.balances(6, pending={award.AMBER_BID: 3})
        self.assertTrue(game.bidOption("Manual", "White"))
        self.reload()
        self.assertIsNone(game.play.bidder)
        self.assertTrue(game.bidOption("Auto", "White"))
        self.assertFalse(game.bidButton("Pay"))
        self.assertEqual((game.play.bidder.high, game.play.bidder.amount), (1, 3))
        game.finishBid("Red")
        self.assertEqual(len(game.calls), 1)
        self.assertEqual(len(game.hands.Red), 0)
        self.assertEqual(game.hands.White[1].getGUID(), game.lot.getGUID())
        self.balances(6, pending={award.AMBER_BID: 3})

    def test_old_receipt_without_a_winner_never_reopens_bidding(self):
        self.execute("""
            play.auction.payment = {lot=lot.getGUID(), step=0}
            play.bidder = nil
        """)
        self.reload()
        self.assertIsNone(self.game.play.bidder.turn)
        self.assertIsNone(self.game.play.bidder.high)
        self.assertIsNone(self.game.bidButton("Pay"))
        self.assertIsNone(self.game.bidButton("Take"))
        self.assertEqual(len(self.game.calls), 0)

    def test_switching_bidding_modes_during_payment_keeps_the_receipt(self):
        self.sale()
        game = self.game
        self.assertTrue(game.payBid("Pay Blue", "White", 0))
        self.assertTrue(game.bidOption("Manual", "White", 0))
        self.assertTrue(game.bidOption("Auto", "White", 0))
        self.assertEqual((game.play.bidder.high, game.play.bidder.amount), (1, 3))
        self.assertIsNone(game.bidButton("Pay"))
        game.flush()
        self.assertEqual(game.play.auction.payment.recipient, "Red")
        self.balances(6, pending={award.AMBER_BID: 3})

    def test_paid_recipient_cannot_be_charged_twice(self):
        self.sale()
        game = self.game
        self.assertTrue(game.bidClick("Pay", "White", 0))
        payee = game.payButton("Pay Blue")
        self.assertIsNotNone(payee)
        game.Decks.choose(game.play, "White", payee)
        game.Decks.choose(game.play, "White", payee)
        game.flush()
        self.assertEqual(game.play.auction.payment.recipient, "Red")
        self.balances(6, pending={award.AMBER_BID: 3})
        self.reload()
        self.assertIsNone(game.bidButton("Pay"))
        game.finishBid("White")
        self.assertEqual(game.hands.White[1].getGUID(), game.lot.getGUID())
        self.balances(6, pending={award.AMBER_BID: 3})

    def test_next_lot_has_its_own_price_even_for_the_same_winner(self):
        self.execute("waiting = card(-21.36)")
        self.sale()
        game = self.game
        self.assertTrue(game.payBid("Bank", "White"))
        self.balances(6, 6, 23)
        game.finishBid("White")
        game.win("White", 5)
        self.assertTrue(game.payBid("Pay Blue", "White"))
        self.balances(1, bank=23, pending={"Spice from Amber\nTurn 1 · Bidding · Card 2": 5})
        game.finishBid("White")
        self.assertEqual(game.hands.White[2].getGUID(), game.waiting.getGUID())

    def test_recipient_can_collect_two_bids_in_reverse_order(self):
        self.execute("waiting = card(-21.36)")
        self.sale()
        game = self.game
        self.assertTrue(game.payBid("Pay Blue", "White"))
        game.finishBid("White")
        game.win("White", 5)
        self.assertTrue(game.payBid("Pay Blue", "White"))
        second = "Spice from Amber\nTurn 1 · Bidding · Card 2"
        self.balances(1, pending={award.AMBER_BID: 3, second: 5})
        first_pos, second_pos = game.find(award.AMBER_BID).getPosition(), game.find(second).getPosition()
        self.assertGreater(first_pos.z, 0)
        self.assertGreater(second_pos.z, 0)
        self.assertNotEqual((first_pos.x, first_pos.z), (second_pos.x, second_pos.z))
        game.dropOn(game.find(second), self.red, "Red")
        self.balances(1, 11, pending={award.AMBER_BID: 3})
        game.dropOn(game.find(award.AMBER_BID), self.red, "Red")
        self.balances(1, 14)

    def test_reload_during_transfer_keeps_the_receipt(self):
        self.sale()
        game = self.game
        self.assertTrue(game.payBid("Pay Blue", "White", 0))
        self.reload()
        self.assertEqual(game.play.auction.payment.amount, 3)
        self.assertIsNone(game.play.auction.payment.recipient)
        self.assertIsNone(game.bidButton("Pay"))
        self.assertEqual(self.bank.getQuantity(), 20)

    def test_claiming_without_payment_moves_no_spice(self):
        self.sale()
        self.game.finishBid("White")
        self.assertEqual(self.game.hands.White[1].getGUID(), self.game.lot.getGUID())
        self.balances()

    def test_taking_the_card_invalidates_an_open_payment(self):
        self.execute("waiting = card(-21.36)")
        self.sale()
        game = self.game
        game.bidClick("Pay", "White")
        stale = game.payButton("Bank")
        self.assertIsNotNone(stale)
        game.finishBid("White")
        game.Decks.choose(game.play, "White", stale)
        game.flush()
        self.assertEqual(game.hands.White[1].getGUID(), game.lot.getGUID())
        self.balances()

    def test_other_players_cannot_pay_or_cancel_a_winners_choice(self):
        self.sale("Red")
        game = self.game
        game.bidClick("Pay", "Red")
        target = game.payButton("Bank")
        cancel = game.payButton("Cancel")
        self.assertIsNotNone(target)
        self.assertIsNotNone(cancel)
        game.Decks.choose(game.play, "White", target)
        game.Decks.choose(game.play, "White", cancel)
        game.flush()
        self.balances()
        game.Decks.choose(game.play, "Red", target)
        game.flush()
        self.balances(9, 3, 23)

    def test_a_replacement_player_must_choose_to_pay_again(self):
        self.sale("Red")
        game = self.game
        game.bidClick("Pay", "Red")
        stale = game.payButton("Bank")
        self.assertIsNotNone(stale)
        game.Player.Red.seated = False
        game.onPlayerDisconnect(game.Player.Red)
        game.Player.Red.seated = True
        game.onPlayerChangeColor("Red")
        game.Decks.choose(game.play, "Red", stale)
        game.flush()
        self.balances()
        self.assertTrue(game.payBid("Bank", "Red"))
        self.balances(9, 3, 23)

    def test_save_does_not_authorize_an_unfinished_payment(self):
        self.sale("Red")
        game = self.game
        game.bidClick("Pay", "Red")
        stale = game.payButton("Bank")
        self.assertIsNotNone(stale)
        self.reload()
        game.Decks.choose(game.play, "Red", stale)
        game.flush()
        self.balances()
        self.assertTrue(game.payBid("Pay Amber", "Red"))
        self.balances(red=3, pending={award.BLUE_BID: 3})

    def test_cancel_keeps_the_sale_available(self):
        self.sale()
        game = self.game
        self.assertTrue(game.payBid("Cancel", "White"))
        self.assertIsNone(game.play.auction.payment)
        self.balances()
        self.assertTrue(game.payBid("Bank", "White"))
        self.balances(6, 6, 23)

    def test_helper_gets_a_private_failure_notice_without_the_winners_balance(self):
        self.sale(funds=2)
        self.execute("""
            notices = {}
            printToColor = function(text, color) notices[color] = text end
        """)
        for payee in ("Bank", "Pay Blue"):
            with self.subTest(payee=payee):
                self.execute("notices = {}")
                self.assertTrue(self.game.payBid(payee, "Red"))
                self.assertEqual(self.game.notices.Red, "Payment failed. No spice moved.")
                self.assertEqual(self.game.notices.White, "There isn't enough loose spice in that case.")
                self.assertIsNone(self.game.play.auction.payment)
                self.balances(2)

    def test_insufficient_spice_can_be_paid_after_receiving_funds(self):
        self.sale(funds=2)
        game = self.game
        self.assertTrue(game.payBid("Bank", "White"))
        self.balances(2)
        self.assertTrue(game.onObjectNumberTyped(self.red, "Red", 1))
        game.dropOn(self.red, self.white, "Red")
        self.balances(2, 5, pending={award.BLUE_BID: 1})
        self.assertTrue(game.payBid("Bank", "White"))
        self.balances(2, 5, pending={award.BLUE_BID: 1})
        game.dropOn(game.find(award.BLUE_BID), self.white)
        self.balances(3, 5)
        self.assertTrue(game.payBid("Bank", "White"))
        self.balances(0, 5, 23)

    def test_disconnect_clears_an_order_from_the_previous_winner(self):
        self.sale("Red")
        game = self.game
        self.assertTrue(game.onObjectNumberTyped(self.red, "Red", 3))
        game.onPlayerDisconnect(game.Player.Red)
        game.dropOn(self.red, self.bank, "Red")
        self.balances()

    def test_split_payment_by_crest_blocks_the_full_price(self):
        self.sale()
        game = self.game
        self.assertTrue(game.onObjectNumberTyped(self.white, "White", 1))
        game.payBid("Bank", "White")
        self.balances()
        game.dropOn(self.white, self.red)
        self.balances(8, pending={award.AMBER_BID: 1})
        self.reload()
        self.assertEqual(game.play.auction.payment.amount, 3)
        self.assertIsNone(game.play.auction.payment.recipient)
        self.assertIsNone(game.bidButton("Pay"))
        game.finishBid("White")
        self.assertEqual(len(game.hands.White), 1)
        self.balances(8, pending={award.AMBER_BID: 1})

    def test_unfunded_crest_order_leaves_the_winning_price_available(self):
        self.sale()
        game = self.game
        self.assertTrue(game.onObjectNumberTyped(self.white, "White", 10))
        game.dropOn(self.white, self.red)
        self.balances()
        self.assertTrue(game.payBid("Bank", "White"))
        self.balances(6, 6, 23)

    def test_changed_or_held_lot_cannot_be_paid_for(self):
        for change in (
            'lot.destruct() card(-19.03)',
            'lot.held_by_color = "White"',
            'lot.setPosition({30,2,20})',
            'lot.is_face_down = false',
            'card(-19.03)',
        ):
            with self.subTest(change=change):
                self.new_table()
                self.sale()
                game = self.game
                game.bidClick("Pay", "White")
                target = game.payButton("Bank")
                self.assertIsNotNone(target)
                self.execute(change)
                game.Decks.choose(game.play, "White", target)
                game.flush()
                self.balances()
                self.assertEqual(len(game.calls), 0)


if __name__ == "__main__":
    unittest.main()
