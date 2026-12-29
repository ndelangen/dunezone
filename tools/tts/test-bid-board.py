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
        self.click("-1")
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

    def test_private_plan_edits_leave_the_public_hand_count_unchanged(self):
        self.table.execute("""
            weapon = card(30, "dz:treachery")
            weapon.setName("Secret weapon")
            receive(weapon, "White")
            flush()
        """)
        before = self.words()
        self.assertIn("1/2", before)
        # TTS can still report the card in hand on the frame it reaches the wheel.
        self.table.execute("""
            play.plans = {White={
                {kind="card", guid=weapon.getGUID()},
                {kind="card", guid=card(30, "dz:supply:fate").getGUID()}
            }}
            Decks.handChange({type="Hand"}, weapon, play)
            flush()
        """)
        self.assertEqual(self.words(), before)
        self.table.execute("""
            table.remove(hands.White)
            Decks.handChange({type="Hand"}, weapon, play)
            flush()
        """)
        self.assertEqual(self.words(), before)
        self.assertNotIn("Secret weapon", self.anchor.xml)
        self.assertNotIn(self.game.weapon.getGUID(), self.words())

    def test_dragging_a_card_out_of_a_full_hand_does_not_open_a_slot(self):
        self.table.execute("""
            local hand = spawnObjectData({data={Name="HandTrigger", FogColor="White"}})
            receive(card(30), "White")
            receive(card(30), "White")
            flush()
            weapon = table.remove(hands.White)
            weapon.held_by_color = "White"
            onObjectLeaveZone(hand, weapon)
            flush()
        """)
        self.assertIn("2/2", self.words())
        self.assertIn("Full", self.words())

    def test_a_lifted_plan_card_counts_until_public_drop(self):
        self.table.execute("""
            weapon = card(30)
            play.plans = {White={{kind="card", guid=weapon.getGUID()}}}
            receive(card(30), "White")
            flush()
            weapon.held_by_color = "White"
            onObjectPickUp("White", weapon)
            assert(not play.plans.White)
            onObjectPeek(lot, "Red")
            flush()
        """)
        self.assertIn("Seen", self.words())
        self.assertIn("2/2", self.words())
        self.table.execute("""
            weapon.held_by_color = nil
            onObjectDrop("White", weapon)
            flush()
        """)
        self.assertIn("1/2", self.words())
        self.assertNotIn("Full", self.words())

    def test_private_plan_fills_the_last_slot_and_skips_the_bidder(self):
        self.table.execute("""
            play.plans = {White={{kind="card", guid=card(30).getGUID()}}}
            receive(card(30), "White")
            flush()
        """)
        self.assertIn("2/2", self.words())
        self.assertIn("Full", self.words())
        self.assertEqual(self.game.find("dz:bay:count").data.Text.Text, "Auto 1")
        self.assertEqual(self.game.play.bidder.turn, 2)

    def test_a_failed_return_from_the_wheel_releases_the_slot(self):
        self.table.execute("""
            enableClock()
            weapon = card(30)
            play.plans = {White={{kind="card", guid=weapon.getGUID()}}}
            receive(card(30), "White")
            Player.White.getHandTransform = function()
                return {position={x=28, y=1, z=2}, rotation={y=0}}
            end
            flush()
            onObjectNumberTyped(weapon, "White", 1)
            assert(play.handDrops[weapon.getGUID()])
            onObjectPeek(lot, "Red")
            flush(15)
        """)
        self.assertIn("2/2", self.words())
        self.game.flush()
        self.assertIsNone(self.game.play.handDrops)
        self.assertIn("1/2", self.words())
        self.assertNotIn("Full", self.words())

    def test_card_dropped_after_bidding_is_not_carried_into_the_next_auction(self):
        self.table.execute("""
            weapon = card(30)
            play.plans = {White={{kind="card", guid=weapon.getGUID()}}}
            weapon.held_by_color = "White"
            onObjectPickUp("White", weapon)
            play.phases[1].id = "battle"
            Decks.phase(play)
            weapon.held_by_color = nil
            onObjectDrop("White", weapon)
            play.phases[1].id = "bidding"
            receive(card(30), "White")
            flush()
        """)
        self.assertIn("1/2", self.words())
        self.assertNotIn("Full", self.words())

    def test_take_checks_the_private_plan_again_after_winning(self):
        self.table.execute("""
            win("White")
            receive(card(30), "White")
            flush()
            play.plans = {White={{kind="card", guid=card(30).getGUID()}}}
            printToColor = function(text, color) refusal, recipient = text, color end
        """)
        self.click("Take")
        self.assertEqual(len(self.game.calls), 0)
        self.assertEqual(self.game.recipient, "White")
        self.assertEqual(self.game.refusal, "Check the winning hand before taking the card.")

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
