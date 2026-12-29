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
        self.public, self.private = [], []
        self.game.printToAll = self.public.append
        self.game.printToColor = lambda text, color: self.private.append((color, text))
        self.game.Player.White.showOptionsDialog = lambda *_: self.fail("Unexpected payment dialog")

    def spice(self, n=1):
        coin = self.table.bank.takeObject()
        for _ in range(n-1):
            coin.putObject(self.table.bank.takeObject())
        return coin

    def stacks(self):
        return [o for o in self.game.getObjects().values() if (o.memo or "").startswith("dz:payment:")]

    def test_no_dialog_or_mode_switch_and_recipient_collects_after_reload(self):
        coins = self.spice(5)
        self.game.turn(self.blue, 15, "Red")
        self.game.dropOn(coins, self.blue)
        self.assertEqual(self.case.getQuantity(), 3)
        self.assertEqual(coins.getQuantity(), 5)
        self.assertEqual(coins.getName(), "Spice from Amber\nTurn 1 · Battle")
        self.assertFalse(coins.getLock())
        self.assertEqual(self.public, ["Amber paid Blue 5 spice."])
        self.assertEqual(self.table.purse.getQuantity(), 10)
        state = self.table.state()
        state["phaseStep"] += 1
        coins.clearContextMenu()
        self.table.load(state)
        self.assertEqual(coins.getName(), "Spice from Amber\nTurn 1 · Battle")
        collect = coins.menu["Collect spice"]
        collect("White")
        self.assertEqual(self.case.getQuantity(), 3)
        collect("Red")
        collect("Red")
        self.game.flush()
        self.assertEqual(self.case.getQuantity(), 8)
        self.assertTrue(coins.isDestroyed())
        self.assertFalse(self.stacks())
        self.assertEqual(self.public, ["Amber paid Blue 5 spice."])
        for coin in self.case.getData().ContainedObjects.values():
            self.assertEqual(coin.Nickname, "Spice")

    def plates(self):
        return [o for o in self.game.getObjects().values() if o.getGMNotes().startswith("dz:spicePlate:2:")]

    def next_player(self):
        turns = self.game.Turns
        previous = "Red" if turns.turn_color == "Red" else "White"
        current = "White" if previous == "Red" else "Red"
        turns.enable, turns.turn_color = True, current
        self.game.onPlayerTurn(self.game.Player[current], self.game.Player[previous])

    def test_concurrent_draws_and_a_drop_share_one_pile_but_keep_their_receipts(self):
        for amount in (2, 4):
            self.game.onObjectNumberTyped(self.amber, "White", amount)
            self.game.dropOn(self.amber, self.blue, "White", 0)
        for tile in self.stacks():
            self.game.onObjectLeaveContainer(self.table.purse, tile)
        self.assertEqual(len(self.stacks()), 6)
        self.assertFalse(any(o.interactable for o in self.stacks()))
        self.game.dropOn(self.spice(3), self.blue)
        [pile] = self.stacks()
        self.assertEqual(pile.getQuantity(), 9)
        self.assertTrue(pile.interactable)
        self.assertEqual(self.plates(), [])
        self.assertEqual(self.public, [f"Amber paid Blue {n} spice." for n in (2, 4, 3)])
        self.assertEqual(self.table.purse.getQuantity(), 4)
        self.assertEqual(self.case.getQuantity(), 3)
        self.game.dropOn(pile, self.blue, "Red")
        self.assertEqual(self.case.getQuantity(), 12)

    def test_single_coins_merge_across_reload_and_collection_closes_the_payment(self):
        for _ in range(3):
            self.game.dropOn(self.spice(), self.blue)
        [stack] = self.stacks()
        memo = stack.memo
        self.assertEqual(stack.getQuantity(), 3)
        stack.removeTag(memo)
        self.table.load(self.table.state())
        self.assertTrue(stack.hasTag(memo))
        self.game.dropOn(self.spice(), self.blue)
        [stack] = self.stacks()
        self.assertEqual(stack.getQuantity(), 4)
        self.assertEqual(stack.memo, memo)
        stack.menu["Collect spice"]("Red")
        self.game.flush()
        self.assertEqual(self.case.getQuantity(), 7)
        self.assertFalse(any(coin.Tags and len(coin.Tags) for coin in self.case.getData().ContainedObjects.values()))
        self.game.dropOn(self.spice(), self.blue)
        [single] = self.stacks()
        self.assertNotEqual(single.memo, memo)
        self.assertLessEqual(single.getQuantity(), 1)
        self.assertFalse(self.plates())

    def test_different_turn_singletons_resist_stacking_then_fill_the_first_gap(self):
        state = self.table.state()
        for data in state.pop("later", []):
            self.game.spawnObjectData(self.lua.table_from({"data": data}, recursive=True))
        self.table.load(state)
        first, second = self.spice(), self.spice()
        self.game.dropOn(first, self.blue)
        self.next_player()
        self.game.dropOn(second, self.blue)
        self.assertEqual(first.getName(), second.getName())
        self.assertNotEqual(first.memo, second.memo)
        self.assertIsNone(first.putObject(second))
        [plate] = self.plates()
        self.assertFalse(plate.interactable)
        self.assertTrue(plate.getLock())
        [point] = plate.getSnapPoints().values()
        self.assertTrue(point.rotation_snap)
        self.assertEqual(point.rotation[2], 180)
        self.assertTrue(second.hasTag(point.tags[1]))
        self.assertFalse(first.hasTag(point.tags[1]))
        self.assertAlmostEqual(plate.getPosition().x, second.getPosition().x)
        self.assertAlmostEqual(plate.getPosition().z, second.getPosition().z)
        self.table.load(self.table.state())
        self.assertEqual(len(self.plates()), 1)
        first.menu["Collect spice"]("Red")
        self.game.flush()
        self.assertTrue(plate.isDestroyed())
        well = self.game.find("dz:bribes:2")
        [point] = well.getSnapPoints().values()
        self.assertTrue(second.hasTag(point.tags[1]))
        self.assertAlmostEqual(second.getPosition().x, well.getPosition().x)
        self.assertAlmostEqual(second.getPosition().z, well.getPosition().z)
        second.menu["Collect spice"]("Red")
        self.game.flush()
        self.assertFalse(self.plates())
        self.assertFalse(well.isDestroyed())
        self.assertEqual(self.case.getQuantity(), 5)

    def test_displaced_payment_is_pickable_even_if_landing_cannot_be_confirmed(self):
        coin = self.spice()
        self.game.dropOn(coin, self.blue, "White", 0)
        coin.setPosition(self.lua.table(7, 1, 7))
        self.game.flush()
        self.assertTrue(coin.interactable)
        self.assertIn("Check the transfer", self.public[-1])
        coin.menu["Collect spice"]("Red")
        self.game.flush()
        self.assertEqual(self.case.getQuantity(), 4)

    def test_failed_merge_leaves_every_coin_collectible_and_warns_players(self):
        self.game.onObjectNumberTyped(self.amber, "White", 2)
        self.game.dropOn(self.amber, self.blue, "White", 0)
        for coin in self.stacks():
            coin.putObject = lambda _: None
        self.game.flush()
        self.assertIn("Check the transfer", self.public[-1])
        self.assertEqual(len(self.stacks()), 2)
        for coin in self.stacks():
            self.assertTrue(coin.interactable)
            coin.menu["Collect spice"]("Red")
        self.game.flush()
        self.assertEqual(self.case.getQuantity(), 5)
        self.assertEqual(self.table.purse.getQuantity(), 8)

    def test_collecting_or_removing_a_stack_frees_only_its_spot(self):
        coins = [self.spice() for _ in range(7)]
        for coin in coins:
            self.next_player()
            self.game.dropOn(coin, self.blue)
        self.assertEqual(len(self.stacks()), 7)
        self.assertEqual(len(self.plates()), 6)
        self.game.dropOn(self.spice(), self.blue)
        self.assertEqual(len(self.stacks()), 7)
        self.assertEqual(sum(max(1, o.getQuantity()) for o in self.stacks()), 8)
        self.next_player()
        self.game.onObjectNumberTyped(self.amber, "White", 3)
        self.game.dropOn(self.amber, self.blue)
        self.assertEqual(self.table.purse.getQuantity(), 10)
        self.assertIn("Clear a space", self.private[-1][1])
        old = coins[2].getPosition()
        coins[2].setPosition(self.lua.table(7, 1, 7))
        self.game.onObjectNumberTyped(self.amber, "White", 3)
        self.game.dropOn(self.amber, self.blue)
        self.assertEqual(len(self.stacks()), 8)
        landed = next(o for o in self.stacks() if o.getQuantity() == 3)
        self.assertNotEqual(landed.memo, coins[2].memo)
        self.assertAlmostEqual(landed.getPosition().x, old.x)
        self.assertAlmostEqual(landed.getPosition().z, old.z)

    def test_direct_case_drop_clears_the_receipt(self):
        coin = self.spice()
        self.game.dropOn(coin, self.blue)
        tag = coin.memo
        coin.addTag("personal")
        self.assertTrue(self.game.tryObjectEnterContainer(self.case, coin))
        self.assertFalse(coin.hasTag(tag))
        self.assertFalse(coin.hasTag("personal"))
        self.assertEqual(coin.getName(), "Spice")
        self.assertFalse(coin.memo)
        self.assertIsNone(coin.menu["Collect spice"])

    def test_named_and_tagged_spice_resets_for_the_bank_and_case(self):
        for bag in (self.table.bank, self.case):
            for count in (1, 3):
                coin = self.spice(count)
                coin.setName("Side deal")
                coin.setDescription("Agreed last round")
                coin.addTag("personal")
                coin.addTag("old")
                coin.memo = "note"
                self.assertTrue(self.game.tryObjectEnterContainer(bag, coin))
                self.assertFalse(coin.memo)
                self.assertEqual(len(coin.getTags()), 0)
                self.assertEqual(coin.getName(), "Spice")
                self.assertEqual(coin.data.Description, "")

    def test_own_plate_holds_spice_and_own_crest_banks_it(self):
        state = self.table.state()
        for data in state.pop("later", []):
            self.game.spawnObjectData(self.lua.table_from({"data": data}, recursive=True))
        self.table.load(state)
        plate = self.game.find("dz:bribes:1")
        for _ in range(2):
            coin = self.spice()
            self.game.onObjectSpawn(coin)
            self.game.dropOn(coin, plate)
        [pile] = self.stacks()
        self.assertEqual(pile.getQuantity(), 2)
        self.assertEqual(self.table.purse.getQuantity(), 10)
        self.assertFalse(self.public)
        self.assertTrue(pile.use_snap_points)
        [point] = plate.getSnapPoints().values()
        self.assertTrue(point.rotation_snap)
        self.assertEqual(point.rotation[2], 180)
        self.assertTrue(pile.hasTag(point.tags[1]))
        self.game.dropOn(pile, self.amber)
        self.assertEqual(self.table.purse.getQuantity(), 12)
        self.assertFalse(self.stacks())
        [point] = plate.getSnapPoints().values()
        self.assertEqual(point.tags[1], "dz:snap:spice")
        single = self.spice()
        single.setName("Tip")
        single.addTag("foreign")
        self.game.dropOn(single, self.amber)
        self.assertEqual(self.table.purse.getQuantity(), 13)
        self.assertEqual(single.getName(), "Spice")
        self.assertFalse(len(single.getTags()))

    def test_split_tiles_keep_the_menu_for_the_recipient(self):
        stack = self.spice(3)
        self.game.dropOn(stack, self.blue)
        tile = stack.takeObject()
        # TTS copies the source tile's memo onto the newly spawned tile.
        tile.memo = stack.memo
        self.game.onObjectSpawn(tile)
        tile.menu["Collect spice"]("Red")
        self.game.flush()
        self.assertEqual(stack.getQuantity(), 2)
        self.assertEqual(stack.getName(), "Spice from Amber\nTurn 1 · Battle")
        self.assertEqual(self.case.getQuantity(), 4)

    def test_skip_a_moved_hidden_zone(self):
        first = self.spice()
        self.game.dropOn(first, self.blue)
        p = first.getPosition()
        first.setPosition(self.lua.table(7, 1, 7))
        self.table.private.setPosition(self.lua.table(p.x + 0.6, 1, p.z))
        self.table.private.setScale(self.lua.table(1, 3, 1))
        second = self.spice()
        self.game.dropOn(second, self.blue)
        self.assertNotEqual(p.x, second.getPosition().x)

    def test_no_transfer_from_a_bystander_or_to_a_private_or_held_crest(self):
        self.game.Player.Orange.seated = True
        coin = self.spice()
        self.game.dropOn(coin, self.blue, "Orange")
        self.blue.held_by_color = "Red"
        self.game.dropOn(coin, self.blue)
        self.blue.held_by_color = ""
        self.blue.zones = self.lua.table(self.table.private)
        self.game.dropOn(coin, self.blue)
        self.assertFalse(self.stacks())
        self.assertFalse(coin.isDestroyed())
        self.assertFalse(self.public)


if __name__ == "__main__":
    unittest.main()
