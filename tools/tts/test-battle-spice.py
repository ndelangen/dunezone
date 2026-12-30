"""Private battle plans draw their support from the player's actual spice case."""

import unittest
from importlib import import_module
from unittest.mock import patch


payment = import_module("test-battle-payment")


class BattleSpiceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        payment.BattlePaymentTest.setUpClass()

    def station(self, mode="advanced", cost=1):
        table = self.table = payment.BattlePaymentTest()
        fixtures = payment.responses()
        troops = fixtures["factions/" + "a" * 32]["data"]["troops"][0]
        troops["count"] = 20
        troops["faces"][0]["supportCost"] = cost
        with patch.object(payment, "responses", return_value=fixtures):
            self.game = table.battle(mode)
        table.at_stations()
        table.purse.zones = table.wheel.zones
        return table

    def type_amount(self, index, amount, color="White"):
        disc = self.game.find("dz:dial:White:" + str(index))
        self.assertTrue(self.game.onObjectNumberTyped(disc, color, amount))

    def check_plan(self, troops, spice):
        self.game.flush()
        dial = self.table.state()["wheels"]["White"]
        self.assertEqual(dial["counts"], [troops])
        self.assertEqual(dial["spice"], spice)
        self.table.balances(loose=spice)
        return dial

    def test_thirteen_troops_can_only_use_the_ten_spice_in_the_case(self):
        table = self.station()
        self.type_amount(1, 13)
        self.type_amount(0, 13)
        dial = self.check_plan(13, 10)
        self.assertEqual(dial["supported"], [10])
        self.assertEqual(dial["strength"], 11.5)
        self.assertNotIn("10 spice", table.wheel.data.Description)
        self.type_amount(0, 1, "Red")
        self.check_plan(13, 10)
        self.type_amount(0, 7)
        self.check_plan(13, 7)
        self.type_amount(1, 3)
        self.check_plan(3, 3)
        self.type_amount(0, 0)
        self.check_plan(3, 0)

    def test_rapid_edits_and_a_reload_return_the_original_coins(self):
        table = self.station()
        for i, coin in enumerate(table.purse.data.ContainedObjects.values()):
            coin.Memo = str(i)
        drawn = []
        take = table.purse.takeObject

        def delay(params):
            coin = take(params)
            coin.spawning = True
            drawn.append(coin)
            return coin

        table.purse.takeObject = delay
        self.type_amount(1, 12)
        for spend in (5, 1, 7, 2, 8):
            self.type_amount(0, spend)
        self.game.flush(1)
        self.assertEqual(len(drawn), 8)
        for coin in drawn:
            self.assertTrue(coin.getLock())
            self.assertFalse(coin.interactable)
            self.assertIn("Red", coin.hidden.values())
            coin.spawning = False
        table.purse.takeObject = take
        self.check_plan(12, 8)
        table.load(table.state())
        self.check_plan(12, 8)
        self.type_amount(0, 10)
        self.check_plan(12, 10)
        self.type_amount(0, 0)
        self.check_plan(12, 0)
        self.assertCountEqual(
            [coin.Memo for coin in table.purse.data.ContainedObjects.values()],
            [str(i) for i in range(10)],
        )

    def test_reload_before_draw_callbacks_does_not_take_the_spice_twice(self):
        table = self.station()
        table.plan(2)
        saved = table.state()
        self.game.discardCallbacks()
        table.load(saved)
        self.check_plan(3, 2)
        self.type_amount(0, 0)
        self.check_plan(3, 0)

    def test_loading_an_unfunded_legacy_plan_cannot_grant_free_support(self):
        table = self.station()
        saved = table.state()
        saved["wheels"] = {
            "White": dict(counts=[13], supported=[13], strength=13, value=13, bonus=0, spice=13)
        }
        table.load(saved)
        draft = table.state().get("wheels", {}).get("White", {})
        reserved = draft.get("spice", 0)
        self.assertLessEqual(reserved, 10)
        self.assertEqual(draft.get("supported", [0]), [reserved])
        table.balances(loose=reserved)
        self.type_amount(1, 13)
        self.type_amount(0, 13)
        self.check_plan(13, 10)

    def test_private_wheel_also_reserves_spice_outside_the_battle_phase(self):
        table = self.station()
        saved = table.state()
        saved["phaseStep"] = next(i for i, phase in enumerate(saved["phases"]) if phase["id"] == "storm")
        table.load(saved)
        table.plan(2)
        self.check_plan(3, 2)

    def test_leaving_battle_returns_the_coins_and_reload_keeps_them_in_the_case(self):
        table = self.station()
        table.plan(2)
        self.check_plan(3, 2)
        step = table.state()["phaseStep"]
        self.game.find(f"dz:phase:{step + 1}").menu["Next phase"]("White")
        self.game.flush()
        self.assertEqual(table.state()["phaseStep"], step + 1)
        table.balances()
        table.load(table.state())
        table.balances()

    def test_interrupted_draw_returns_only_the_new_coins(self):
        table = self.station()
        self.type_amount(1, 8)
        self.type_amount(0, 3)
        self.check_plan(8, 3)
        take = table.purse.takeObject
        table.purse.takeObject = lambda params: take(params) if table.purse.getQuantity() > 5 else None
        self.type_amount(0, 7)
        self.check_plan(8, 3)
        table.purse.takeObject = take
        self.type_amount(0, 7)
        self.check_plan(8, 7)

    def test_cap_uses_the_most_expensive_reachable_amount(self):
        for mode, cost, removed, request, spend in (("advanced", 2, 1, 12, 8), ("gf92", 1, 3, 8, 4)):
            with self.subTest(mode=mode):
                table = self.station(mode, cost)
                for _ in range(removed):
                    table.purse.takeObject()
                self.type_amount(1, 10)
                self.type_amount(0, request)
                self.game.flush()
                dial = table.state()["wheels"]["White"]
                self.assertEqual(dial["counts"], [10])
                self.assertEqual(dial["spice"], spend)
                table.balances(loose=spend + removed)
                if mode == "advanced":
                    self.assertEqual(dial["supported"], [4])
                else:
                    self.assertEqual(dial["bonus"], 2)

    def test_unaffordable_kiss_edit_preserves_the_previous_troops_and_cost(self):
        self.station("kiss")
        self.type_amount(1, 8)
        self.check_plan(8, 6)
        self.type_amount(1, 13)
        self.check_plan(8, 6)
        self.type_amount(1, 2)
        self.check_plan(2, 0)

    def test_support_flips_and_spice_turns_use_the_same_reserve(self):
        self.station()
        troop = self.game.find("dz:dial:White:1")
        spice = self.game.find("dz:dial:White:0")
        self.type_amount(1, 13)
        self.type_amount(0, 9)
        self.game.flip(troop)
        self.assertTrue(self.check_plan(13, 10)["manual"])
        self.game.flip(troop)
        self.check_plan(13, 10)
        self.game.turn(spice, -15)
        self.check_plan(13, 9)
        self.game.turn(spice, 15)
        self.check_plan(13, 10)

    def test_manual_spice_releases_the_reservation_and_keeps_payment_manual(self):
        table = self.station()
        table.plan(2)
        self.check_plan(3, 2)
        coin = table.purse.takeObject()
        coin.zones = table.wheel.zones
        self.game.dropOn(coin, table.wheel)
        table.balances(loose=1)
        self.assertEqual(table.state()["wheels"]["White"]["spice"], 1)
        self.type_amount(0, 3)
        self.game.flush()
        table.balances(loose=1)
        self.assertEqual(table.state()["wheels"]["White"]["spice"], 1)
        self.assertEqual(table.state()["plans"]["White"][0]["guid"], coin.getGUID())


if __name__ == "__main__":
    unittest.main()
