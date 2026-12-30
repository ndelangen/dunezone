"""Check when a stand returns home, changes partners or snaps to a plate."""

import unittest
from importlib import import_module

from test import to_python


alliances = import_module("test-alliances")


class AllianceReturnTest(alliances.AllianceTable):
    def test_returning_a_stand_to_the_map_its_crest_or_its_occupied_plate_ends_the_alliance(self):
        for owner in (1, 2):
            for target in ("dz:map", f"dz:faction:{owner}", f"dz:alliancePlate:{owner}"):
                with self.subTest(owner=owner, target=target):
                    self.table()
                    self.g.startRing()
                    self.touch(1, 2, 1)
                    self.drop_stand(owner, target, 3, duration=60)
                    self.expect()
                    self.assert_docked(1, 1)
                    self.assert_docked(2, 2)

    def test_returning_an_offer_withdraws_it_and_centers_the_remaining_offer(self):
        for target in ("dz:map", "dz:faction:1", "dz:alliancePlate:1"):
            with self.subTest(target=target):
                self.table()
                self.g.startRing()
                self.offer(1, 2)
                self.offer(3, 2)
                self.drop_stand(1, target, 4, duration=60)
                self.expect(offers=[(3, 2, 2)])
                self.assert_docked(1, 1)
                self.assert_hovering(3, 2)

    def test_return_to_own_crest_leaves_an_incoming_offer_above_it_unanswered(self):
        for allied in (False, True):
            with self.subTest(allied=allied):
                self.table()
                self.g.startRing()
                self.offer(1, 2)
                if allied:
                    self.touch(2, 1, 2)
                self.offer(3, 1)
                self.drop_stand(1, "dz:faction:1", 1, duration=60)
                self.expect(offers=[(3, 1, 2)])
                self.assert_docked(1, 1)
                if allied:
                    self.assert_docked(2, 2)
                self.assert_hovering(3, 1)
                self.touch(1, 3, 1)
                self.expect(pairs=[(3, 1, 2)])

    def test_returning_a_stand_to_its_partner_does_not_create_a_new_offer(self):
        self.table()
        self.touch(1, 2, 1)
        self.offer(1, 2)
        self.expect(pairs=[(1, 2, 1)])
        self.assert_docked(1, 2)
        self.assert_docked(2, 1)

    def test_recipient_can_accept_while_their_stand_hovers_over_another_crest(self):
        self.table(16)
        self.offer(2, 3)
        self.offer(1, 2)
        self.assert_hovering(2, 3)
        self.assert_hovering(1, 2)
        self.touch(1, 2, 2)
        self.expect(pairs=[(1, 2, 2)])
        self.assert_docked(1, 2)
        self.assert_docked(2, 1)

    def test_drop_on_a_hovering_stand_is_distinct_from_an_offer_on_the_crest_below(self):
        for source, target in ((1, 3), (3, 1)):
            with self.subTest(source=source):
                self.table()
                self.offer(1, 2)
                self.touch(source, target, source)
                self.expect(pairs=[(source, target, 2)])
                self.assert_docked(1, 3)
                self.assert_docked(3, 1)
        self.table()
        self.offer(1, 2)
        self.offer(3, 2)
        self.expect(offers=[(1, 2, 1), (3, 2, 2)])
        self.assert_hovering(1, 2, centered=False)
        self.assert_hovering(3, 2, centered=False)
        self.drop_stand(3, "dz:map", 2)
        self.assert_hovering(1, 2)
        self.assert_docked(3, 3)

    def test_only_a_fresh_drop_can_turn_a_collision_into_an_alliance(self):
        self.table()
        g = self.g
        stand = g.find("dz:alliance:1")
        contact = self.lua.table(collision_object=g.find("dz:alliance:2"))
        stand.registerCollisions = lambda stay: setattr(stand, "registered", True)
        stand.unregisterCollisions = lambda: setattr(stand, "registered", False)
        g.dropOn(stand, g.find("dz:map"), "White", 61)
        self.assertFalse(stand.registered)
        g.onObjectCollisionEnter(stand, contact)
        self.expect()
        g.dropOn(stand, g.find("dz:map"), "White", 1)
        self.assertTrue(stand.registered)
        g.onObjectCollisionEnter(stand, contact)
        self.assertFalse(stand.registered)
        g.onObjectCollisionEnter(stand, self.lua.table(collision_object=g.find("dz:alliance:3")))
        g.flush(610)
        self.expect(pairs=[(1, 2, 1)])
        self.assert_docked(1, 2)
        self.assert_docked(2, 1)

    def test_direct_contact_swaps_stands_and_changes_their_return_destination(self):
        self.table()
        g = self.g
        self.touch(1, 2, 1)
        self.expect(pairs=[(1, 2, 1)])
        self.assert_docked(1, 2)
        self.assert_docked(2, 1)
        saved = g.onSave()
        self.lua.execute(self.script)
        g.dealAlliances(6, saved)
        self.assert_docked(1, 2)
        self.assert_docked(2, 1)
        stand = g.find("dz:alliance:1")
        stand.setPosition(self.lua.table(19, 1, 6))
        g.onObjectDrop(g.seatColor(2), stand)
        g.flush(599)
        self.assertEqual(stand.getPosition().x, 19)
        g.flush(1)
        self.assert_docked(1, 2)
        self.touch(3, 1, 3)
        self.expect(pairs=[(3, 1, 2)])
        self.assert_docked(1, 3)
        self.assert_docked(3, 1)
        self.assert_docked(2, 2)

    def test_offer_follows_its_recipient_when_two_crests_swap(self):
        self.table()
        g = self.g
        g.startRing()
        self.offer(1, 2)
        self.assert_hovering(1, 2)
        red, orange = g.find("dz:faction:2"), g.find("dz:faction:3")
        original = to_python(red.getPosition())
        g.dropOn(orange, red, "Orange")
        self.assertEqual(to_python(orange.getPosition()), original)
        self.assert_hovering(1, 2)
        self.expect(offers=[(1, 2, 1)])

    def test_only_the_matching_stand_snaps_to_each_plate_after_reloading(self):
        self.table()
        g = self.g
        for reloading in (False, True):
            if reloading:
                saved = g.onSave()
                self.lua.execute(self.script)
                g.dealAlliances(6, saved)
            for seat in range(1, 7):
                stand = g.find(f"dz:alliance:{seat}")
                plate = g.find(f"dz:alliancePlate:{seat}")
                tag = f"dz:snap:alliance:{seat}"
                self.assertTrue(stand.use_snap_points)
                self.assertTrue(stand.hasTag(tag))
                self.assertFalse(g.find(f"dz:alliance:{seat % 6 + 1}").hasTag(tag))
                point, = plate.getSnapPoints().values()
                self.assertEqual(to_python(point.tags), [tag])
                self.assertEqual(to_python(point.position), [0, 0.125, 0])
                self.assertTrue(point.rotation_snap)
                self.assertEqual(to_python(point.rotation), [0, 0, 0])

    def test_an_ordinary_drop_returns_the_stand_facing_its_seat_after_ten_seconds(self):
        self.table()
        g = self.g
        stand = g.find("dz:alliance:3")
        plate = g.find("dz:alliancePlate:3")
        stand.setRotation(self.lua.table(0, 45, 0))
        g.dropOn(stand, g.find("dz:map"), g.seatColor(3), 599)
        self.assertEqual(stand.getPosition().x, 0)
        self.assertEqual(stand.getRotation().y, 45)
        g.flush(1)
        self.assertAlmostEqual(stand.getPosition().x, plate.getPosition().x)
        self.assertAlmostEqual(stand.getPosition().z, plate.getPosition().z)
        self.assertAlmostEqual(stand.getRotation().y % 360, plate.getRotation().y % 360)
        self.assertFalse(stand.getLock())
        self.expect()

    def test_picking_up_a_stand_cancels_the_pending_return(self):
        self.table()
        g = self.g
        stand = g.find("dz:alliance:1")
        g.dropOn(stand, g.find("dz:map"), "White", 300)
        stand.held_by_color = "White"
        g.onObjectPickUp("White", stand)
        stand.held_by_color = None
        g.flush(300)
        self.assertEqual(stand.getPosition().x, 0)

    def test_reload_restarts_the_return_for_a_stand_that_was_dropped(self):
        self.table()
        g = self.g
        stand = g.find("dz:alliance:1")
        g.dropOn(stand, g.find("dz:map"), "White", 300)
        saved = g.onSave()
        g.onObjectPickUp("White", stand)  # Cancel the old VM's queued callback.
        self.lua.execute(self.script)
        g.dealAlliances(6, saved)
        self.assertAlmostEqual(stand.getPosition().x, g.find("dz:alliancePlate:1").getPosition().x)
        self.assertFalse(self.state()["returning"])

    def test_a_flipped_stand_on_its_plate_returns_upright(self):
        self.table()
        g = self.g
        stand = g.find("dz:alliance:1")
        stand.setRotation(self.lua.table(0, 0, 180))
        g.onObjectDrop("White", stand)
        g.flush(600)
        self.assertAlmostEqual(stand.getRotation().z, 0)

    def test_a_second_drop_restarts_the_ten_seconds(self):
        self.table()
        g = self.g
        stand = g.find("dz:alliance:1")
        g.dropOn(stand, g.find("dz:map"), "White", 300)
        stand.setPosition(self.lua.table(2, 1, 3))
        g.onObjectDrop("White", stand)
        g.flush(599)
        self.assertEqual(stand.getPosition().x, 2)
        g.flush(1)
        self.assertAlmostEqual(stand.getPosition().x, g.find("dz:alliancePlate:1").getPosition().x)

    def test_a_scheduled_return_leaves_held_and_locked_stands_alone(self):
        self.table()
        g = self.g
        held, locked = g.find("dz:alliance:1"), g.find("dz:alliance:2")
        g.dropOn(held, g.find("dz:map"), g.seatColor(1), 0)
        held.held_by_color = g.seatColor(1)
        g.dropOn(locked, g.find("dz:map"), g.seatColor(2), 0)
        locked.setLock(True)
        g.flush(600)
        self.assertEqual(held.getPosition().x, 0)
        self.assertEqual(locked.getPosition().x, 0)
        self.assertTrue(locked.getLock())

    def test_ringed_planet_and_second_world_share_the_stand_and_spice_axis(self):
        self.table(16, 2, [
            dict(name="A", image="/image/planet/06.png"),
            dict(name="B", image="/image/planet/01.png"),
        ])
        stand = self.g.find("dz:alliancePlate:1").getPosition()
        well = self.g.find("dz:bribes:1").getPosition()
        for i in (1, 2):
            world = self.g.find(f"dz:planet:1:{i}")
            self.assertAlmostEqual(world.getPosition().z, stand.z)
            self.assertAlmostEqual(world.getPosition().z, well.z)
            self.assertLess(abs(world.getPosition().x) + world.getScale().x * 50, well.x)

    def test_reload_aligns_old_stands_only_at_their_default_position(self):
        self.table()
        g = self.g
        radius, _ = g.dimensions()
        old, moved = g.find("dz:alliance:1"), g.find("dz:alliance:2")
        old.setPosition(self.lua.table(-5.4, 0.58, 6.75 - radius))
        moved.setPosition(self.lua.table(7, 0.58, 3))
        g.find("dz:alliancePlate:1").destruct()
        g.find("dz:alliancePlate:2").destruct()
        saved = g.onSave()
        for _ in range(2):
            self.lua.execute(self.script)
            g.dealAlliances(6, saved)
            plates = [o for o in g.getObjects().values() if o.getGMNotes().startswith("dz:alliancePlate:")]
            self.assertEqual(len(plates), 6)
            self.assertAlmostEqual(old.getPosition().z + radius, 7.91)
            self.assertEqual(old.getPosition().z, g.find("dz:alliancePlate:1").getPosition().z)
            self.assertEqual((moved.getPosition().x, moved.getPosition().z), (7, 3))

    def test_reload_keeps_a_shipment_in_the_old_lane_clear_of_the_stand(self):
        self.table()
        g = self.g
        radius, _ = g.dimensions()
        stand = g.find("dz:alliance:1")
        stand.setPosition(self.lua.table(-5.4, 0.58, 6.75 - radius))
        g.find("dz:alliancePlate:1").destruct()
        shipment = g.find("dz:troop:1:1")
        shipment.setPosition(self.lua.table(-4.75, 0.65, 7.91 - radius))
        saved = g.onSave()
        self.lua.execute(self.script)
        g.dealAlliances(6, saved)
        self.assertAlmostEqual(stand.getPosition().z + radius, 6.75)
        self.assertAlmostEqual(shipment.getPosition().x, -4.75)
        self.assertNotIn("dz:alliancePlate:1", [o.getGMNotes() for o in g.getObjects().values()])


if __name__ == "__main__":
    unittest.main()
