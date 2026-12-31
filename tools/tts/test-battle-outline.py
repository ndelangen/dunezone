"""Exercise faction highlights on the original treachery cards in the compiled save."""

import unittest
from importlib import import_module


stage = import_module("test-battle-stage")


class BattleOutlineTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        stage.BattleStageTest.setUpClass()

    def setUp(self):
        battle = self.battle = stage.BattleStageTest()
        battle.setUp()
        self.game = battle.game
        self.lua = battle.table.lua
        self.card = self.game.find("dz:supply:treachery")
        self.lua.execute("""
            local card = find("dz:supply:treachery")
            card.highlightOn = function(color) card.highlighted = color end
            card.registerCollisions = function(stay) assert(not stay) card.registered = true end
            card.unregisterCollisions = function() card.registered = false end
        """)
        battle.prepare()
        self.assertFalse(self.card.highlighted)
        self.game.flush()
        self.assertEqual(battle.state()["battle"]["stage"], "revealed")
        self.card.zones = self.lua.table()

    def check_color(self):
        color = self.card.highlighted
        self.assertEqual([round(color[channel]*255) for channel in "rgb"], [0x77, 0x55, 0x22])

    def reload(self):
        saved = self.battle.state()
        self.card.highlightOff()
        self.game.discardCallbacks()
        self.battle.table.load(saved)

    def test_hover_and_pickup_keep_color_until_four_seconds_after_first_contact(self):
        self.check_color()
        self.assertFalse(self.card.registered)
        self.game.onObjectCollisionEnter(self.card)
        self.game.flush(300)
        self.reload()
        self.check_color()
        self.game.onObjectPickUp("White", self.card)
        self.assertTrue(self.card.registered)
        self.game.flush(300)
        self.check_color()
        self.game.onObjectCollisionEnter(self.card)
        self.assertFalse(self.card.registered)
        self.game.flush(120)
        self.game.onObjectCollisionEnter(self.card)
        self.game.flush(119)
        self.check_color()
        self.game.flush(1)
        self.assertFalse(self.card.highlighted)

    def test_resolved_card_keeps_color_until_it_lands_even_after_reload(self):
        self.battle.flip("control")
        self.assertTrue(self.card.registered)
        self.reload()
        self.check_color()
        self.assertTrue(self.card.registered)
        self.game.onObjectCollisionEnter(self.card)
        self.game.flush(120)
        self.assertEqual(self.battle.state()["cardOutlines"][self.card.getGUID()]["left"], 2)
        self.reload()
        self.assertFalse(self.card.highlighted)

    def test_hand_entry_clears_immediately(self):
        self.game.onObjectPickUp("White", self.card)
        self.check_color()
        hand = next(o for o in self.game.getObjects().values() if o.type in ("Hand", "HandTrigger"))
        self.game.onObjectEnterZone(hand, self.card)
        self.assertFalse(self.card.highlighted)
        self.assertFalse(self.card.registered)
        self.reload()
        self.assertFalse(self.card.highlighted)

    def test_fog_zone_clears_the_public_highlight_even_without_a_seat(self):
        self.game.onObjectPickUp("White", self.card)
        self.check_color()
        fog = self.game.spawnObjectData(self.lua.table(data=self.lua.table(Name="FogOfWarTrigger", Transform=self.lua.table())))
        self.game.onObjectEnterZone(fog, self.card)
        self.assertFalse(self.card.highlighted)
        self.assertFalse(self.card.registered)
        self.reload()
        self.assertFalse(self.card.highlighted)

    def test_deck_entry_during_countdown_forgets_the_card(self):
        self.battle.flip("control")
        self.game.onObjectCollisionEnter(self.card)
        deck = self.game.spawnObjectData(self.lua.table(data=self.lua.table(Name="Deck", Transform=self.lua.table())))
        self.game.onObjectEnterContainer(deck, self.card)
        self.assertFalse(self.card.highlighted)
        self.card.highlightOn(self.lua.table(r=1))
        self.game.flush(300)
        self.assertTrue(self.card.highlighted)


if __name__ == "__main__":
    unittest.main()
