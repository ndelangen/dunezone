"""Drop loose spice on the faction crests in the compiled table."""

import unittest
from importlib import import_module


fixture = import_module("test-battle-payment")


class PaymentTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        fixture.BattlePaymentTest.setUpClass()

    def setUp(self):
        self.table = fixture.BattlePaymentTest()
        self.game = self.table.battle()
        self.lua = self.table.lua
        self.amber = self.table.crest
        self.blue = self.game.find("dz:faction:2")
        self.case = self.game.find("dz:purse:2")
        self.game.Player.White.steam_id = "sender"
        self.dialogs, self.public, self.private = {}, [], []
        self.game.printToAll = self.public.append
        self.game.printToColor = lambda text, color: self.private.append((color, text))
        for color in ("White", "Red"):
            def show(title, options, default, callback, sender=color):
                self.assertEqual(list(options.values()), ["Pay", "Bribe"])
                self.dialogs[sender] = (title, callback)
            self.game.Player[color].showOptionsDialog = show

    def spice(self, n=1):
        coin = self.table.bank.takeObject()
        for _ in range(n-1):
            coin.putObject(self.table.bank.takeObject())
        return coin

    def test_only_the_sender_sees_the_dialog_and_pays_the_actual_stack_once(self):
        coins = self.spice(5)
        self.game.turn(self.blue, 15, "Red")
        self.game.dropOn(coins, self.blue)
        self.assertEqual(list(self.dialogs), ["White"])
        title, choose = self.dialogs["White"]
        self.assertEqual(title, "Send 5 spice to Blue")
        self.assertFalse(self.public)
        self.assertEqual(self.case.getQuantity(), 3)
        choose("Pay", 1, "Red")
        self.assertEqual(self.case.getQuantity(), 3)
        choose("Pay", 1, "White")
        choose("Pay", 1, "White")
        self.game.flush()
        self.assertEqual(self.case.getQuantity(), 8)
        self.assertEqual(self.table.purse.getQuantity(), 10)
        self.assertTrue(coins.isDestroyed())
        self.assertEqual(self.public, ["Amber paid Blue 5 spice."])

    def test_simultaneous_choices_and_collecting_the_bribe(self):
        gift, price = self.spice(3), self.spice()
        self.game.dropOn(gift, self.blue)
        self.game.dropOn(price, self.amber, "Red")
        self.dialogs["Red"][1]("Pay", 1, "Red")
        self.dialogs["White"][1]("Bribe", 2, "White")
        self.game.flush()
        self.assertEqual(self.public, ["Blue paid Amber 1 spice.", "Amber bribed Blue with 3 spice."])
        self.assertEqual(self.table.purse.getQuantity(), 11)
        self.assertEqual(self.case.getQuantity(), 3)
        self.assertEqual(gift.getQuantity(), 3)
        self.assertFalse(gift.getLock())
        # This fixture enters battle before setup raises the station labels.
        label = next(data["Transform"] for data in self.table.state()["later"]
                     if data.get("GMNotes") == "dz:receive:2")
        self.assertAlmostEqual(gift.getPosition().x, label["posX"])
        self.assertAlmostEqual(gift.getPosition().z, label["posZ"] + 1.07)
        self.dialogs.clear()
        self.game.dropOn(gift, self.blue, "Red")
        self.assertFalse(self.dialogs)
        self.assertEqual(self.case.getQuantity(), 6)
        self.assertEqual(len(self.public), 2)

    def test_cancel_leaves_the_stack_loose_and_pickup_invalidates_late_ok(self):
        coins = self.spice(2)
        for moving in (coins, self.blue):
            self.game.dropOn(coins, self.blue)
            # Native Cancel sends no callback.
            self.assertFalse(coins.getLock())
            self.assertEqual(coins.getQuantity(), 2)
            self.game.onObjectPickUp("White", moving)
            self.dialogs["White"][1]("Pay", 1, "White")
            self.game.flush()
            self.assertEqual(self.case.getQuantity(), 3)
            self.assertFalse(self.public)

    def test_a_replacement_player_or_reload_cannot_accept_a_previous_offer(self):
        coin = self.spice()
        self.game.dropOn(coin, self.blue)
        self.game.Player.White.steam_id = "replacement"
        self.dialogs["White"][1]("Pay", 1, "White")
        self.game.dropOn(coin, self.blue)
        self.game.onLoad(self.game.onSave())
        self.game.flush()
        self.dialogs["White"][1]("Pay", 1, "White")
        self.assertEqual(self.case.getQuantity(), 3)
        self.assertFalse(coin.isDestroyed())
        self.assertFalse(self.public)

    def test_a_new_drop_or_phase_change_supersedes_an_unanswered_dialog(self):
        first, second = self.spice(), self.spice()
        self.game.dropOn(first, self.blue)
        old = self.dialogs["White"][1]
        self.game.dropOn(second, self.blue)
        old("Pay", 1, "White")
        play = self.table.state()
        self.game.turn(self.game.find(f"dz:phase:{play['phaseStep'] + 1}"), 15)
        self.assertNotEqual(self.table.state()["phaseStep"], play["phaseStep"])
        self.dialogs["White"][1]("Pay", 1, "White")
        self.assertFalse(first.isDestroyed() or second.isDestroyed())
        self.assertEqual(self.case.getQuantity(), 3)
        self.assertFalse(self.public)

    def test_no_transfer_from_a_changed_stack_or_to_a_missing_case(self):
        coins = self.spice(2)
        self.game.dropOn(coins, self.blue)
        coins.putObject(self.spice())
        self.dialogs["White"][1]("Pay", 1, "White")
        self.assertEqual(self.case.getQuantity(), 3)
        self.game.dropOn(coins, self.blue)
        self.case.destruct()
        self.dialogs["White"][1]("Pay", 1, "White")
        self.assertEqual(coins.getQuantity(), 3)
        self.assertEqual(self.private[-1][0], "White")
        self.assertFalse(self.public)

    def test_no_offer_for_a_bystander_or_private_crest(self):
        self.game.Player.Orange.seated = True
        coin = self.spice()
        self.game.dropOn(coin, self.blue, "Orange")
        self.blue.zones = self.lua.table(self.table.private)
        self.game.dropOn(coin, self.blue)
        self.assertFalse(self.dialogs)
        self.assertFalse(coin.isDestroyed())
        self.assertFalse(self.public)

    def test_log_only_successful_deposits(self):
        coins = self.spice(3)
        self.game.dropOn(coins, self.blue)
        put = self.case.putObject
        self.case.putObject = lambda piece: put(piece) if self.case.getQuantity() < 5 else None
        self.dialogs["White"][1]("Pay", 1, "White")
        self.game.flush()
        self.assertEqual(self.case.getQuantity(), 5)
        self.assertEqual(self.public, ["Amber paid Blue 2 spice."])
        self.assertIn("2 of 3", self.private[-1][1])
        self.assertEqual(self.private[-1][0], "White")


if __name__ == "__main__":
    unittest.main()
