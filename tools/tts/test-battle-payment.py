"""Play out battle payments in the compiled TTS save with the table doubles from test.py."""

import json
import subprocess
import unittest
from pathlib import Path
from xml.etree import ElementTree

from lupa.lua52 import LuaRuntime

from test import TABLE, reach_placement, responses, to_python


class BattlePaymentTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

    def load(self, state):
        self.lua.execute(self.save["LuaScript"])
        self.game.onLoad(json.dumps(state))
        self.game.flush()

    def state(self):
        return json.loads(self.game.onSave())

    def battle(self, mode="advanced", free=False):
        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        fixtures = responses()
        fixtures["rulesets/r"]["battleDialing"] = mode
        data = fixtures["factions/" + "a" * 32]["data"]
        data["rules"]["spiceCount"] = 10
        if free:
            data["troops"][0]["faces"][0]["supportCost"] = 0
        game.fetch = lambda key: json.dumps(fixtures[key])
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE)
        for obj in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=obj), recursive=True))
        picks = [dict(id=letter * 32, seat=i, ready=False) for i, letter in enumerate("ab", 1)]
        self.load(dict(stage="swap", count=2, rule="kiss", picks=picks))
        game.Player.Red.seated = True
        game.Player.Red.steam_id = "guest"
        game.onPlayerChangeColor("Red")
        game.flip(game.find("dz:swap:crest:1"))
        game.rotate(game.find("dz:swap:crest:2"), 0, True, "Red")
        game.flip(game.find("dz:swap:start"))
        reach_placement(game)
        play = self.state()
        play.pop("opening")
        play["phaseStep"] = next(i for i, phase in enumerate(play["phases"]) if phase["id"] == "battle")
        self.load(play)
        self.wheel = game.find("dz:wheel:White:" + mode)
        self.station = self.wheel.getPosition()
        self.crest = game.find("dz:faction:1")
        self.purse = game.find("dz:purse:1")
        self.bank = game.find("dz:bank")
        self.private = next(o for o in game.getObjects().values()
                            if o.getGMNotes() == "dz:private" and o.data.FogColor == "White")
        self.wheel.setPosition(lua.table(0, 0.9, 0))
        self.wheel.setRotation(lua.table(0, 0, 0))
        return game

    def at_stations(self):
        self.wheel.setPosition(self.lua.table(self.station.x, self.station.y, self.station.z))
        for zone in self.game.getObjects().values():
            if zone.getGMNotes() == "dz:private":
                mode = self.wheel.getGMNotes().split(":")[-1]
                wheel = self.game.find("dz:wheel:" + zone.data.FogColor + ":" + mode)
                wheel.zones = self.lua.table(zone)

    def plan(self, spend=2):
        self.assertTrue(self.game.onObjectNumberTyped(self.game.find("dz:dial:White:1"), "White", 3))
        if spend:
            self.assertTrue(self.game.onObjectNumberTyped(self.game.find("dz:dial:White:0"), "White", spend))

    def balances(self, paid=0, loose=0):
        self.assertEqual(self.purse.getQuantity(), 10 - paid - loose)
        self.assertEqual(self.bank.deposits, paid)
        self.assertEqual(len(self.bank.data.ContainedObjects), 1)
        self.assertEqual(self.game.find("dz:purse:2").getQuantity(), 3)

    def check_reveal(self, paid=False):
        self.assertNotIn("visibility=", self.wheel.xml)
        self.assertIn(">6<", self.wheel.xml)
        self.assertIn(">+3½<", self.wheel.xml)
        self.assertIn(">Paid 2<" if paid else ">2<", self.wheel.xml)
        self.assertIn("Paid 2 spice" if paid else "2 spice", self.wheel.data.Description)

    def check_manual_settlement(self):
        self.assertNotIn("Paid", self.wheel.xml)
        self.assertIn("the bank", self.wheel.data.Description)
        self.assertIn("by hand", self.wheel.data.Description)

    def test_adjusted_strength_discloses_cost_but_only_crest_pays_once(self):
        game = self.battle()
        self.plan()
        game.onObjectNumberTyped(self.wheel, "White", 6)
        labels = ElementTree.fromstring(f"<root>{self.wheel.xml}</root>")
        self.assertIn(">2<", self.wheel.xml)
        self.assertIn(">6<", self.wheel.xml)
        for label in labels:
            self.assertEqual(label.get("visibility"), "White")
        self.assertNotIn("2 spice", self.wheel.data.Nickname)
        self.assertNotIn("2 spice", self.wheel.data.Description)
        game.dropOn(self.crest, self.wheel)
        game.flip(self.wheel, 5)
        game.dropOn(self.crest, self.wheel)
        self.balances()
        self.check_reveal()
        self.wheel.UI.setXml("")
        self.load(self.state())
        self.check_reveal()
        self.balances()
        game.dropOn(self.crest, self.wheel, "White", 0)
        game.dropOn(self.crest, self.wheel)
        self.balances(2)
        self.wheel.UI.setXml("")
        self.load(self.state())
        self.check_reveal(paid=True)
        game.dropOn(self.crest, self.wheel)
        self.balances(2)
        game.flip(self.wheel)
        self.plan(1)
        game.flip(self.wheel)
        game.dropOn(self.crest, self.wheel)
        self.balances(3)

    def test_a_helper_pays_the_revealed_wheel_with_its_own_crest_and_purse(self):
        game = self.battle()
        self.plan()
        game.flip(self.wheel)
        self.assertIn("drop White's crest here to pay 2 spice", self.wheel.data.Description)
        # A crest from the wrong faction cannot pay this wheel.
        game.dropOn(game.find("dz:faction:2"), self.wheel, "White")
        game.dropOn(game.find("dz:faction:2"), self.wheel, "Red")
        self.balances()
        messages = []
        game.printToAll = messages.append
        game.dropOn(self.crest, self.wheel, "Red")
        self.balances(2)
        self.assertIn(">Paid 2<", self.wheel.xml)
        self.assertIn("White paid 2 spice to the bank for battle.", messages)
        game.dropOn(self.crest, self.wheel, "White")
        self.balances(2)

    def test_a_drop_from_an_empty_seat_does_not_trigger_a_payment(self):
        game = self.battle()
        self.plan()
        game.flip(self.wheel)
        game.Player.Red.seated = False
        game.dropOn(self.crest, self.wheel, "Red")
        self.balances()

    def test_typed_order_takes_precedence(self):
        game = self.battle()
        self.plan()
        game.flip(self.wheel)
        self.assertTrue(game.onObjectNumberTyped(self.crest, "White", 1))
        game.dropOn(self.crest, self.wheel)
        self.balances()
        game.dropOn(self.crest, self.wheel)
        self.balances(2)

    def test_another_players_typed_amount_leaves_the_wheel_available(self):
        game = self.battle()
        self.plan()
        game.flip(self.wheel)
        self.assertTrue(game.onObjectNumberTyped(self.crest, "Red", 1))
        game.dropOn(self.crest, self.wheel, "White")
        self.balances(2)
        self.assertIn("Pay 1", self.crest.xml)
        self.assertIn('visibility="Red"', self.crest.xml)

    def test_split_payment_retires_the_offer_immediately(self):
        for target in ("dz:bank", "dz:faction:2"):
            with self.subTest(target=target):
                game = self.battle()
                self.plan()
                game.flip(self.wheel)
                self.assertTrue(game.onObjectNumberTyped(self.crest, "White", 1))
                game.dropOn(self.crest, game.find(target), "White", 0)
                game.dropOn(self.crest, self.wheel)
                self.load(self.state())
                game.dropOn(self.crest, self.wheel)
                self.assertEqual(self.purse.getQuantity(), 9)
                self.assertEqual(self.bank.deposits, int(target == "dz:bank"))
                self.assertEqual(game.find("dz:purse:2").getQuantity(), 3)
                stacks = [o for o in game.getObjects().values() if (o.memo or "").startswith("dz:payment:")]
                self.assertEqual(len(stacks), int(target == "dz:faction:2"))
                self.assertNotIn("drop White's crest", self.wheel.data.Description)
                self.assertIn("by hand", self.wheel.data.Description)
                self.assertNotEqual(self.crest.getPosition().z, self.wheel.getPosition().z)

    def test_lost_delivery_callback_allows_reset_but_no_retry(self):
        game = self.battle()
        self.plan()
        game.flip(self.wheel)
        take = self.purse.takeObject
        delayed = []

        def drop_callback(params):
            callback = params.callback_function
            params.callback_function = None
            coin = take(params)
            delayed.append(lambda: callback(coin))
            return coin

        self.purse.takeObject = drop_callback
        game.dropOn(self.crest, self.wheel, "White", 5)
        game.rotate(self.wheel, 0, True, "Red", 1)
        self.assertIn("Moving spice", self.wheel.data.Description)
        game.flush()
        self.check_manual_settlement()
        game.dropOn(self.crest, self.wheel)
        self.balances(loose=2)
        game.flip(self.wheel)
        self.assertEqual(self.wheel.xml, "")
        for callback in delayed:
            callback()
        self.balances(loose=2)

    def test_delayed_reveal_cannot_arm_a_later_battle(self):
        for leave_first in (True, False):
            with self.subTest(leave_first=leave_first):
                game = self.battle()
                self.plan()
                step = self.state()["phaseStep"]
                battle = game.find(f"dz:phase:{step + 1}")
                if leave_first:
                    battle.menu["Next phase"]("White")
                    game.flush()
                game.flip(self.wheel, 1)
                if not leave_first:
                    battle.menu["Next phase"]("White")
                    game.flush(22)
                self.assertEqual(self.state()["phaseStep"], step + 1)
                game.find(f"dz:phase:{step + 2}").menu["Previous phase"]("White")
                game.flush(1)
                self.assertEqual(self.state()["phaseStep"], step)
                self.assertTrue(self.state()["wheels"]["White"]["opening"])
                game.discardCallbacks()
                self.load(self.state())
                self.assertTrue(self.state()["wheels"]["White"]["revealed"])
                game.dropOn(self.crest, self.wheel)
                self.balances()

    def test_seal_hides_the_price_until_both_wheels_open(self):
        game = self.battle()
        self.plan()
        other = game.find("dz:wheel:Red:advanced")
        other.setPosition(self.lua.table(5, 0.9, 0))
        game.flip(self.wheel)
        self.assertIn(">SEALED<", self.wheel.xml)
        self.assertNotIn(">2<", self.wheel.xml)
        self.assertNotIn("2 spice", self.wheel.data.Description)
        game.dropOn(self.crest, self.wheel)
        self.balances()
        game.rotate(other, 0, True, "Red")
        self.assertIn(">2<", self.wheel.xml)
        game.dropOn(self.crest, self.wheel)
        self.balances(2)

    def test_reload_during_transfer_never_retries(self):
        game = self.battle()
        self.plan()
        game.flip(self.wheel)
        game.dropOn(self.crest, self.wheel, "White", 0)
        self.balances(loose=2)
        game.discardCallbacks()
        self.load(self.state())
        game.dropOn(self.crest, self.wheel)
        self.balances(loose=2)
        self.check_manual_settlement()

    def test_partial_delivery_to_a_legacy_finite_bank_leaves_the_balance_to_players(self):
        game = self.battle()
        data = to_python(self.bank.data)
        data["Name"] = "Custom_Model_Bag"
        data["CustomMesh"]["TypeIndex"] = 6
        data["Bag"] = {"Order": 1}
        data["ContainedObjects"] = [to_python(self.bank.data.ContainedObjects[1]) for _ in range(100)]
        self.bank.destruct()
        self.bank = game.spawnObjectData(self.lua.table_from({"data": data}, recursive=True))
        self.load(self.state())
        self.plan()
        game.flip(self.wheel)
        deposit = self.bank.putObject
        self.bank.putObject = lambda coin: deposit(coin) if self.bank.getQuantity() == 100 else None
        game.dropOn(self.crest, self.wheel)
        self.bank.putObject = deposit
        self.assertEqual((self.purse.getQuantity(), self.bank.getQuantity()), (9, 101))
        game.dropOn(self.crest, self.wheel)
        self.assertEqual((self.purse.getQuantity(), self.bank.getQuantity()), (9, 101))
        self.assertEqual(game.find("dz:purse:2").getQuantity(), 3)
        self.check_manual_settlement()

    def test_returning_to_battle_cannot_reopen_an_old_payment(self):
        game = self.battle()
        self.plan()
        game.flip(self.wheel)
        step = self.state()["phaseStep"]
        battle = game.find(f"dz:phase:{step + 1}")
        battle.menu["Next phase"]("White")
        game.flush()
        self.assertEqual(self.state()["phaseStep"], step + 1)
        game.find(f"dz:phase:{step + 2}").menu["Previous phase"]("White")
        game.flush()
        self.assertEqual(self.state()["phaseStep"], step)
        game.dropOn(self.crest, self.wheel)
        self.balances()

    def test_only_a_public_wheel_and_a_funded_purse_can_pay(self):
        game = self.battle()
        self.plan()
        game.flip(self.wheel)
        self.wheel.held_by_color = "White"
        game.dropOn(self.crest, self.wheel)
        self.wheel.held_by_color = ""
        self.wheel.zones = self.lua.table(self.private)
        game.dropOn(self.crest, self.wheel)
        self.balances()
        self.wheel.zones = self.lua.table()
        loose = [self.purse.takeObject() for _ in range(9)]
        game.dropOn(self.crest, self.wheel)
        self.balances(loose=9)
        self.purse.putObject(loose.pop())
        game.dropOn(self.crest, self.wheel)
        self.balances(2, loose=8)

    def test_physical_spice_already_committed(self):
        game = self.battle()
        self.at_stations()
        beacon = game.find("dz:beacon")
        game.onObjectPickUp("White", beacon)
        beacon.setPosition(self.lua.table(0, 1, 0))
        game.onObjectDrop("White", beacon)
        game.flush()
        game.flip(game.find("dz:battle:left"))
        game.dropOn(game.find("dz:faction:2"), game.find("dz:battle:right"), "Red")
        self.plan()
        spice = self.purse.takeObject()
        spice.zones = self.wheel.zones
        guid = spice.getGUID()
        game.dropOn(spice, self.wheel, "White")
        plan = self.state()["plans"]["White"]
        self.assertEqual([(e["guid"], e["kind"]) for e in plan], [(guid, "spice")])
        game.flip(game.find("dz:battle:left"))
        game.rotate(game.find("dz:battle:right"), 0, True, "Red")
        self.assertTrue(self.state()["wheels"]["White"]["revealed"])
        self.assertEqual(spice.getGUID(), guid)
        self.assertFalse(spice.isDestroyed())
        display = game.find("dz:reveal:White:advanced")
        self.assertLess(abs(spice.getPosition().z - display.getPosition().z), 4)
        self.load(self.state())
        game.dropOn(self.crest, display)
        self.balances(loose=1)

    def test_a_helper_can_set_aside_spice_after_reveal_for_manual_payment(self):
        game = self.battle()
        self.plan()
        game.flip(self.wheel)
        # A flip at yaw zero reverses the local X and Y axes.
        self.wheel.positionToWorld = lambda point: self.lua.table(-point[1], 0.9 - point[2], point[3])
        coin = self.purse.takeObject()
        game.dropOn(coin, self.wheel, "Red")
        self.assertNotEqual(coin.getPosition().x, 0)
        game.dropOn(self.crest, self.wheel)
        self.balances(loose=1)

    def test_spice_dropped_during_the_flip_disables_payment(self):
        game = self.battle()
        self.plan()
        game.flip(self.wheel, 1)
        game.dropOn(self.purse.takeObject(), self.wheel, "Red")
        game.dropOn(self.crest, self.wheel)
        self.balances(loose=1)

    def test_loose_spice_stack_on_a_revealed_wheel_disables_payment(self):
        game = self.battle()
        self.plan()
        game.flip(self.wheel)
        stack = game.spawnObjectData(self.lua.table_from(
            {"data": {"Name": "Stack", "Transform": {}, "ContainedObjects": []}}, recursive=True))
        stack.putObject(self.purse.takeObject())
        stack.putObject(self.purse.takeObject())
        game.dropOn(stack, self.wheel)
        game.dropOn(self.crest, self.wheel)
        self.balances(loose=2)
        self.assertIn("by hand", self.wheel.data.Description)

    def test_basic_zero_and_free_plans_cost_nothing(self):
        for mode, free in (("basic", False), ("advanced", False), ("advanced", True), ("gf92", True)):
            with self.subTest(mode=mode, free=free):
                game = self.battle(mode, free)
                self.plan(0)
                game.flip(self.wheel)
                plan = self.state()["wheels"]["White"]
                self.assertTrue(plan["revealed"])
                self.assertEqual(plan["spice"], 0)
                game.dropOn(self.crest, self.wheel)
                self.balances()

    def test_ruleset_decides_the_price(self):
        for mode, spend, price in (("gf92", 2, 2), ("kiss", 0, 1)):
            with self.subTest(mode=mode):
                game = self.battle(mode)
                self.plan(spend)
                game.flip(self.wheel)
                self.balances()
                game.dropOn(self.crest, self.wheel)
                self.balances(price)
                if mode == "gf92":
                    self.assertIn("+1", self.wheel.xml)


if __name__ == "__main__":
    unittest.main()
