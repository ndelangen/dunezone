"""Use the actual XML controls on the reserve tray of the compiled table."""

from importlib import import_module
import unittest
from xml.etree import ElementTree


award = import_module("test-award")


class BidBoardTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        award.AwardTest.setUpClass()

    def setUp(self):
        self.table = award.AwardTest()
        self.table.new_table()
        self.game = self.table.game
        self.anchor = self.game.find("dz:bay:tray:reserve")

    def labels(self):
        return ElementTree.fromstring(f"<root>{self.anchor.xml}</root>").findall("Text")

    def words(self):
        return [label.text for label in self.labels() if label.text]

    def button(self, text):
        label = next(entry for entry in self.labels() if entry.text == text)
        self.assertEqual(label.get("onClick"), "Global/bidChoice")
        return label.get("id")

    def click(self, text, player="White"):
        self.game.bidChoice(self.game.Player[player], "-1", self.button(text))
        self.game.flush()

    def test_only_the_active_seat_can_change_a_bid_and_old_clicks_are_ignored(self):
        stale = self.button("Pass")
        self.click("+1", "Red")
        self.assertEqual(self.game.play.bidder.amount, 0)
        self.click("+1")
        self.game.bidChoice(self.game.Player.White, "-1", stale)
        self.assertEqual(self.game.play.bidder.turn, 1)
        self.click("+1")
        self.click("−1")
        self.click("Confirm")
        self.assertEqual(self.game.play.bidder.turn, 2)
        self.assertEqual(self.game.play.bidder.offers["1"], 1)
        self.click("+1", "Red")
        self.click("Confirm", "Red")
        self.assertEqual(self.game.play.bidder.offers["2"], 2)
        self.assertIn("1", self.words())
        self.click("Pass")
        self.assertEqual(self.game.play.bidder.high, 2)
        self.click("Take")
        self.assertFalse(len(self.game.calls))
        self.click("Take", "Red")
        self.assertEqual(len(self.game.calls), 1)
        self.assertIn("1/3", self.words())

    def test_only_treachery_counts_and_the_peeker_are_public(self):
        self.table.execute("""
            receive(card(30, "dz:traitor"), "Red")
            receive(card(30), "Red")
            lot.setName("Secret face")
            flush()
            onObjectPeek(lot, "White")
        """)
        self.assertIn("0/2", self.words())
        self.assertIn("1/3", self.words())
        self.assertIn("Seen", self.words())
        self.assertNotIn("Secret face", self.anchor.xml)
        self.assertNotIn(self.game.lot.getGUID(), self.words())
        self.table.execute('receive(card(30), "Red") receive(card(30), "Red") flush()')
        self.assertIn("Full", self.words())
        self.table.execute('play.phases[1].id = "battle" Decks.phase(play)')
        self.assertFalse(self.anchor.xml)

    def test_a_standing_price_does_not_hide_the_bidders_status(self):
        self.game.spiceCases(9)
        self.table.reload()
        self.anchor = self.game.find("dz:bay:tray:reserve")
        self.click("+1")
        self.click("Confirm")
        self.table.execute('Decks.rotate(find("dz:faction:1"), 180, 0, play, 0, 0, "White")')
        self.assertIn("1  Flipped", self.words())
        self.table.execute('receive(card(30), "White") receive(card(30), "White") flush()')
        self.assertIn("1  Full", self.words())

    def test_host_can_use_fewer_lots_and_disable_the_clock(self):
        self.table.install_bidding_menu()
        self.table.execute('menu["Turn off bid timer"]("Red")')
        self.assertNotIn("No timer", self.words())
        self.table.execute('menu["Turn off bid timer"]("White")')
        self.assertIn("No timer", self.words())
        self.table.execute('menu["Auto deal one fewer lot"]("White")')
        self.assertEqual(self.game.find("dz:bay:count").data.Text.Text, "Auto 1")
        self.table.reload()
        self.assertIn("No timer", self.words())
        self.table.execute('menu["Use 30s bid timer"]("White") menu["Use Auto bidding"]("White")')
        self.assertIn("30s", self.words())
        self.assertEqual(self.game.find("dz:bay:count").data.Text.Text, "Auto 2")

    def test_manual_keeps_counts_and_removes_the_controls(self):
        self.table.install_bidding_menu()
        self.table.execute('menu["Bid by hand"]("White")')
        self.assertIn("0/2", self.words())
        self.assertFalse(any(label.get("onClick") for label in self.labels()))


if __name__ == "__main__":
    unittest.main()
