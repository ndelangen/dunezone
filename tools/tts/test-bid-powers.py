"""Exercise auction suggestions on the compiled table, including older saves."""

import unittest
from importlib import import_module
from xml.etree import ElementTree


award = import_module("test-award")


class BidPowersTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        award.AwardTest.setUpClass()

    def setUp(self):
        self.table = award.AwardTest()
        self.table.script = self.table.script.replace(
            "return Decks, state.play, Ring", "powers = BidPowers; return Decks, state.play, Ring")
        self.table.new_table()
        self.game = self.table.game
        self.execute = self.table.execute
        self.execute("""
            notices = {}
            function printToColor(message, color)
                notices[#notices+1] = {message=message, color=color}
            end
            function kit(seat, name, slug, tracker)
                return {seat=seat, variant={name=name,slug=slug},
                    definition={data={rules={treacheryTracker=tracker}}}}
            end
            function configure(...)
                play.auction.powers = Decks.prepare({...}).powers
            end
            spiceCases(9)
        """)

    def click(self, text, player="White"):
        face = self.game.find("dz:auction:face")
        nodes = ElementTree.fromstring(f"<root>{face.xml}</root>")
        button = next(node for node in nodes.iter("Text") if node.text == text)
        self.game.bidChoice(self.game.Player[player], "-1", button.get("id"))
        self.game.flush()

    def test_only_the_winner_can_pay_the_emperor_once(self):
        self.execute("""
            configure(kit(1, "House Atreides"), kit(2, "Corrino", "emperor-2-dreamrules"))
            win("White", 3)
        """)
        self.click("Pay Emperor", "Red")
        self.table.balances()
        self.click("Pay Emperor")
        self.table.balances(white=6, red=9)
        self.table.reload()
        self.assertNotIn("Pay Emperor", self.game.find("dz:auction:face").xml)
        self.click("Take")
        self.table.balances(white=6, red=9)

    def test_emperor_pays_the_bank_on_legacy_saves(self):
        self.execute("""
            play.order = {{seat=1,name="Emperor"}, {seat=2,name="Other"}}
            play.auction.powers = nil
            win("White")
        """)
        self.click("Pay bank")
        self.table.balances(white=6, bank=23)

    def test_no_emperor_means_the_bank(self):
        self.game.win("White")
        self.click("Pay bank")
        self.table.balances(white=6, bank=23)

    def test_collector_who_leaves_between_render_and_click_never_redirects_payment(self):
        self.execute("""
            configure(kit(1, "Other"), kit(2, "Emperor"))
            win("White")
            find("dz:faction:2").held_by_color = "Red"
        """)
        self.click("Pay Emperor")
        self.table.balances()
        self.assertIsNone(self.game.play.auction.payment)
        self.assertNotIn("Pay bank", self.game.find("dz:auction:face").xml)

    def test_missing_held_duplicate_or_ambiguous_collector_never_pays_the_bank(self):
        self.execute("""
            configure(kit(1, "Emperor"),kit(2, "The Emperor"))
            win("White")
            assert(not powers.payment(play,play.bidder))
            configure(kit(1, "Other"),kit(2, "Emperor"))
            local crest = find("dz:faction:2")
            crest.held_by_color = "White"
            assert(not powers.payment(play,play.bidder))
            crest.held_by_color = nil
            local copy = spawnObjectData({data={Name="Custom_Tile",GMNotes="dz:faction:2"}})
            assert(not powers.payment(play,play.bidder))
            copy.destruct()
            local label, spot = powers.payment(play,play.bidder)
            assert(label == "Pay Emperor" and spot.x == crest.getPosition().x)
            crest.destruct()
            assert(not powers.payment(play,play.bidder))
        """)
        self.table.balances()

    def test_private_reminders_are_once_per_lot_and_survive_reload(self):
        self.execute("""
            configure(kit(1, "Custom tracker", nil, true), kit(2,"House Harkonnen"))
            lot.setName("Secret face")
            waiting = card(-21.36)
            powers.hint(play,play.bidder)
            powers.hint(play,play.bidder)
        """)
        self.table.reload()
        self.game.win("Red")
        self.table.reload()
        self.assertEqual(len(self.game.notices), 2)
        self.assertEqual(self.game.notices[1].color, "White")
        self.assertIn("Peek", self.game.notices[1].message)
        self.assertNotIn("Secret face", self.game.notices[1].message)
        self.assertEqual(self.game.notices[2].color, "Red")
        self.assertIn("bonus", self.game.notices[2].message)
        self.assertEqual(len(self.game.calls), 0)
        self.game.hammer("Red")
        self.assertEqual(len(self.game.calls), 1)
        self.assertEqual(len(self.game.notices), 3)
        self.assertEqual(self.game.notices[3].color, "White")

    def test_no_reminder_after_a_peek_or_for_disabled_tracker(self):
        self.execute("""
            configure(kit(1, "Atreides", "atreides", false), kit(2, "Other", nil, true))
            onObjectPeek(lot,"Red")
            powers.hint(play,play.bidder)
        """)
        self.assertEqual(len(self.game.notices), 0)


if __name__ == "__main__":
    unittest.main()
