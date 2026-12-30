"""Check revival claims when a transfer stalls or a player moves casualties by hand."""

import json
import unittest
from importlib import import_module


revival = import_module("test-revival")


class RevivalClaimTest(revival.RevivalTable):
    def test_blocked_reserve_leaves_claim_available(self):
        g = self.start()
        g.stock(1, 1).setLock(True)
        self.take()
        self.assert_status("Pending")
        self.assertEqual(self.quantity(), 2)
        g.stock(1, 1).setLock(False)
        self.take()
        self.assertEqual(self.quantity(), 4)

    def test_manual_withdrawal_survives_a_failed_automatic_split(self):
        g = self.start()
        leader = g.casualty(1, "leader")
        g.find("dz:revival:coin").click("White")
        g.onObjectPickUp("White", leader)
        leader.setPosition(self.lua.table(5, 1, -7))
        g.onObjectDrop("White", leader)
        g.stock(1, 1).setLock(True)
        g.flush()
        self.assert_status("Taken")
        g.stock(1, 1).setLock(False)
        count = self.quantity()
        self.take()
        self.assertEqual(self.quantity(), count)

    def test_load_mid_split_requires_manual_verification(self):
        g = self.start()
        g.find("dz:revival:coin").click("White")
        self.assert_status("Moving")
        crest = g.find("dz:order:1")
        for label in ("Pass", "Mark as revived"):
            if crest.menu[label]:
                crest.menu[label]("White")
        self.assert_status("Moving")
        self.reload()
        self.assert_status("Check")
        g.find("dz:revival:coin").menu["Revive one troop"]("White")
        self.take()
        self.assertEqual(self.quantity(), 2)
        crest = g.find("dz:order:1")
        if crest.menu["Pass"]:
            crest.menu["Pass"]("White")
        self.assert_status("Check")
        crest.menu["Mark as revived"]("White")
        self.assert_status("Taken")
        self.take()
        self.assertEqual(self.quantity(), 2)

    def test_hidden_bag_blocks_revival_before_and_during_a_split(self):
        for kind in ("Hand", "FogOfWar"):
            with self.subTest(zone=kind):
                g = self.start()
                bag = g.legacyBag()
                pile = next(o for o in g.getObjects().values() if o.getGMNotes() == "dz:troop:1:1")
                hidden = self.lua.table(self.lua.table(type=kind, getGMNotes=lambda: ""))
                bag.zones = hidden
                self.assertTrue(g.onObjectNumberTyped(pile, "Red", 2))
                self.assertEqual(pile.getQuantity(), 6)
                bag.zones = self.lua.table()
                self.assertTrue(g.onObjectNumberTyped(pile, "Red", 2))
                self.assertEqual(pile.getQuantity(), 4)
                bag.zones = hidden
                g.flush()
                self.assertEqual((pile.getQuantity(), bag.getQuantity()), (6, 0))
                self.assert_status("Pending")

    def test_whole_stack_to_legacy_bag_waits_for_the_last_tile(self):
        for frames, deposited in ((0, 0), (1, 5), (2, 6)):
            with self.subTest(frames=frames):
                g = self.start("6 troops")
                bag = g.legacyBag()
                g.find("dz:revival:coin").click("White")
                g.flush(frames)
                self.assertEqual(bag.getQuantity(), deposited)
                claim = json.loads(g.onSave())["revival"]["claims"]["1"]
                complete = deposited == 6
                self.assertEqual(claim, {"count": 6} if complete else {"pending": True})
                self.assert_status("Taken" if complete else "Moving")
                self.reload()
                self.assert_status("Taken" if complete else "Check")
                self.take()
                self.assertEqual(bag.getQuantity(), deposited)
                remaining = sum(max(1, o.getQuantity()) for o in g.getObjects().values()
                                if o.getGMNotes() == "dz:troop:1:1")
                self.assertEqual(remaining + deposited, 6)

    def test_repair_uses_the_same_claim_and_rejects_stale_clicks(self):
        g = self.start()
        medal = g.find("dz:revival:coin")
        g.find("dz:order:1").destruct()
        medal.destruct()
        g.flush()
        medal.click("White")
        g.flush()
        self.assertEqual(self.quantity(), 2)
        self.take()
        self.assertEqual(self.quantity(), 4)
        g.find("dz:order:2").destruct()
        g.flush()
        self.assert_status("Pending", 2)
        self.assert_status("Taken")

    def clear_tanks(self, *seats):
        tags = {f"dz:troop:{seat}:1" for seat in seats}
        for piece in list(self.g.getObjects().values()):
            if piece.getGMNotes() in tags and piece.getQuantity() == 6:
                piece.destruct()
        self.g.flush()

    def test_empty_bays_count_without_spending_an_allowance(self):
        g = self.start()
        self.assert_progress("0 of 2 done")
        self.clear_tanks(1)
        self.assert_status("Clear")
        self.assertEqual(g.pendingSeats(), "2")
        self.assertEqual(g.find("dz:phase:title").data.Text.Text, "Turn 1 / Revival (1 not ready)")
        self.assert_progress("1 of 2 done")
        self.reload()
        self.assert_status("Clear")
        g.casualty(1, "troop")
        self.assert_status("Pending")
        self.assertEqual(g.pendingSeats(), "1,2")
        self.assertEqual(g.find("dz:phase:title").data.Text.Text, "Turn 1 / Revival (2 not ready)")
        self.assert_progress("0 of 2 done")
        self.take()
        self.assert_status("Taken")
        self.assertEqual(self.quantity(), 3)
        self.clear_tanks(2)
        self.assertEqual(g.pendingSeats(), "")
        self.assertEqual(g.find("dz:phase:title").data.Text.Text, "Turn 1 / Revival (all ready)")
        self.assert_progress("2 of 2 done")
        g.find("dz:phase:2").menu["Next phase"]("White")
        g.flush()
        self.assertEqual(g.play.phaseStep, 2)

    def test_moving_a_leader_only_counts_when_it_leaves_the_tanks(self):
        g = self.start()
        self.clear_tanks(1, 2)
        leader = g.casualty(2, "leader")
        self.assertEqual(g.pendingSeats(), "2")
        for z, status in ((-19, "Pending"), (-13, "Taken")):
            leader.held_by_color = "White"
            g.onObjectPickUp("White", leader)
            g.flush()
            self.assertEqual(g.pendingSeats(), "2")
            leader.held_by_color = ""
            leader.setPosition(self.lua.table(0, 1, z))
            g.onObjectDrop("White", leader)
            g.flush()
            self.assert_status(status, 2)
        self.assertEqual(g.pendingSeats(), "")
        self.reload()
        self.assert_status("Clear")
        self.assert_status("Taken", 2)

    def test_drawing_a_stack_by_hand_credits_its_faction_once(self):
        g = self.start(multiple=True)
        pile = next(o for o in g.getObjects().values()
                    if o.getGMNotes() == "dz:troop:1:2" and o.getQuantity() == 6)
        g.onObjectPickUp("White", pile)
        pile.setPosition(self.lua.table(6, 1, -6))
        g.onObjectDrop("White", pile)
        g.flush()
        self.assert_status("Taken")
        self.assertEqual(g.pendingSeats(), "2")
        g.onObjectNumberTyped(g.find("dz:revival:coin"), "White", 2)
        g.flush()
        self.assertEqual(self.quantity(), 2)
        self.assertEqual(self.quantity(1, 2), 2)

    def test_only_the_standard_phase_shows_the_optional_checklist(self):
        g = self.start(count=16)
        for seat in range(1, 17):
            self.assert_status("Pending", seat)
        self.assertFalse(any(o.type == "3DText" and o.getGMNotes().startswith("dz:revival:")
                             for o in g.getObjects().values()))
        g.find("dz:phase:2").menu["Next phase"]("White")
        g.flush(30)
        self.assertEqual(g.play.phaseStep, 1)
        g.find("dz:phase:2").menu["Next phase"]("White")
        g.flush()
        self.assertEqual(g.play.phaseStep, 2)
        for index in (2, 0):
            g.step(index)
            self.assertTrue(g.find("dz:revival:coin").getLock())
            self.assertFalse(any(o.getGMNotes().startswith("dz:order:") for o in g.getObjects().values()))


if __name__ == "__main__":
    unittest.main()
