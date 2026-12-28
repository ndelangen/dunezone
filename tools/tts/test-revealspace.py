"""Check physical card positions after the compiled wheel scripts open both cases."""

import math
import unittest
from importlib import import_module
from itertools import combinations


wheel = import_module("test-wheel")
pair = import_module("test-wheel-pair")


def obstacle(table, tag, x, z, width=1, depth=1, kind="Custom_Tile", y=0.8):
    data = dict(Name=kind, GMNotes=tag, Locked=True, Transform=dict(posX=x, posY=y, posZ=z))
    piece = table.game.spawnObjectData(table.lua.table_from(dict(data=data), recursive=True))
    center = piece.getPosition()
    size = table.lua.table(x=width, z=depth)
    piece.getBounds = lambda: table.lua.table(center=center, size=size)
    return piece


class RevealSpaceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        wheel.WheelTest.setUpClass()

    def setUp(self):
        self.table = wheel.WheelTest()
        self.table.setUp()
        self.game = self.table.game
        self.centers = []
        self.cards = []

    def prepare(self, owner, x, z, count, scale=0.907, yaw=0):
        dial, case = (self.game.w, self.game.wc) if owner == "White" else (self.game.r, self.game.rc)
        t = dial.data.Transform
        t.posX, t.posZ, t.rotY = x, z, yaw
        t.scaleX = t.scaleY = t.scaleZ = scale
        self.centers.append((x, z, 2.25 * scale))
        pieces = [dict(GMNotes="dz:leader:1" if owner == "White" else "dz:leader:2"), dict(GMNotes="dz:spice")]
        for i in range(count):
            name = f"{owner} {i}"
            self.cards.append(name)
            pieces.append(dict(Name="CardCustom", GMNotes=name, Transform=dict(rotZ=180)))
        case.data.ContainedObjects = self.table.lua.table_from(pieces, recursive=True)

    def reveal(self, reload=False):
        if len(self.centers) == 1:
            self.game.r.setPosition(self.table.lua.table(15, 1, 0))
        self.assertTrue(self.game.flipWheel(self.game.w, "White"))
        if len(self.centers) == 2:
            self.assertTrue(self.game.flipWheel(self.game.r, "Red"))
        if reload:
            self.game.flush(15)
            self.table.reload()
        self.game.flush()

    def check_layout(self):
        cards = []
        for name in self.cards:
            card = self.game.find(name)
            p, rotation = card.getPosition(), card.getRotation()
            self.assertEqual(rotation.z, 0)
            self.assertLessEqual(math.hypot(p.x, p.z) + math.hypot(1.06, 1.625), self.game.publicRadius + 0.00001)
            a = math.radians(rotation.y)
            cards.append((p.x, p.z, a))
            for x, z, radius in self.centers:
                # The closest point on the card must be outside either wheel.
                u = abs((p.x - x) * math.cos(a) - (p.z - z) * math.sin(a))
                v = abs((p.x - x) * math.sin(a) + (p.z - z) * math.cos(a))
                distance = math.hypot(max(0, u - 1.06), max(0, v - 1.625))
                self.assertGreaterEqual(distance + 0.0001, radius)
        for (x, z, a), (other_x, other_z, b) in combinations(cards, 2):
            self.assertAlmostEqual(math.sin(a - b), 0)
            u = abs((x - other_x) * math.cos(a) - (z - other_z) * math.sin(a))
            v = abs((x - other_x) * math.sin(a) + (z - other_z) * math.cos(a))
            self.assertTrue(u >= 2.1199 or v >= 3.2499, (x, z, other_x, other_z))
        return cards

    def test_tangent_pair_keeps_both_cards_clear_after_reload(self):
        edge = self.game.publicRadius - 2.25 * 0.907 - 0.01
        self.prepare("White", 0, edge, 2)
        self.prepare("Red", 0, edge - 4.1, 2)
        self.reveal(reload=True)
        cards = self.check_layout()
        for first, second in (cards[:2], cards[2:]):
            self.assertAlmostEqual(abs(first[1] - second[1]), 2.12)

    def test_rotated_compact_wheels_near_the_boundary(self):
        angle = math.radians(37)
        edge = self.game.publicRadius - 2.25 * 0.714 - 0.01
        for owner, radius, count in (("White", edge, 5), ("Red", edge - 3.25, 4)):
            self.prepare(owner, radius * math.sin(angle), radius * math.cos(angle), count, 0.714, 118)
        self.reveal()
        self.check_layout()

    def test_ordinary_single_wheel_keeps_rows_in_front(self):
        # A manually placed wheel may already sit on loose pieces.
        obstacle(self.table, "dz:troop:1:1", 0, 0)
        for tag in ("dz:terrain:1", "dz:map", "dz:letters:1", "dz:table:6", "dz:storm"):
            obstacle(self.table, tag, 0, 0, 60, 60)
        obstacle(self.table, "dz:parked:order:1", 0, 4, 5, 5, y=-2)
        self.game.w.type = "Custom_Model"
        self.game.w.getBounds = lambda: self.fail("A wheel must not block its own cards")
        self.prepare("White", 0, 0, 3, 1)
        self.reveal()
        points = self.check_layout()
        for (x, z, _), (expected_x, expected_z) in zip(points, [(-1.06, 3.97), (1.06, 3.97), (0, 7.22)]):
            self.assertAlmostEqual(x, expected_x)
            self.assertAlmostEqual(z, expected_z)

    def test_existing_card_and_locked_stack_block_extra_rows(self):
        self.prepare("White", 0, 0, 3, 1)
        card = obstacle(self.table, "", 1.8, 7.42, 2.1, 3.2, "CardCustom")
        # Use the collider center and extents, even when the origin is elsewhere.
        card.setPosition(self.table.lua.table(8, 1, 7.42))
        stack = obstacle(self.table, "dz:troop:2:1", 0, -3.97, kind="Stack")
        self.reveal()
        first, second, last = self.check_layout()
        self.assertAlmostEqual(first[1], 3.97)
        self.assertAlmostEqual(second[1], 3.97)
        self.assertGreater(abs(last[1] - 7.42), 3.2)
        self.assertGreater(abs(last[1] + 3.97), 2)
        self.assertEqual(stack.getPosition().z, -3.97)
        self.assertTrue(stack.getLock())

    def test_reserves_destination_of_a_card_still_moving(self):
        self.prepare("White", 0, 0, 1, 1)
        card = obstacle(self.table, "dz:treachery", 11, 0, 2.1, 3.2, "CardCustom")
        card.getPositionSmooth = lambda: self.table.lua.table(x=0, y=0.8, z=3.97)
        self.reveal(reload=True)
        point, = self.check_layout()
        self.assertGreater(abs(point[1] - 3.97), 3.2)

    def test_impossible_spread_keeps_both_cases_intact(self):
        self.prepare("White", -2.6, 0, 2)
        self.prepare("Red", 2.6, 0, 500)
        self.reveal()
        for case, owner, count in ((self.game.wc, "White", 4), (self.game.rc, "Red", 502)):
            self.assertEqual(case.getQuantity(), count)
            self.assertTrue(case.interactable)
            self.assertFalse(self.game.play.wheels[owner].revealed)


class BattleRevealTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pair.WheelPairTest.setUpClass()

    def launch(self, *, legacy=False, cards=1):
        stage = pair.WheelPairTest()
        stage.setUp()
        self.table = stage.table
        self.game = self.table.game
        x, y = (2.6, 0.93) if legacy else (3.312, 1.76)
        self.game.left.x, self.game.right.x = -x, x
        self.game.left.y = self.game.right.y = y
        names = []
        for owner, case in (("White", self.game.wc), ("Red", self.game.rc)):
            names.append(owner + " card")
            for index in range(2, cards + 1):
                names.append(f"{owner} card {index}")
                case.data.ContainedObjects[index + 1] = self.table.lua.table(
                    Name="CardCustom", GMNotes=names[-1], Transform=self.table.lua.table(rotZ=180)
                )
        stage.run_lua("""
            play.battle.center = {x=0, z=left.z}
            ready()
            assert(launch())
            flush(8)
            assert(w.getPosition().z == whiteHome.z and r.getPosition().x == redHome.x)
            assert(w.xml:find("SEALED") and r.xml:find("SEALED"))
        """)
        for case in (self.game.wc, self.game.rc):
            self.assertEqual(case.getQuantity(), cards + 1)
        self.spot = self.game.play.wheels.White.opening
        return names

    def settle(self, names, *, fanned):
        self.game.flush()
        cards = [self.game.find(name) for name in names]
        for card in cards:
            if fanned:
                self.assertGreater(card.getPosition().y, 1.5)
                self.assertLess(card.getScale().x, 1)
                self.assertFalse(card.getLock())
                self.assertIs(card.use_gravity, False)
            else:
                self.assertAlmostEqual(card.getScale().x, 1)
        self.game.Wheel.settleBattle(self.game.play)
        self.game.flush()
        for card in cards:
            self.assertFalse(card.getLock())
            self.assertAlmostEqual(card.getScale().x, 1)
            self.assertAlmostEqual(card.getScale().z, 1)
            if fanned:
                self.assertIs(card.use_gravity, True)
        return [card.getPosition() for card in cards]

    def test_two_card_fans_restore_full_rows_after_reload(self):
        names = self.launch(cards=2)
        self.game.flush(2)
        for dial, target in ((self.game.w, self.game.left), (self.game.r, self.game.right)):
            self.assertAlmostEqual(dial.getPosition().x, target.x)
            self.assertAlmostEqual(dial.getPosition().z, target.z)
        for name in names:
            self.game.find(name).use_gravity = True
        self.table.reload()
        positions = self.settle(names, fanned=True)
        for cards, target in ((positions[:2], self.game.left), (positions[2:], self.game.right)):
            for card, offset in zip(cards, (-1.06, 1.06)):
                self.assertAlmostEqual(card.x, target.x + offset)
                self.assertAlmostEqual(card.z, target.z + 3.97)

    def test_troop_moved_into_the_first_row_before_disclosure(self):
        names = self.launch()
        spot = self.spot
        z = spot.z + 2.25 * spot.sz + 1.72
        troop = obstacle(self.table, "dz:troop:1:1", spot.x, z)
        white, red = self.settle(names, fanned=True)
        # The battle controls occupy the opposite side.
        self.assertGreater(white.z, z + 2.1)
        self.assertAlmostEqual(red.z, z)
        self.assertAlmostEqual(troop.getPosition().x, spot.x)
        self.assertAlmostEqual(troop.getPosition().z, z)
        self.assertTrue(troop.getLock())

    def test_extra_rows_clear_the_controls_and_one_another(self):
        for legacy, count in ((False, 3), (False, 5), (True, 3), (True, 5)):
            with self.subTest(legacy=legacy, count=count):
                names = self.launch(legacy=legacy, cards=count)
                z = self.spot.z
                obstacle(self.table, "dz:troop:1:1", self.spot.x, z + 3.97)
                cards = self.settle(names, fanned=not legacy and count <= 3)
                # The outcome row and the two central buttons must stay accessible.
                for card in cards:
                    if abs(card.x - self.spot.x) < 1.06 + 0.5:
                        self.assertGreaterEqual(abs(card.z - z - 3.97), 1.625 + 0.5)
                    for center, half_width, half_depth in ((z - 3.13, 2.26, 0.45), (z, 1.24, 1.3)):
                        if abs(card.x) < 1.06 + half_width:
                            self.assertGreaterEqual(abs(card.z - center), 1.625 + half_depth)
                for a, b in combinations(cards, 2):
                    if abs(a.x - b.x) < 2.1199:
                        self.assertGreaterEqual(abs(a.z - b.z), 3.2499)

    def test_blocked_wheel_stays_private_without_revealing_either_case(self):
        for legacy in (False, True):
            with self.subTest(legacy=legacy):
                self.launch(legacy=legacy)
                obstacle(self.table, "dz:spice", self.spot.x, self.spot.z)
                self.game.flush()
                self.game.intact()
                self.assertAlmostEqual(self.game.w.getPosition().z, self.spot.home.z)
                self.assertAlmostEqual(self.game.r.getPosition().x, self.game.redHome.x)


if __name__ == "__main__":
    unittest.main()
