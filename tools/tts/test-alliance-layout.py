"""Check clearance around hovering stands, shipments and spice wells."""

import json
import math
import unittest
from importlib import import_module
from itertools import combinations


alliances = import_module("test-alliances")


class AllianceLayoutTest(alliances.AllianceTable):
    def assert_spice_wells(self, slots):
        radius, scale = self.g.dimensions()
        well_radius = self.g.find("dz:bribes:1").getScale().x
        self.assertAlmostEqual(well_radius, 0.67 * scale)
        spots = [self.g.spiceSpot(i) for i in range(1, slots + 1)]
        self.assertIsNone(self.g.spiceSpot(slots + 1))
        self.assertTrue(self.g.publicSpots())
        for a, b in combinations(spots, 2):
            self.assertGreater(math.hypot(a.x - b.x, a.z - b.z), max(0.95, 2 * well_radius))
        for point in spots:
            self.assertGreater(point.z + radius - well_radius, 6.05 * scale)  # Shield and hidden zone
            self.assertGreater(math.hypot(point.x, point.z) - well_radius, 23.01)  # Shared card wells
        return spots, well_radius

    def check_shipment_clearance(self, point, piece_radius):
        radius, scale = self.g.dimensions()
        for shipment in (-3.44, -4.75, -6.06, -7.37):
            distance = math.hypot(point.x - shipment * scale, point.z + radius - 6.74 * scale)
            self.assertGreater(distance, piece_radius + 0.55 * scale)

    def test_all_table_sizes_leave_room_for_four_shipments_and_seven_spice_wells(self):
        for count in range(2, 17):
            with self.subTest(count=count):
                self.table(count)
                _, scale = self.g.dimensions()
                spots, well_radius = self.assert_spice_wells(7)
                for point in spots:
                    self.assertGreater(point.x - well_radius, 2.6 * scale)  # Planets and troop wells
                for index in range(1, 8):
                    self.check_shipment_clearance(self.g.spiceSpot(index, count), well_radius)
                plate = self.g.find("dz:alliancePlate:1")
                self.check_shipment_clearance(plate.getPosition(), plate.getScale().x)
                self.g.startRing()
                for sender in range(2, count + 1):
                    self.offer(sender, 1)
                self.expect(offers=[(i, 1, i - 1) for i in range(2, count + 1)])
                self.assert_incoming_stands({1: range(2, count + 1)})

    def test_legacy_saves_keep_six_spice_wells_beside_the_left_hand_plates(self):
        for count in range(2, 17):
            with self.subTest(count=count):
                self.table(count, 3)
                self.offer(2, 1)
                saved = json.loads(self.g.onSave())
                del saved["tanks"][0]["centered"]
                self.lua.execute(self.script)
                self.g.dealAlliances(count, json.dumps(saved))
                self.expect(offers=[(2, 1, 1)])
                self.assert_hovering(2, 1)
                _, scale = self.g.dimensions()
                self.assertAlmostEqual(self.g.spiceSpot(1).x, 2.28 * scale)
                spots, well_radius = self.assert_spice_wells(6)
                for spot in spots:
                    self.assertGreater(spot.x - well_radius, 1.46 * scale)  # Legacy offer strip
                    self.assertLess(spot.x + well_radius, 6 * scale)  # Flat alliance card

    def test_six_spinning_offers_clear_each_other_on_neighboring_crest_sectors(self):
        self.table(8)
        g = self.g
        g.startRing()
        groups = {1: (3, 4, 5), 2: (6, 7, 8)}
        for target, senders in groups.items():
            for sender in senders:
                self.offer(sender, target)
        angle = math.radians(20)
        crest = g.find("dz:faction:2")
        x, z = 16.5 * math.sin(angle), -16.5 * math.cos(angle)
        crest.setPosition(self.lua.table(x, 1, z))
        g.onObjectDrop(g.seatColor(2), crest)
        g.flush()
        self.assertAlmostEqual(crest.getPosition().x, x)
        self.assertAlmostEqual(crest.getPosition().z, z)
        self.assert_incoming_stands(groups)

    def test_incoming_stands_reflow_follow_the_crest_and_survive_reload(self):
        self.table(16, 3)
        self.g.startRing()
        self.offer(1, 16)
        first = self.g.find("dz:alliance:1").getGUID()
        for sender in range(2, 16):
            self.offer(sender, 16)
            self.assert_incoming_stands({16: range(1, sender + 1)})
        all_offers = {16: range(1, 16)}
        old = self.assert_incoming_stands(all_offers)
        self.g.dropOn(self.g.find("dz:faction:8"), self.g.find("dz:faction:16"), self.g.seatColor(8))
        moved = self.assert_incoming_stands(all_offers)
        for before, after in zip(old, moved):
            self.assertGreater(math.dist(before, after), 10)
        saved = self.g.onSave()
        self.lua.execute(self.script)
        self.g.dealAlliances(16, saved)
        self.assertEqual(self.g.find("dz:alliance:1").getGUID(), first)
        self.assertEqual(self.assert_incoming_stands(all_offers), moved)
        for sender in range(15, 1, -1):
            self.drop_stand(sender, "dz:map", 16)
            self.assert_docked(sender, sender)
            self.assert_incoming_stands({16: range(1, sender)})
        self.expect(offers=[(1, 16, 1)])
        self.assertEqual(self.g.find("dz:alliance:1").getGUID(), first)

    def test_hovering_stands_clear_reserve_plates_and_all_private_zones(self):
        for kinds in (3, 7):
            with self.subTest(kinds=kinds):
                self.check_clearance(kinds)

    def check_clearance(self, kinds):
        self.table(16, kinds)
        self.g.startRing()
        objects = list(self.g.getObjects().values())
        zones = [o for o in objects if o.getGMNotes() in ("dz:hand", "dz:private")]
        self.assertEqual(len(zones), 32)
        # A hand or privacy zone faces the centre, so its closest edge is half its depth inwards.
        edge = min(math.hypot(o.getPosition().x, o.getPosition().z) - o.getScale().z / 2 for o in zones)
        pieces = [o for o in objects if o.getGMNotes().startswith(("dz:reserve:", "dz:troop:"))]
        self.assertEqual(len(pieces), 16 * kinds * 2)
        _, scale = self.g.dimensions()
        radius = 1.08 * scale  # A spinning card extends beyond its foot.
        edge = min(edge, self.g.publicRadius())
        for sender in range(1, 16):
            self.offer(sender, 16)
            for i in range(1, sender + 1):
                stand = self.g.find(f"dz:alliance:{i}")
                p = stand.getPosition()
                self.assertLess(math.hypot(p.x, p.z) + radius, edge)
                for piece in pieces:
                    q = piece.getPosition()
                    self.assertGreater(
                        math.hypot(p.x - q.x, p.z - q.z), radius + piece.getScale().x,
                        (stand.getGMNotes(), piece.getGMNotes()),
                    )


if __name__ == "__main__":
    unittest.main()
