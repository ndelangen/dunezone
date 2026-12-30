"""Check casualty placement and sorting in the Tanks."""

import math
import unittest
from importlib import import_module


reserves = import_module("test-reserves")


class TankSortingTest(reserves.ReserveTable):
    def check_tank_layout(self, count, troops, leaders):
        nearest = self.g.fillTanks(count, troops, leaders)
        inner, outer, half_angle = self.g.tankBounds()
        self.assertGreater(inner, 16.5 + 1.3)
        self.assertLess(outer, nearest)
        discs = []
        for o in self.g.getObjects().values():
            if o.type != "Custom_Tile":
                continue
            p, radius = o.getPosition(), o.getScale().x
            distance = math.hypot(p.x, p.z)
            self.assertGreater(distance - radius, inner + 0.12)
            self.assertLess(distance + radius, outer - 0.12)
            self.assertLess(abs(math.atan2(p.x, -p.z)) + math.asin(radius / distance), half_angle)
            for x, z, other in discs:
                self.assertGreater(math.hypot(x - p.x, z - p.z), radius + other)
            discs.append((p.x, p.z, radius))
        self.assertEqual(len(discs), count * (troops + leaders))

    def test_tanks_fit_between_board_crests_and_player_stations(self):
        for count in range(2, 17):
            for troops, leaders in ((1, 0), (2, 5), (5, 8)):
                with self.subTest(count=count, troops=troops, leaders=leaders):
                    self.check_tank_layout(count, troops, leaders)

    def test_reload_moves_old_front_row_once(self):
        g = self.g
        for covered in (False, True):
            g.fillTanks(6, 1, 1)
            label = self.lua.execute('return spawnObjectData({data={Name="BlockSquare", GMNotes="dz:tanks:label"}})')
            label.setPosition(self.lua.table(0, 0.55, -20.40))
            troop = g.find("dz:troop:1:1")
            troop.setPosition(self.lua.table(0, 0.6, -17.9))
            g.reloadTanks(covered)
            if covered:
                g.reloadTanks(True)
                self.assertLess(label.getPosition().y, -3)
                self.assertEqual(troop.getPosition().z, -17.9)
                g.revealTanks()
            self.assertTrue(label.isDestroyed())
            p = troop.getPosition()
            self.assertGreater(math.hypot(p.x, p.z) - troop.getScale().x, 18)
            troop.setPosition(self.lua.table(0, 0.6, -17.9))
            g.reloadTanks()
            self.assertEqual(troop.getPosition().z, -17.9)

    def check_leader_rows(self, n, radii):
        leaders = [o for o in self.g.getObjects().values() if o.getGMNotes() == "dz:leader:1"]
        rows, arc_rows = {}, {}
        for leader in leaders:
            p = leader.getPosition()
            r = round(math.hypot(p.x, p.z), 5)
            z = round(-p.z, 5)
            rows[z] = rows.get(z, 0) + 1
            arc_rows[r] = arc_rows.get(r, 0) + 1
            if n <= 6:
                radii.add(round(leader.getScale().x, 5))
        expected = [min(3, n - i) for i in range(0, n, 3)]
        self.assertIn(expected, [[layout[k] for k in sorted(layout)] for layout in (rows, arc_rows)])

    def test_leaders_wrap_at_three_and_keep_a_common_size_through_six(self):
        g = self.g
        for seats in (2, 6, 16):
            radii = set()
            for n in range(1, 9):
                g.fillTanks(seats, 1, n)
                self.check_leader_rows(n, radii)
            self.assertEqual(len(radii), 1)

    def test_troops_center_on_the_symbol_with_leaders_directly_below(self):
        g = self.g
        for seats in (2, 6, 16):
            g.fillTanks(seats, 1, 0)
            for seat in range(1, seats + 1):
                mark = g.find(f"dz:tanks:{seat}").getPosition()
                troop = g.find(f"dz:troop:{seat}:1").getPosition()
                self.assertAlmostEqual(troop.x, mark.x)
                self.assertAlmostEqual(troop.z, mark.z)
        g.fillTanks(6, 1, 3)
        for seat in range(1, 7):
            mark = g.find(f"dz:tanks:{seat}").getPosition()
            troop = g.find(f"dz:troop:{seat}:1").getPosition()
            portraits = [o.getPosition() for o in g.getObjects().values() if o.getGMNotes() == f"dz:leader:{seat}"]
            self.assertAlmostEqual(troop.x, mark.x)
            self.assertAlmostEqual(sum(p.x for p in portraits) / 3, mark.x)
            self.assertTrue(all(p.z < mark.z < troop.z for p in portraits))

    def test_reloaded_tanks_align_both_faces_to_board_north(self):
        g = self.g
        g.fillTanks(6, 1, 1)
        troop = g.find("dz:troop:2:1")
        leader = g.find("dz:leader:3")
        marker = g.find("dz:tanks:2")
        old_yaw = marker.getRotation().y
        troop.setRotation(self.lua.table(0, 45, 0))
        leader.setRotation(self.lua.table(0, 315, 180))
        g.reloadTanks()
        self.assertEqual((troop.getRotation().y, leader.getRotation().y), (180, 180))
        self.assertTrue(leader.is_face_down)
        self.assertFalse(troop.is_face_down)
        self.assertEqual(marker.getRotation().y, old_yaw)

    def test_tanks_merge_matching_faces_after_reload_mid_sort(self):
        g = self.g
        g.fillTanks(16, 0, 0)
        marker = g.find("dz:tanks:7")
        g.Time = self.lua.table(time=1)
        casualties = [g.casualty("dz:troop:1:1", n) for n in (3, 1, 2, 4)]
        casualties[-1].setRotation(self.lua.table(0, 0, 180))
        other = g.casualty("dz:troop:2:1", 2)
        for piece in [*casualties, other]:
            g.dropOn(piece, marker, "White", 0)
        g.flush(2)
        self.assertTrue(all(o.getLock() for o in casualties))
        g.resumeTanks()

        def quantities():
            return sorted(o.getQuantity() for o in g.getObjects().values() if o.getGMNotes() == "dz:troop:1:1")

        self.assertEqual(quantities(), [4, 6])
        self.assertEqual(other.getQuantity(), 2)
        g.flip(casualties[-1])
        self.assertEqual(quantities(), [10])
        self.assertFalse(g.find("dz:troop:1:1").getLock())

    def test_native_flip_resorts_only_after_the_face_settles(self):
        g = self.g
        g.fillTanks(6, 0, 0)
        first, second = g.casualty("dz:troop:1:1", 3), g.casualty("dz:troop:1:1", 4)
        second.setRotation(self.lua.table(0, 0, 180))
        g.reloadTanks()
        second.resting = False
        g.onObjectRotate(second, 0, 0, "White", 0, 180)
        g.flush(4)
        second.setRotation(self.lua.table(0, 0, 0))
        g.flush(20)
        self.assertEqual((first.getQuantity(), second.getQuantity()), (3, 4))
        second.resting = True
        g.flush()
        self.assertEqual(g.find("dz:troop:1:1").getQuantity(), 7)

    def test_drop_during_a_flip_does_not_merge_with_the_old_face(self):
        g = self.g
        g.fillTanks(6, 0, 0)
        first, second = g.casualty("dz:troop:1:1", 3), g.casualty("dz:troop:1:1", 4)
        g.onObjectRotate(second, 0, 180, "White", 0, 0)
        g.dropOn(first, g.find("dz:tanks:1"), "White", 8)
        self.assertFalse(first.isDestroyed())
        second.setRotation(self.lua.table(0, 0, 180))
        g.flush()
        self.assertEqual((first.getQuantity(), second.getQuantity()), (3, 4))
        self.assertNotEqual(first.getPosition().x, second.getPosition().x)

    def test_sorting_by_hand_and_legacy_untyped_casualties(self):
        g = self.g
        g.fillTanks(6, 0, 0)
        g.manualTanks(True)
        first = g.casualty("dz:troop:3", 3)
        second = g.casualty("dz:troop:3", 2)
        g.dropOn(second, g.find("dz:tanks:4"))
        self.assertEqual(first.getPosition().z, -19)
        self.assertEqual((first.getQuantity(), second.getQuantity()), (3, 2))
        g.manualTanks(False)
        self.assertEqual(g.find("dz:troop:3").getQuantity(), 5)

    def test_native_stack_replacement_stops_after_the_last_merge(self):
        g = self.g
        g.fillTanks(6, 0, 0)
        # TTS can replace both handles when it stacks two loose tiles.
        self.lua.execute("""
            local function spawnPile(n)
                local pile = casualty("dz:troop:3:1", n)
                onObjectSpawn(pile)
                pile.putObject = function(other)
                    local total = n + math.max(1, other.getQuantity())
                    local position = pile.getPosition()
                    pile.destruct()
                    other.destruct()
                    local merged = spawnPile(total)
                    merged.setPosition({position.x, position.y, position.z})
                    merges = merges + 1
                    return merged
                end
                return pile
            end
            merges = 0
            for i = 1, 5 do spawnPile(i) end
            local scan = getObjects
            scans = 0
            getObjects = function()
                scans = scans + 1
                assert(scans < 20, "tank layout is still running")
                return scan()
            end
        """)
        g.flush()
        self.assertEqual(g.merges, 4)
        self.assertEqual(g.find("dz:troop:3:1").getQuantity(), 15)

    def test_blocked_position_does_not_repeat_the_sort_forever(self):
        g = self.g
        g.fillTanks(6, 0, 0)
        self.lua.execute("""
            local piece = casualty("dz:troop:3:1", 1)
            local place = piece.setPosition
            attempts = 0
            piece.setPosition = function(p)
                attempts = attempts + 1
                assert(attempts <= 3, "The sort should pause until the obstruction clears")
                place({0, p[2], -19})
            end
            onObjectSpawn(piece)
            flush()
            piece.setPosition = place
            onObjectDrop("White", piece)
            flush()
        """)
        self.assertNotEqual(g.find("dz:troop:3:1").getPosition().x, 0)

    def test_tanks_ignore_held_locked_private_unknown_and_mixed_pieces(self):
        g = self.g
        g.plates(6, 1, 1, 17)
        marker = g.revival()
        held, locked, private, card, mixed = [g.casualty("dz:troop:1:1", 2) for _ in range(5)]
        held.held_by_color = "White"
        locked.setLock(True)
        private.zones = self.lua.table(g.reserve("dz:private"))
        card.type = "Card"
        mixed.data.ContainedObjects = self.lua.table(self.lua.table(GMNotes="dz:troop:1:2"))
        pieces = [held, locked, private, card, mixed, g.casualty("dz:troop:1:9", 1),
                  g.casualty("dz:troop:2:1", 1), g.casualty("dz:spice", 1)]
        for piece in pieces:
            g.dropOn(piece, marker, "White", 0)
        g.flush()
        self.assertIn("no troops", g.freeRevival(2)[1])
        for piece in pieces:
            self.assertFalse(piece.isDestroyed())
            self.assertEqual(piece.getPosition().z, marker.getPosition().z)
            self.assertEqual(piece.getScale().x, 0.5)

    def test_pick_up_restores_the_original_portrait_and_closes_the_gap(self):
        g = self.g
        g.fillTanks(16, 1, 2)
        g.reloadTanks()
        a, b = [o for o in g.getObjects().values() if o.getGMNotes() == "dz:leader:3"]
        width, x = b.getScale().x, b.getPosition().x
        a.held_by_color = "White"
        g.onObjectPickUp("White", a)
        g.flush()
        self.assertAlmostEqual(a.getScale().x, 0.9)
        self.assertEqual(b.getScale().x, width)
        self.assertNotEqual(b.getPosition().x, x)
        g.onObjectPickUp("White", b)
        self.assertAlmostEqual(b.getScale().x, 0.9)

    def test_removing_a_leader_without_a_pickup_closes_the_gap(self):
        g = self.g
        for mode in ("destroy", "container"):
            g.fillTanks(16, 1, 2)
            a, b = [o for o in g.getObjects().values() if o.getGMNotes() == "dz:leader:3"]
            width, x = b.getScale().x, b.getPosition().x
            if mode == "destroy":
                a.destruct()
            else:
                bag = g.reserve("leaders")
                g.onObjectEnterContainer(bag, a)
                bag.putObject(a)
            g.flush()
            self.assertEqual(b.getScale().x, width)
            self.assertNotEqual(b.getPosition().x, x)


if __name__ == "__main__":
    unittest.main()
