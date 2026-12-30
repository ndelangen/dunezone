"""Drop loose spice on the faction crests in the compiled table."""

import unittest
from importlib import import_module
from xml.etree import ElementTree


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

    def phase(self, phase):
        state = self.table.state()
        state["phaseStep"] = next(i for i, row in enumerate(state["phases"]) if row["id"] == phase)
        self.table.load(state)

    def place_plates(self):
        state = self.table.state()
        for data in state.pop("later", []):
            self.game.spawnObjectData(self.lua.table_from({"data": data}, recursive=True))
        self.table.load(state)

    def test_a_guest_can_flip_another_crest_without_cancelling_a_pending_payment(self):
        self.phase("spice-collection")
        self.game.Player.Brown.seated = True
        self.game.onObjectNumberTyped(self.amber, "White", 2)
        self.private.clear()
        self.game.rotate(self.amber, 0, True, "Brown")
        self.assertTrue(self.amber.is_face_down)
        self.assertFalse(self.private)
        self.assertIn("Pay 2", self.amber.xml)
        self.assertIn('rotation="0 180 180"', self.amber.xml)
        self.assertIn('visibility="White"', self.amber.xml)
        self.game.flip(self.amber)
        self.assertTrue(self.amber.is_face_down)
        self.assertFalse(self.amber.xml)
        self.game.flip(self.amber)
        self.assertFalse(self.amber.is_face_down)
        self.assertEqual(self.table.purse.getQuantity(), 10)

    def test_helper_pays_from_the_crest_and_keeps_the_amount_private_until_drop(self):
        self.assertTrue(self.game.onObjectNumberTyped(self.amber, "Red", 4))
        self.assertIn('visibility="Red"', self.amber.xml)
        self.game.dropOn(self.amber, self.blue, "Red")
        self.assertEqual(self.public, ["Amber paid Blue 4 spice."])
        self.assertEqual(self.table.purse.getQuantity(), 6)
        self.assertEqual(self.case.getQuantity(), 3)
        [coins] = self.stacks()
        self.assertEqual(coins.getName(), "Spice from Amber\nTurn 1 · Battle")
        self.assertEqual(coins.getQuantity(), 4)
        self.game.dropOn(coins, self.blue, "White")
        self.assertEqual(self.case.getQuantity(), 7)
        self.assertFalse(self.stacks())
        self.assertEqual(self.public, ["Amber paid Blue 4 spice."])

    def test_helper_can_cancel_or_pay_the_bank_using_the_same_crest(self):
        self.game.onObjectNumberTyped(self.blue, "White", 2)
        self.game.flip(self.blue)
        self.assertFalse(self.blue.is_face_down)
        self.assertFalse(self.blue.xml)
        self.assertEqual(self.case.getQuantity(), 3)
        self.game.onObjectNumberTyped(self.blue, "White", 2)
        self.game.dropOn(self.blue, self.table.bank, "White")
        self.assertEqual(self.case.getQuantity(), 1)
        self.assertEqual(self.table.purse.getQuantity(), 10)
        self.assertEqual(self.public, ["Blue paid the bank 2 spice."])

    def test_another_players_drop_does_not_send_a_private_payment_prompt(self):
        self.game.onObjectNumberTyped(self.amber, "Red", 3)
        self.game.dropOn(self.amber, self.table.bank, "White")
        self.assertIn("Pay 3", self.amber.xml)
        self.assertEqual(self.table.purse.getQuantity(), 10)
        self.assertFalse(self.public)
        self.game.dropOn(self.amber, self.table.bank, "Red")
        self.assertEqual(self.table.purse.getQuantity(), 7)
        self.assertEqual(self.public, ["Amber paid the bank 3 spice."])

    def test_helpers_can_type_cancel_and_send_independently_on_one_crest(self):
        def prompts():
            lines = ElementTree.fromstring(f"<root>{self.amber.xml}</root>")
            return {line.get("visibility"): line.text for line in lines}

        self.game.Player.Orange.seated = True
        self.game.onObjectNumberTyped(self.amber, "Red", 2)
        self.game.onObjectNumberTyped(self.amber, "Orange", 3)
        self.assertEqual(prompts(), {"Red": "Pay 2", "Orange": "Pay 3"})
        self.assertFalse(self.public)
        self.private.clear()
        self.game.rotate(self.amber, 0, True, "Red")
        self.assertFalse(self.amber.is_face_down)
        self.assertEqual(prompts(), {"Orange": "Pay 3"})
        self.assertEqual([color for color, _ in self.private], ["Red"])
        self.game.onObjectNumberTyped(self.amber, "Red", 4)
        self.game.dropOn(self.amber, self.table.bank, "Orange")
        self.assertEqual(prompts(), {"Red": "Pay 4"})
        self.assertEqual(self.table.purse.getQuantity(), 7)
        self.game.dropOn(self.amber, self.table.bank, "Red")
        self.assertFalse(self.amber.xml)
        self.assertEqual(self.table.purse.getQuantity(), 3)
        self.assertEqual(self.public, ["Amber paid the bank 3 spice.", "Amber paid the bank 4 spice."])

    def test_loose_spice_on_another_factions_plate_keeps_the_actual_sender(self):
        self.place_plates()
        self.game.dropOn(self.spice(), self.game.find("dz:bribes:2"))
        [coins] = self.stacks()
        self.assertEqual(coins.getName(), "Spice from Amber\nTurn 1 · Battle")
        self.assertEqual(self.public, ["Amber paid Blue 1 spice."])
        self.assertEqual(self.case.getQuantity(), 3)

    def test_choam_flip_and_typed_claim_both_credit_the_crest(self):
        self.phase("choam-charity")
        self.game.rotate(self.amber, 0, True, "Red")
        self.assertFalse(self.amber.is_face_down)
        self.assertEqual(self.table.purse.getQuantity(), 11)
        self.game.onObjectNumberTyped(self.amber, "Red", 2)
        self.game.flush()
        self.assertEqual(self.table.purse.getQuantity(), 13)
        self.assertEqual(self.case.getQuantity(), 3)
        self.assertFalse(self.stacks())

    def test_collecting_from_the_map_credits_the_crest(self):
        self.phase("spice-collection")
        pile = self.spice(2)
        pile.setPosition(self.lua.table(4, 1, 4))
        self.game.dropOn(self.amber, pile, "Red")
        self.assertEqual(self.table.purse.getQuantity(), 12)
        self.assertEqual(self.case.getQuantity(), 3)

    def test_no_dialog_or_mode_switch_and_helper_collects_for_recipient_after_reload(self):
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
        self.game.flush()
        self.assertEqual(self.case.getQuantity(), 8)
        self.assertEqual(self.table.purse.getQuantity(), 10)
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
        self.place_plates()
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
        self.place_plates()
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
