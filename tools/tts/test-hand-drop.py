"""Deal a loose treachery card to the owner of the shield where a player drops it."""

import unittest
from importlib import import_module

from compiled_table import fixture_script

payment = import_module("test-battle-payment")


class HandDropTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        payment.BattlePaymentTest.setUpClass()

    def setUp(self):
        self.table = payment.BattlePaymentTest()
        self.table.save = dict(self.table.save)
        self.table.save["LuaScript"] = fixture_script(self.table.save) + """
            function testHandDrop(card, color)
                return Decks.handDrop(card, game.session.state.play, color)
            end
        """
        self.game = self.table.battle()
        self.table.at_stations()
        self.lua = self.table.lua
        self.fog = {o.data.FogColor: o for o in self.game.getObjects().values() if o.getGMNotes() == "dz:private"}
        self.hands = {o.data.FogColor: o for o in self.game.Hands.getHands().values()}
        for color in ("White", "Red"):
            hand = self.hands[color]
            hand.cards = self.lua.table()
            self.game.Player[color].getHandCount = lambda: 1
            self.game.Player[color].getHandObjects = lambda index, hand=hand: hand.cards
        self.card = self.game.find("dz:supply:treachery")
        self.deals = []
        self.card.deal = self.deal

    def over(self, obj, zone):
        p = zone.getPosition()
        obj.setPosition(self.lua.table(p.x, 1, p.z))
        obj.zones = self.lua.table(zone)

    def deal(self, count, color):
        self.assertEqual(count, 1)
        viewers = set(self.card.hiders["dz:hand-drop"].values())
        self.assertNotIn(color, viewers)
        self.assertIn("Grey", viewers)
        self.assertIn("Red" if color == "White" else "White", viewers)
        self.deals.append(color)

    def arrive(self, color):
        hand = self.hands[color]
        self.over(self.card, hand)
        hand.cards[1] = self.card
        self.game.onObjectEnterZone(hand, self.card)

    def test_seated_helper_without_a_faction_can_deal_but_cannot_see_the_card(self):
        self.assertNotIn("Blue", self.fog)
        self.game.Player.Blue.seated = True
        self.over(self.card, self.fog["Red"])
        self.game.onObjectDrop("Blue", self.card)
        self.assertEqual(self.deals, ["Red"])
        self.assertIn("Blue", self.card.hiders["dz:hand-drop"].values())
        self.arrive("Red")
        self.game.flush()
        hidden = self.card.hiders["dz:hand:" + self.hands["Red"].getGUID()]
        self.assertIn("Blue", hidden.values())
        self.assertNotIn("Red", hidden.values())

    def test_a_hand_without_a_faction_is_not_a_valid_recipient(self):
        self.game.Player.Blue.seated = True
        self.game.Player.Blue.getHandCount = lambda: 1
        self.fog["Red"].data.FogColor = "Blue"
        self.over(self.card, self.fog["Red"])
        self.assertFalse(self.game.testHandDrop(self.card, "White"))
        self.assertFalse(self.deals)

    def test_foreign_player_drop_deals_the_same_card_once_in_private(self):
        self.over(self.card, self.fog["Red"])
        # Zone callbacks may lag cursor movement by one frame.
        self.card.zones = self.lua.table()
        self.game.onObjectDrop("White", self.card)
        self.game.onObjectDrop("White", self.card)
        self.game.flush(10)
        self.assertEqual(self.deals, ["Red"])
        self.assertEqual(self.table.state()["handDrops"], {self.card.getGUID(): "Red"})
        self.arrive("Red")
        self.game.flush()
        self.assertIsNone(self.card.hiders["dz:hand-drop"])
        self.assertIn("White", set(self.card.hiders["dz:hand:" + self.hands["Red"].getGUID()].values()))
        self.assertNotIn("handDrops", self.table.state())
        self.game.onObjectDrop("Red", self.card)
        self.assertEqual(self.deals, ["Red"])

    def test_saved_transfer_finishes_without_dealing_again(self):
        self.over(self.card, self.fog["White"])
        self.card.setGMNotes("dz:treachery")
        self.assertTrue(self.game.testHandDrop(self.card, "Red"))
        saved = self.table.state()
        self.game.discardCallbacks()
        self.arrive("White")
        self.table.load(saved)
        self.assertEqual(self.deals, ["White"])
        self.assertNotIn("handDrops", self.table.state())
        self.assertIsNone(self.card.hiders["dz:hand-drop"])

    def test_private_wheel_claims_its_card_before_the_hand(self):
        self.card.zones = self.table.wheel.zones
        self.game.dropOn(self.card, self.table.wheel, "White")
        plan = self.table.state()["plans"]["White"]
        self.assertEqual([entry["guid"] for entry in plan], [self.card.getGUID()])
        self.assertFalse(self.game.testHandDrop(self.card, "White"))
        self.assertFalse(self.deals)

    def test_one_returns_the_original_card_to_the_owner_once(self):
        original = dict(self.card.getScale())
        player, hand = self.game.Player.White, self.hands["White"]
        player.getHandTransform = lambda index: self.lua.table(position=hand.getPosition(), rotation=hand.getRotation())
        self.card.zones = self.table.wheel.zones
        self.game.dropOn(self.card, self.table.wheel, "White")
        for color, number in (("Red", 1), ("White", 2)):
            self.assertTrue(self.game.onObjectNumberTyped(self.card, color, number))
        self.assertFalse(self.deals)
        player.getHandCount = lambda: 0
        self.assertTrue(self.game.onObjectNumberTyped(self.card, "White", 1))
        self.assertTrue(self.table.state()["plans"]["White"])
        player.getHandCount = lambda: 1
        slot = dict(self.card.getPosition())
        self.card.use_hands = False
        self.assertTrue(self.game.onObjectNumberTyped(self.card, "White", 1))
        self.assertEqual(dict(self.card.getPosition()), slot)
        self.assertTrue(self.table.state()["plans"]["White"])
        self.assertNotIn("handDrops", self.table.state())
        self.card.use_hands = True
        for _ in range(2):
            self.assertTrue(self.game.onObjectNumberTyped(self.card, "White", 1))
        self.assertFalse(self.deals)
        self.assertEqual(dict(self.card.getPosition()), dict(hand.getPosition()))
        self.assertIn("Red", set(self.card.hiders["dz:hand-drop"].values()))
        self.assertFalse((self.table.state().get("plans") or {}).get("White"))
        self.assertEqual(dict(self.card.getScale()), original)
        self.arrive("White")
        self.game.flush()
        self.assertNotIn("handDrops", self.table.state())

    def test_unrelated_pieces_and_ineligible_drops_stay_on_the_table(self):
        self.over(self.card, self.fog["Red"])
        for color in (None, "Grey", "Black", "Blue"):
            self.assertFalse(self.game.testHandDrop(self.card, color))
        for tag in ("dz:traitors", "dz:supply:fate", "dz:supply:storm", ""):
            self.card.setGMNotes(tag)
            self.assertFalse(self.game.testHandDrop(self.card, "White"))
        self.card.setGMNotes("dz:treachery")
        for prop, value in (("held_by_color", "White"), ("use_hands", False), ("interactable", False)):
            old = self.card[prop]
            self.card[prop] = value
            self.assertFalse(self.game.testHandDrop(self.card, "White"))
            self.card[prop] = old
        self.card.setLock(True)
        self.assertFalse(self.game.testHandDrop(self.card, "White"))
        self.card.setLock(False)
        self.card.type = "Deck"
        self.assertFalse(self.game.testHandDrop(self.card, "White"))
        self.card.type = "Card"
        self.game.Player.Red.getHandCount = lambda: 0
        self.assertFalse(self.game.testHandDrop(self.card, "White"))
        self.assertFalse(self.deals)

    def test_ambiguous_stale_and_reversed_zones_are_ignored(self):
        self.over(self.card, self.fog["Red"])
        self.fog["Red"].data.FogReverseHiding = True
        self.assertFalse(self.game.testHandDrop(self.card, "White"))
        self.fog["Red"].data.FogReverseHiding = False
        for other in (self.fog["White"], self.hands["Red"]):
            before = other.getPosition()
            center = self.fog["Red"].getPosition()
            other.setPosition(self.lua.table(center.x, before.y, center.z))
            self.assertFalse(self.game.testHandDrop(self.card, "White"))
            other.setPosition(self.lua.table(before.x, before.y, before.z))
        self.card.setPosition(self.lua.table(0, 1, 0))
        self.assertFalse(self.game.testHandDrop(self.card, "White"))
        self.assertFalse(self.deals)

    def test_slow_flight_stays_private_and_a_stranded_card_lands_face_down(self):
        self.over(self.card, self.fog["Red"])
        self.card.setRotation(self.lua.table(0, 0, 0))
        self.assertTrue(self.game.testHandDrop(self.card, "White"))
        self.card.zones = self.lua.table()
        self.card.setPosition(self.lua.table(0, 2, 0))
        self.card.isSmoothMoving = lambda: True
        self.game.flush(140)
        self.assertIn("White", list(self.card.hiders["dz:hand-drop"].values()))
        self.assertTrue(self.game.testHandDrop(self.card, "White"))
        self.card.isSmoothMoving = lambda: False
        self.game.flush()
        self.assertTrue(self.card.is_face_down)
        self.assertIsNone(self.card.hiders["dz:hand-drop"])
        self.assertEqual(self.deals, ["Red"])

    def test_hand_membership_blocks_a_duplicate_while_zone_callbacks_lag(self):
        self.over(self.card, self.fog["Red"])
        self.hands["White"].cards[1] = self.card
        self.assertFalse(self.game.testHandDrop(self.card, "White"))
        self.assertFalse(self.deals)

    def test_failed_native_deal_releases_only_the_transfer_hider(self):
        self.over(self.card, self.fog["Red"])
        self.card.attachInvisibleHider("existing", True, self.lua.table("White"))
        self.card.deal = lambda count, color: False
        self.assertFalse(self.game.testHandDrop(self.card, "White"))
        self.game.flush()
        self.assertNotIn("handDrops", self.table.state())
        self.assertIsNone(self.card.hiders["dz:hand-drop"])
        self.assertEqual(list(self.card.hiders["existing"].values()), ["White"])


if __name__ == "__main__":
    unittest.main()
