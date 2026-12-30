"""Check public spice stack names against the table's bid history."""

import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime


class PaymentLabelTest(unittest.TestCase):
    def setUp(self):
        lua = LuaRuntime()
        self.table = lua.table
        lua.globals().seats = lua.table("White", "Red")
        lua.globals().BidPeeks = lua.execute(Path(__file__).with_name("bidpeeks.lua").read_text())
        self.history = lua.execute(Path(__file__).with_name("bidhistory.lua").read_text())
        self.label = lua.execute(Path(__file__).with_name("paymentlabel.lua").read_text())
        self.play = lua.table_from({
            "order": [{"seat": 2, "name": "Emperor"}, {"seat": 1, "name": "Atreides"}],
            "phases": [{"id": "bidding", "label": "Bidding"}, {"id": "battle", "label": "Battle"}],
            "phaseStep": 0, "auction": {},
        }, recursive=True)

    def open(self, lot, **fields):
        self.play.auction.current = lot
        self.play.bidder = self.table(lot=lot, opener=1, turn=1, **fields)
        self.history.sync(self.play, self.play.bidder, None, True)

    def test_public_card_number_survives_a_restart_and_a_win(self):
        for lot in ("first", "second", "secret", "secret"):
            self.open(lot)
        expected = "Spice from Atreides\nTurn 1 · Bidding · Card 3"
        self.assertEqual(self.label.name(self.play, 1), expected)
        self.play.bidder.turn, self.play.bidder.high, self.play.bidder.amount = None, 1, 8
        self.history.sync(self.play, self.play.bidder)
        self.assertEqual(self.label.name(self.play, 1), expected)

    def test_one_pile_per_sender_card_and_bidder_turn(self):
        self.open("first")
        key = self.label.group(self.play, 1)
        self.assertEqual(key, self.label.group(self.play, 1))
        self.assertNotEqual(key, self.label.group(self.play, 2))
        self.play.bidder.turn = 2
        self.assertNotEqual(key, self.label.group(self.play, 1))
        self.play.bidder.turn = 1
        self.history.sync(self.play, self.play.bidder, self.table(kind="pass", seat=2))
        self.assertNotEqual(key, self.label.group(self.play, 1))
        self.open("second")
        self.assertNotEqual(key, self.label.group(self.play, 1))
        manual = self.label.group(self.play, 1)
        self.open("manual:14", manualStep=0)
        self.assertNotEqual(manual, self.label.group(self.play, 1))

    def test_no_card_number_during_preview_or_between_lots(self):
        self.open("secret")
        expected = "Spice from Emperor\nTurn 1 · Bidding"
        self.play.auction.prepared = 0
        self.assertEqual(self.label.name(self.play, 2), expected)
        self.play.auction.prepared = None
        self.play.auction.current = "next"
        self.assertEqual(self.label.name(self.play, 2), expected)
        self.play.auction.current = "secret"
        self.play.bidder.unsold = True
        self.assertEqual(self.label.name(self.play, 2), expected)
        self.play.bidder = None
        self.assertEqual(self.label.name(self.play, 2), expected)

    def test_manual_auctions_use_the_public_lot_number_in_the_actual_phase(self):
        self.open("first")
        self.open("manual:14", manualStep=0)
        self.assertEqual(self.label.name(self.play, 1), "Spice from Atreides\nTurn 1 · Bidding · Lot 2")
        self.play.phaseStep = 3
        self.play.auction.standalone = self.table(step=3)
        self.open("manual:15", manualStep=3)
        self.assertEqual(self.label.name(self.play, 1), "Spice from Atreides\nTurn 2 · Battle · Lot 1")
        self.play.auction.standalone = None
        self.assertEqual(self.label.name(self.play, 1), "Spice from Atreides\nTurn 2 · Battle")

    def test_dont_reuse_the_previous_turn_or_another_cards_number(self):
        self.open("first")
        self.play.phaseStep = 2
        expected = "Spice from Atreides\nTurn 2 · Bidding"
        self.assertEqual(self.label.name(self.play, 1), expected)
        self.open("second")
        self.play.auction.lotGuid = "first"
        self.assertEqual(self.label.name(self.play, 1), expected)

    def test_homebrew_step_with_a_standard_id_uses_its_own_name(self):
        self.open("first")
        self.play.phases[1] = self.table(id="bidding", before="bidding", label=" [Private]\n<Audience> ")
        self.assertEqual(self.label.name(self.play, 1), "Spice from Atreides\nTurn 1 · Private Audience")

    def test_setup_and_sudden_death_have_no_turn_number(self):
        self.play.opening = self.table(steps=self.table(self.table(title="Choose traitors")), index=1)
        self.assertEqual(self.label.name(self.play, 1), "Spice from Atreides\nSetup · Choose traitors")
        self.play.opening.index = 2
        self.play.suddenDeath, self.play.phaseStep = True, 31
        self.assertEqual(self.label.name(self.play, 1), "Spice from Atreides\nSudden death · Battle")

    def test_missing_phase_and_names_leave_only_known_information(self):
        self.play.phases = None
        self.play.order[2].name = "  [<>]\n "
        self.assertEqual(self.label.name(self.play, 1), "Spice from White")
        self.assertEqual(self.label.faction(self.play, None), "the bank")
        self.play.order = None
        self.play.tanks = self.table(self.table(seat=1, name=" [Bene]\n<Gesserit> "))
        self.play.phases = self.table(self.table(id="battle"))
        self.assertEqual(self.label.name(self.play, 1), "Spice from Bene Gesserit\nTurn 1 · Battle")


if __name__ == "__main__":
    unittest.main()
