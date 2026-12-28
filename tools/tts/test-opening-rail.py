"""Use the native deal controls and move cards between hands, shields and the table."""

import unittest
from importlib import import_module

cards = import_module("test-opening-cards")


class OpeningRailTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cards.OpeningCardsTest.setUpClass()
        cls.script = cards.OpeningCardsTest.script + """
            function rail()
                for i=3,16 do seats[i] = "Guest" .. i end
                play.order = {
                    {seat=1, name="West", token="/published/cards/one/face.jpg", color="#882233"},
                    {seat=2, name="East", token="/published/cards/two/face.jpg", color="#332288"}
                }
                Player.Red.seated = true
                OpeningRail.show(play, play.opening.steps[play.opening.index])
            end
        """

    def setUp(self):
        cards.OpeningCardsTest.setUp(self)
        self.g.begin(8)
        self.g.rail()

    def press(self, key, color="White", alt=False):
        self.g.openingAction(self.g.find("dz:opening:" + key), color, alt)
        self.g.flush()

    def label(self, seat):
        return self.g.find(f"dz:opening:seat{seat}:count").data.Text.Text

    def test_two_rows_keep_the_center_stack_clear_of_crests_and_the_case(self):
        self.execute("""
            for i=3,16 do
                play.opening.players[i]={seat=i, count=1}
                play.order[i]={seat=i, name="Guest" .. i, token=play.order[1].token, color="#332288"}
            end
        """)
        self.press("reset")
        pile = self.g.find("dz:traitors")
        top = self.g.find("dz:opening:seat4").getPosition().z
        self.assertGreater(pile.getPosition().z - 1.6, top + 1.13)
        self.assertLess(pile.getPosition().z + 1.6, 9 - 1.65)
        self.assertEqual(self.g.find("dz:opening:seat16").getPosition().z, -top)

    def test_guest_click_and_host_deal_skip_existing_hand(self):
        g = self.g
        self.press("seat1", "Red")
        self.press("deal", "Red")
        self.press("reset", "Red")
        self.press("seat2", "Red", True)
        self.assertEqual(len(g.calls), 0)
        self.press("seat2", "Red")
        self.assertEqual(self.label(2), "0 returned\n2 kept")
        self.press("seat2", "Red")
        self.press("deal")
        self.assertEqual(len(g.calls), 2)
        self.assertEqual((len(g.hands.Red), len(g.hands.White)), (2, 2))
        self.assertEqual(self.label(1), "0 returned\n2 kept")
        self.assertFalse(g.find("dz:opening:seat1").interactable)
        self.assertTrue(g.find("dz:opening:seat1").getLock())

    def test_deck_in_hidden_area_and_hand_is_counted_once(self):
        self.press("deal")
        self.execute("""
            one = table.remove(hands.White)
            two = table.remove(hands.White)
            deck = group({one,two})[1]
            shield(deck)
            deck.zones[1].data.FogColor = "White"
            table.insert(hands.White, deck)
            onObjectEnterZone(deck.zones[1], deck)
            flush()
        """)
        self.assertEqual(self.label(1), "0 returned\n2 kept")
        self.execute("table.remove(hands.White); onObjectLeaveZone(deck.zones[1], deck); flush()")
        self.assertEqual(self.label(1), "0 returned\n2 kept")
        self.execute("local z=table.remove(deck.zones); onObjectLeaveZone(z, deck); flush()")
        self.assertEqual(self.label(1), "2 returned\n0 kept")
        self.assertEqual(self.label(2), "0 returned\n2 kept")
        self.press("collect")
        self.press("delete")
        self.assertEqual(self.label(1), "2 returned\n0 kept")
        self.assertEqual(self.g.traits(), (2, 2))

    def test_drop_updates_totals_without_replacing_the_crest(self):
        self.press("deal")
        crest = self.g.find("dz:opening:seat1")
        self.execute("""
            kept = table.remove(hands.White)
            shield(kept)
            kept.zones[1].data.FogColor = "White"
            returned = table.remove(hands.White)
            onObjectEnterZone(kept.zones[1], kept)
            onObjectDrop("White", returned)
            flush()
        """)
        self.assertEqual(self.label(1), "1 returned\n1 kept")
        self.assertEqual(crest.getGUID(), self.g.find("dz:opening:seat1").getGUID())
        self.g.rail()
        self.assertEqual(self.label(1), "1 returned\n1 kept")

    def test_another_players_withdrawal_does_not_block_the_count(self):
        self.press("deal")
        self.execute("""
            play.ring = {1, 10}
            local card = hands.White[1]
            card.held_by_color = "White"
            onObjectPickUp("White", card)
            table.remove(hands.White, 1)
            onObjectDrop("Red", table.remove(hands.Red))
            flush()
        """)
        self.assertEqual(self.label(1), "0 returned\n2 kept")
        self.assertEqual(self.label(2), "1 returned\n1 kept")

    def test_deferred_hand_event_cannot_overwrite_treachery_counts(self):
        self.press("deal")
        self.execute("""
            onObjectLeaveZone(left.zones[1], table.remove(hands.White))
            play.opening.index=2
            rail()
            flush()
        """)
        self.assertEqual(self.label(1), "2")
        self.assertEqual(self.label(2), "1")
        self.press("treachery")
        self.assertEqual(self.label(1), "Dealt")
        self.assertEqual(self.label(2), "Dealt")


if __name__ == "__main__":
    unittest.main()
