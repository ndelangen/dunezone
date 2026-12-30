"""Exercise the centre bidder and the hand counts beside the reserve slot."""

from importlib import import_module
import unittest
from xml.etree import ElementTree


award = import_module("test-award")
piles = import_module("test-auction-order").PILES


class BidBoardTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        award.AwardTest.setUpClass()

    def setUp(self):
        self.table = award.AwardTest()
        self.table.new_table()
        self.game = self.table.game
        self.active_color = self.held_label(1).get("color")

    @property
    def anchor(self):
        return self.game.find("dz:bay:tray:reserve")

    def held_label(self, seat):
        counts = ElementTree.fromstring(f"<root>{self.anchor.xml}</root>")
        return counts.find(f".//Text[@id='bidHeld{seat}']")

    def assert_hand(self, seat, count, inactive=False):
        label = self.held_label(seat)
        self.assertEqual(label.text, str(count))
        self.assertEqual(label.get("color") != self.active_color, inactive)

    def labels(self):
        face = self.game.find("dz:auction:face")
        return ElementTree.fromstring(f"<root>{face.xml}</root>").findall(".//Text")

    def words(self):
        return [label.text for label in self.labels() if label.text]

    def button(self, text):
        label = next(entry for entry in self.labels() if entry.text == text)
        self.assertEqual(label.get("onClick"), "Global/bidChoice")
        return label.get("id")

    def click(self, text, player="White"):
        self.game.bidChoice(self.game.Player[player], "-1", self.button(text))
        self.game.flush()

    def check_bid_label(self, node, targets):
        self.assertRegex(node.get("color"), r"^#[0-9a-fA-F]{6}00$", node.text)
        if node.get("onClick") == "Global/bidChoice":
            self.assertEqual(node.get("raycastTarget"), "true")
            self.assertTrue(node.get("id"))
            targets[node.text] = node.get("id")

    def check_bid_targets(self, *expected):
        face = self.game.find("dz:auction:face")
        root = ElementTree.fromstring(f"<root>{face.xml}</root>")
        artwork = False
        targets = {}
        for node in root:
            if node.tag == "Image" and node.get("image", "").startswith("dzBid"):
                self.assertEqual(node.get("raycastTarget"), "false")
                artwork = True
            elif node.tag == "Text" and artwork:
                self.check_bid_label(node, targets)
                artwork = False
        self.assertLessEqual(set(expected), targets.keys(), targets)
        self.assertEqual(len(set(targets.values())), len(targets))

    def test_artwork_hides_native_text_but_keeps_click_targets(self):
        self.check_bid_targets("Bid", "+", "Pass", "Options")
        self.click("+")
        self.check_bid_targets("1", "-", "+", "Confirm", "Options")
        self.click("Confirm")
        self.click("Pass", "Red")
        self.check_bid_targets("Pay", "Take", "Options")

    def stage_draw(self):
        self.table.execute(piles)
        self.game.pack("treachery", 6, 100000)
        self.game.Decks.phase(self.game.play)
        self.game.flush()
        self.assertIn("Lay out cards", self.words())
        self.assertIsNone(self.game.at("current"))

    def assert_one_lot(self, mode="Auto"):
        self.assertIn(mode, self.words())
        self.assertIn("1", self.words())
        self.click("Lay out cards")
        self.assertEqual(self.game.at("treachery").getQuantity(), 5)
        self.assertIsNone(self.game.at("waiting"))
        self.assertEqual(self.game.at("current").getGUID(), "100001")
        self.click("Start bidding")

    def test_a_guest_can_override_the_count_and_auto_rechecks_available_hands(self):
        self.stage_draw()
        self.click("+", "Red")
        self.assertIn("Cards", self.words())
        self.assertEqual(self.game.play.auction.count, 3)
        self.click("-")
        self.table.execute('receive(card(30), "White") receive(card(30), "White") flush()')
        self.assertEqual(self.game.play.auction.count, 2)
        stale = self.button("Lay out cards")
        self.click("Auto")
        self.game.bidChoice(self.game.Player.White, "-1", stale)
        self.game.flush()
        self.assertIsNone(self.game.at("current"))
        self.assert_one_lot()

    def test_helpers_edit_for_the_active_faction_and_deal_to_the_winner(self):
        stale = self.button("Pass")
        self.assertTrue(self.game.setBid("Red", 3))
        self.game.bidChoice(self.game.Player.White, "-1", stale)
        self.assertEqual(self.game.play.bidder.turn, 1)
        self.click("+", "Red")
        self.click("-", "Red")
        self.click("Confirm", "Red")
        self.assertEqual(self.game.play.bidder.turn, 2)
        self.assertEqual(self.game.play.bidder.offers["1"], 3)
        self.click("+", "White")
        self.click("Confirm", "White")
        self.assertEqual(self.game.play.bidder.offers["2"], 4)
        self.assertEqual(self.game.play.auction.history[1].events[1].seat, 1)
        self.assertIn("4", self.words())
        self.assertIn("Blue", self.words())
        self.click("Pass", "Red")
        self.assertEqual(self.game.play.bidder.high, 2)
        self.click("Take", "White")
        self.assertEqual(len(self.game.calls), 1)
        self.assert_hand(1, 0)
        self.assert_hand(2, 1)
        self.assertEqual(self.game.hands.Red[1].getGUID(), self.game.lot.getGUID())

    def test_only_the_player_who_opened_the_amount_dialog_can_submit_it(self):
        self.table.execute("""
            Player.Red.showInputDialog = function(_, _, callback) enter = callback end
            assert(bidClick("Bid", "Red") and enter)
            enter("5", "White")
            assert(play.bidder.amount == 0)
            enter("5", "Red")
            assert(play.bidder.amount == 5 and play.bidder.high == 1)
        """)

    def test_only_treachery_counts_and_the_peeker_are_public(self):
        self.table.execute("""
            receive(card(30, "dz:traitor"), "Red")
            receive(card(30), "Red")
            lot.setName("Secret face")
            flush()
            onObjectPeek(lot, "White")
        """)
        self.assert_hand(1, 0)
        self.assert_hand(2, 1)
        self.assertEqual(list(self.game.play.auction.history[1].peeks.values()), [1])
        self.assertNotIn("Secret face", self.anchor.xml)
        self.assertNotIn("Secret face", self.words())
        self.assertNotIn(self.game.lot.getGUID(), self.words())
        self.table.execute('receive(card(30), "Red") receive(card(30), "Red") flush()')
        self.assert_hand(2, 3, inactive=True)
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
        self.assert_hand(1, 1)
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
        self.assert_hand(1, 1)
        self.table.execute("""
            table.remove(hands.White)
            Decks.handChange({type="Hand"}, weapon, play)
            flush()
        """)
        self.assertEqual(self.words(), before)
        self.assert_hand(1, 1)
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
        self.assert_hand(1, 2, inactive=True)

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
        self.assertEqual(list(self.game.play.auction.history[1].peeks.values()), [2])
        self.assert_hand(1, 2, inactive=True)
        self.table.execute("""
            weapon.held_by_color = nil
            onObjectDrop("White", weapon)
            flush()
        """)
        self.assert_hand(1, 1)

    def test_private_plan_fills_the_last_slot_and_skips_the_bidder(self):
        self.stage_draw()
        self.table.execute("""
            play.plans = {White={{kind="card", guid=card(30).getGUID()}}}
            receive(card(30), "White")
            flush()
        """)
        self.assert_hand(1, 2, inactive=True)
        self.assert_one_lot()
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
        self.assert_hand(1, 2, inactive=True)
        self.game.flush()
        self.assertIsNone(self.game.play.handDrops)
        self.assert_hand(1, 1)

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
        self.assert_hand(1, 1)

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
        self.click("+")
        self.click("Confirm")
        crest = self.game.find("dz:faction:1")
        self.game.flip(crest)
        self.assertTrue(crest.is_face_down)
        self.assert_hand(1, 0, inactive=True)
        self.assertIn("Amber", self.words())
        self.assertIn("1", self.words())
        self.game.flip(crest)
        self.assert_hand(1, 0)
        self.table.execute('receive(card(30), "White") receive(card(30), "White") flush()')
        self.assertTrue(crest.is_face_down)
        self.assert_hand(1, 2, inactive=True)
        self.assertIn("Amber", self.words())
        self.assertIn("1", self.words())

    def test_guests_can_use_fewer_lots_and_disable_the_clock(self):
        self.stage_draw()
        self.assertIn("2", self.words())
        self.assertTrue(self.game.bidOption("Unlimited", "Red"))
        self.assertTrue(self.game.bidOption("One fewer", "Red"))
        self.assert_one_lot("Auto -1")
        self.assertNotIn("No timer", self.words())
        self.assertTrue(self.game.play.auction.untimed)
        current = self.game.play.bidder.turn
        self.assertIsNotNone(current)
        self.table.reload()
        self.assertNotIn("No timer", self.words())
        self.assertTrue(self.game.play.auction.untimed)
        self.game.Decks.tick(self.game.play, 35)
        self.assertEqual(self.game.play.bidder.turn, current)
        self.assertTrue(self.game.bidOption("30 seconds"))
        self.assertFalse(self.game.play.auction.untimed)
        self.assertTrue(self.game.bidOption("Auto"))
        self.assertNotIn("30s", self.words())
        self.assertNotIn("No timer", self.words())
        self.assertEqual(self.game.find("dz:auction:timer1").getPosition().y, self.game.find("dz:auction:clock").getPosition().y)
        self.assertIsNone(self.game.play.auction.fewer)
        self.assertIsNone(self.game.play.auction.count)

    def test_manual_picker_keeps_hand_counts_and_starts_the_selected_faction(self):
        self.click("+")
        self.assertTrue(self.game.bidOption("Manual"))
        self.assert_hand(1, 0)
        self.assertIn("Global/bidHistory", self.anchor.xml)
        self.assertIsNone(self.game.play.bidder)
        self.assertIn("Start bid at", self.words())
        for label in ("+", "Confirm", "Pass", "Lay out cards", "Start bidding"):
            self.assertIsNone(self.game.bidButton(label))
        self.assertTrue(self.game.clickOpener("Blue", "Red"))
        self.assertEqual((self.game.play.bidder.turn, self.game.play.bidder.amount), (2, 0))
        self.click("+", "Red")
        self.click("Confirm", "Red")
        self.click("Pass", "White")
        self.assertIn("Pay", self.words())
        self.assertNotIn("Take", self.words())
        self.assert_hand(2, 0)


if __name__ == "__main__":
    unittest.main()
