"""Track revival claims when troops split, move or leave the Tanks."""

import unittest
from importlib import import_module


reserves = import_module("test-reserves")


class TankRevivalTest(reserves.ReserveTable):
    def test_drag_tracks_the_public_origin_until_the_leader_lands(self):
        g = self.g
        g.fillTanks(2, 0, 1)
        marker = g.revival()
        g.watchTanks()
        leader = g.find("dz:leader:2")
        for destination in (marker, g.reserve("outside")):
            leader.held_by_color = "White"
            g.onObjectPickUp("White", leader)
            leader.setPosition(self.lua.table(2, 3, 21))
            g.flush()
            self.assertTrue(g.occupied()[2])
            self.assertEqual(len(g.exits), 0)
            leader.held_by_color = None
            if destination.getGMNotes() == "outside":
                leader.zones = self.lua.table(g.reserve("dz:private"))
            g.dropOn(leader, destination)
        self.assertEqual(list(g.exits.values()), [2])
        self.assertFalse(g.occupied()[2])
        self.assertTrue(g.occupied()[1])
        self.assertGreater(g.changes, 0)

    def test_container_destination_and_source_control_the_claim(self):
        g = self.g
        g.fillTanks(2, 0, 0)
        g.manualTanks(True)
        a, b = [g.casualty("dz:troop:2:1", n) for n in (3, 4)]
        private, mixed = [g.casualty("dz:troop:1:1", 2) for _ in range(2)]
        private.zones = self.lua.table(g.reserve("dz:private"))
        mixed.data.ContainedObjects = self.lua.table(self.lua.table(GMNotes="dz:troop:2:1"))
        g.revival()
        g.watchTanks()
        self.assertFalse(g.occupied()[1])
        g.onObjectEnterContainer(a, b)
        a.putObject(b)
        g.flush()
        self.assertEqual(a.getQuantity(), 7)
        self.assertEqual(len(g.exits), 0)
        bag = g.reserve("outside")
        for item in (private, mixed, a):
            g.onObjectPickUp("White", item)
            g.onObjectEnterContainer(bag, item)
            bag.putObject(item)
            g.flush()
        self.assertEqual(list(g.exits.values()), [2])
        self.assertFalse(g.occupied()[2])

    def test_native_split_counts_the_detached_tile_only_after_it_leaves(self):
        for event in ("drop", "spawn", "leave"):
            with self.subTest(event=event):
                g = self.g
                g.fillTanks(2, 0, 0)
                pile = g.casualty("dz:troop:2:1", 4)
                g.revival()
                g.watchTanks()
                pile.held_by_color = "White"
                g.onObjectPickUp("White", pile)
                pile.setPosition(self.lua.table(2, 1, 21))
                g.flush()
                self.assertTrue(g.occupied()[2])
                loose = pile.takeObject()
                if event == "drop":
                    g.onObjectDrop("White", loose)
                elif event == "spawn":
                    g.onObjectSpawn(loose)
                else:
                    loose.held_by_color = "White"
                    g.onObjectLeaveContainer(pile, loose)
                    g.flush()
                    self.assertEqual(len(g.exits), 0)
                    loose.held_by_color = None
                    g.onObjectDrop("White", loose)
                g.flush()
                self.assertTrue(g.occupied()[2])
                self.assertEqual(list(g.exits.values()), [2])
                pile.held_by_color = None
                g.dropOn(pile, g.find("dz:tanks:2"))
                self.assertEqual(list(g.exits.values()), [2])

    def test_simultaneous_reserve_split_cannot_claim_a_tank_rearrangement(self):
        for spawn_first in (True, False):
            with self.subTest(spawn_first=spawn_first):
                g = self.g
                g.plates(2, 1, 1, 17)
                reserve = g.find("dz:troop:1:1")
                pile = g.casualty("dz:troop:1:1", 6)
                marker = g.revival()
                g.watchTanks()
                # The player holds the tank pile over its reserve. Position
                # and count alone cannot distinguish the two new tiles.
                pile.held_by_color = "White"
                g.onObjectPickUp("White", pile)
                home = reserve.getPosition()
                pile.setPosition(self.lua.table(home.x, 3, home.z))
                casualty = pile.takeObject()
                casualty.setPosition(self.lua.table(0, 1, -19))
                unit = reserve.takeObject()
                if spawn_first:
                    g.onObjectSpawn(unit)
                g.onObjectLeaveContainer(reserve, unit)
                if not spawn_first:
                    g.onObjectSpawn(unit)
                g.onObjectDrop("White", unit)
                g.onObjectLeaveContainer(pile, casualty)
                g.flush()
                pile.held_by_color = None
                g.dropOn(pile, marker)
                self.assertEqual(len(g.exits), 0)
                self.assertEqual(pile.getQuantity(), 6)

    def test_unrelated_spawn_far_from_a_split_does_not_spend_a_revival(self):
        g = self.g
        g.plates(2, 1, 1, 17)
        reserve = g.find("dz:troop:1:1")
        pile = g.casualty("dz:troop:1:1", 6)
        g.revival()
        g.watchTanks()
        casualty = pile.takeObject()
        unit = reserve.takeObject()
        g.onObjectSpawn(unit)
        g.onObjectDrop("White", casualty)
        g.flush()
        self.assertEqual(len(g.exits), 0)
        self.assertEqual(pile.getQuantity(), 6)

    def test_revival_end_and_reload_discard_unconfirmed_splits(self):
        for restart in (False, True):
            g = self.g
            g.fillTanks(2, 0, 0)
            pile = g.casualty("dz:troop:1:1", 2)
            g.revival()
            g.watchTanks()
            loose = pile.takeObject()
            loose.setPosition(self.lua.table(2, 1, 21))
            g.onObjectLeaveContainer(pile, loose)
            if restart:
                g.reloadTanks()
            else:
                g.nextPhase()
            g.flush()
            self.assertEqual(len(g.exits), 0)

    def test_smooth_removal_keeps_last_casualty_pending_until_it_lands(self):
        g = self.g
        g.fillTanks(2, 0, 0)
        pile = g.casualty("dz:troop:1:1", 3)
        g.revival()
        g.watchTanks()
        g.onObjectPickUp("White", pile)
        pile.isSmoothMoving = lambda: True
        pile.setPosition(self.lua.table(2, 1, 21))
        g.onObjectDrop("White", pile)
        g.flush(8)
        self.assertTrue(g.occupied()[1])
        self.assertEqual(len(g.exits), 0)
        pile.isSmoothMoving = lambda: False
        g.flush()
        self.assertFalse(g.occupied()[1])
        self.assertEqual(list(g.exits.values()), [1])

    def test_scripted_bag_puts_never_report_a_second_manual_revival(self):
        g = self.g
        g.fillTanks(2, 0, 0)
        g.casualty("dz:troop:1:1", 4)
        g.revival()
        g.watchTanks()
        self.lua.execute("""
            bag = reserve("dz:reserve:1:1")
            local put = bag.putObject
            bag.putObject = function(piece)
                onObjectEnterContainer(bag, piece)
                return put(piece)
            end
        """)
        self.assertTrue(g.freeRevival(4))
        g.flush()
        self.assertEqual((g.revived, g.bag.getQuantity()), (4, 4))
        self.assertEqual(len(g.exits), 0)

    def test_revival_from_another_players_stack_goes_to_that_players_bag_once(self):
        g = self.g
        g.fillTanks(2, 0, 0)
        g.revival()
        g.Player.Red.seated = True
        bag = g.reserve("dz:reserve:2:1")
        marker = g.find("dz:tanks:2")
        pile = g.casualty("dz:troop:2:1", 3)
        g.dropOn(pile, marker)
        self.assertTrue(g.onObjectNumberTyped(pile, "White", 1))
        g.flush()
        self.assertEqual(bag.getQuantity(), 1)
        self.assertTrue(g.onObjectNumberTyped(pile, "Red", 1))
        g.flush()
        self.assertEqual(bag.getQuantity(), 1)

    def test_free_revival_uses_only_the_selected_type_and_real_tiles(self):
        g = self.g
        g.plates(6, 1, 2, 17)
        marker = g.revival()
        regular, elite = g.find("dz:troop:1:1"), g.find("dz:troop:1:2")
        for pile in (regular, elite):
            for _ in range(5):
                g.dropOn(pile.takeObject(), marker, "White", 0)
        g.flush()
        g.turn(g.find("dz:revival:coin"), 15)
        self.assertTrue(g.freeRevival(3))
        self.assertIn("current revival", g.freeRevival(1)[1])
        g.flush()
        self.assertEqual((regular.getQuantity(), elite.getQuantity()), (12, 15))
        self.assertEqual((g.revived, g.callbacks), (3, 1))
        self.assertTrue(g.freeRevival(5))
        g.flush()
        self.assertEqual((regular.getQuantity(), elite.getQuantity()), (12, 17))
        self.assertEqual((g.revived, g.callbacks), (2, 2))
        g.nextPhase()
        self.assertIn("revival phase", g.freeRevival(1)[1])

    def test_held_selection_does_not_spend_a_different_type(self):
        g = self.g
        g.plates(6, 1, 2, 17)
        marker = g.revival()
        regular, elite = g.find("dz:troop:1:1"), g.find("dz:troop:1:2")
        held = regular.takeObject()
        g.dropOn(held, marker)
        g.dropOn(elite.takeObject(), marker)
        held.held_by_color = "White"
        g.onObjectPickUp("White", held)
        g.flush()
        self.assertIn("available troop type", g.freeRevival(1)[1])
        g.flush()
        self.assertEqual((regular.getQuantity(), elite.getQuantity()), (16, 16))

    def test_split_revival_stays_in_tanks_if_phase_or_destination_changes(self):
        for phase_change in (True, False):
            g = self.g
            g.plates(6, 1, 1, 17)
            marker = g.revival()
            reserve = g.find("dz:troop:1:1")
            for _ in range(4):
                g.dropOn(reserve.takeObject(), marker, "White", 0)
            g.flush()
            self.assertTrue(g.freeRevival(3))
            if phase_change:
                g.nextPhase()
            else:
                reserve.setLock(True)
            g.flush()
            self.assertEqual(g.revived, 0)
            self.assertEqual(reserve.getQuantity(), 13)
            fallen = [o for o in g.getObjects().values() if o.getGMNotes() == "dz:troop:1:1" and not g.atHome(o)]
            self.assertEqual([o.getQuantity() for o in fallen], [4])

    def test_failed_automatic_split_does_not_hide_a_manual_exit(self):
        for tag in ("dz:leader:1", "dz:troop:1:2"):
            g = self.g
            g.plates(2, 1, 2, 17)
            reserve = g.find("dz:troop:1:1")
            g.casualty("dz:troop:1:1", 4)
            manual = g.casualty(tag, 1)
            g.revival()
            g.watchTanks()
            self.assertTrue(g.freeRevival(2))
            g.onObjectPickUp("White", manual)
            g.dropOn(manual, g.reserve("outside"), "White", 0)
            reserve.setLock(True)
            g.flush()
            self.assertEqual(g.revived, 0)
            self.assertEqual(list(g.exits.values()), [1])


if __name__ == "__main__":
    unittest.main()
