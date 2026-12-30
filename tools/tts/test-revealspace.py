"""Check physical card positions after the compiled wheel scripts reveal both plans."""

import math
import unittest
from importlib import import_module
from itertools import combinations


wheel = import_module("test-wheel")
pair = import_module("test-wheel-pair")


TILE = ("Custom_Tile", 1, 1)
CARD = ("CardCustom", 2.1, 3.2)
STACK = ("Stack", 1, 1)


def obstacle(table, tag, position, shape=TILE):
    kind, width, depth = shape
    x, y, z = position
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

    def prepare(self, owner, center, count, scale=0.907):
        x, z = center
        dial = self.game.w if owner == "White" else self.game.r
        t = dial.data.Transform
        t.posX, t.posZ, t.rotY = x, z, 0
        t.scaleX = t.scaleY = t.scaleZ = scale
        self.centers.append((x, z, 2.25 * scale))
        for entry in self.game.play.plans[owner].values():
            if entry.kind == "card":
                self.game.getObjectFromGUID(entry.guid).destruct()
        self.game.play.plans[owner][2] = None
        self.game.addPiece(owner, "spice", "dz:spice")
        for i in range(count):
            name = f"{owner} {i}"
            self.cards.append(name)
            self.game.addPiece(owner, "card", name)
        return dial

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
        self.prepare("White", (0, edge), 2)
        self.prepare("Red", (0, edge - 4.1), 2)
        self.reveal(reload=True)
        cards = self.check_layout()
        for first, second in (cards[:2], cards[2:]):
            self.assertAlmostEqual(abs(first[1] - second[1]), 2.12)

    def test_rotated_compact_wheels_near_the_boundary(self):
        angle = math.radians(37)
        edge = self.game.publicRadius - 2.25 * 0.714 - 0.01
        for owner, radius, count in (("White", edge, 5), ("Red", edge - 3.25, 4)):
            center = (radius * math.sin(angle), radius * math.cos(angle))
            dial = self.prepare(owner, center, count, 0.714)
            dial.data.Transform.rotY = 118
        self.reveal()
        self.check_layout()

    def test_ordinary_single_wheel_keeps_rows_in_front(self):
        # A manually placed wheel may already sit on loose pieces.
        obstacle(self.table, "dz:troop:1:1", (0, 0.8, 0))
        for tag in ("dz:terrain:1", "dz:map", "dz:letters:1", "dz:table:6", "dz:storm"):
            obstacle(self.table, tag, (0, 0.8, 0), ("Custom_Tile", 60, 60))
        obstacle(self.table, "dz:parked:order:1", (0, -2, 4), ("Custom_Tile", 5, 5))
        self.game.w.type = "Custom_Model"
        self.game.w.getBounds = lambda: self.fail("A wheel must not block its own cards")
        self.prepare("White", (0, 0), 3, 1)
        self.reveal()
        points = self.check_layout()
        for (x, z, _), (expected_x, expected_z) in zip(points, [(-1.06, 3.97), (1.06, 3.97), (0, 7.22)]):
            self.assertAlmostEqual(x, expected_x)
            self.assertAlmostEqual(z, expected_z)

    def test_existing_card_and_locked_stack_block_extra_rows(self):
        self.prepare("White", (0, 0), 3, 1)
        card = obstacle(self.table, "", (1.8, 0.8, 7.42), CARD)
        # Use the collider center and extents, even when the origin is elsewhere.
        card.setPosition(self.table.lua.table(8, 1, 7.42))
        stack = obstacle(self.table, "dz:troop:2:1", (0, 0.8, -3.97), STACK)
        self.reveal()
        first, second, last = self.check_layout()
        self.assertAlmostEqual(first[1], 3.97)
        self.assertAlmostEqual(second[1], 3.97)
        self.assertGreater(abs(last[1] - 7.42), 3.2)
        self.assertGreater(abs(last[1] + 3.97), 2)
        self.assertEqual(stack.getPosition().z, -3.97)
        self.assertTrue(stack.getLock())

    def test_reserves_destination_of_a_card_still_moving(self):
        self.prepare("White", (0, 0), 1, 1)
        card = obstacle(self.table, "dz:treachery", (11, 0.8, 0), CARD)
        card.getPositionSmooth = lambda: self.table.lua.table(x=0, y=0.8, z=3.97)
        self.reveal(reload=True)
        point, = self.check_layout()
        self.assertGreater(abs(point[1] - 3.97), 3.2)

    def test_impossible_spread_keeps_all_pieces_private(self):
        self.prepare("White", (-2.6, 0), 2)
        self.prepare("Red", (2.6, 0), 500)
        self.reveal()
        for owner, count in (("White", 4), ("Red", 502)):
            plan = self.game.play.plans[owner]
            self.assertEqual(len(plan), count)
            for entry in plan.values():
                item = self.game.getObjectFromGUID(entry.guid)
                self.assertTrue(self.game.editable(item))
                self.assertEqual(item.zones[1].data.FogColor, owner)
            self.assertFalse(self.game.play.wheels[owner].revealed)


class BattleRevealTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pair.WheelPairTest.setUpClass()

    def fill_plan(self, owner, cards, leaders):
        seat, dial = (1, self.game.w) if owner == "White" else (2, self.game.r)
        for _ in range(2, leaders + 1):
            item = self.game.physical(owner, "leader", f"dz:leader:{seat}", seat)
            self.game.dropOn(item, dial, owner)
        names = [owner + " card"]
        for index in range(2, cards + 1):
            names.append(f"{owner} card {index}")
            item = self.game.physical(owner, "card", names[-1], seat)
            self.game.dropOn(item, dial, owner)
        return names

    def assert_frozen_plan(self, owner, count):
        plan = self.game.play.plans[owner]
        self.assertEqual(len(plan), count)
        for entry in plan.values():
            self.assertTrue(self.game.frozenPiece(self.game.getObjectFromGUID(entry.guid)))

    def launch(self, *, legacy=False, cards=1, leaders=1):
        stage = pair.WheelPairTest()
        stage.setUp()
        self.table = stage.table
        self.game = self.table.game
        x, y = (2.6, 0.93) if legacy else (3.312, 1.76)
        self.game.left.x, self.game.right.x = -x, x
        self.game.left.y = self.game.right.y = y
        names = self.fill_plan("White", cards, leaders)
        names.extend(self.fill_plan("Red", cards, leaders))
        stage.run_lua("""
            play.battle.center = {x=0, z=left.z}
            ready()
            assert(launch())
            flush(8)
            assert(w.getPosition().z == whiteHome.z and r.getPosition().x == redHome.x)
            assert(w.xml:find("SEALED") and r.xml:find("SEALED"))
        """)
        for owner in ("White", "Red"):
            self.assert_frozen_plan(owner, cards + leaders)
        self.spot = self.game.play.wheels.White.opening
        return names

    def assert_revealed_card(self, card, fanned):
        if fanned:
            self.assertGreater(card.getPosition().y, 1.45)
            self.assertLess(card.getScale().x, 1)
            self.assertFalse(card.getLock())
            self.assertIs(card.use_gravity, False)
        else:
            self.assertAlmostEqual(card.getScale().x, 1)

    def settle(self, names, *, fanned):
        self.game.flush()
        cards = [self.game.find(name) for name in names]
        for card in cards:
            self.assert_revealed_card(card, fanned)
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
        for dial, target in zip(self.game.stations(), (self.game.left, self.game.right)):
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

    def test_four_cards_and_three_leaders_reveal_the_original_pieces_after_reload(self):
        names = self.launch(cards=4, leaders=3)
        leaders = []
        for owner in ("White", "Red"):
            plan = self.game.play.plans[owner]
            leaders.extend(self.game.getObjectFromGUID(entry.guid) for entry in plan.values() if entry.kind == "leader")
        self.assertEqual(len(leaders), 6)
        self.table.reload()
        positions = self.settle(names, fanned=True)
        for leader in leaders:
            self.assertFalse(leader.isDestroyed())
            self.assertFalse(leader.getLock())
            self.assertAlmostEqual(leader.getScale().x, 1)
            self.assertLess(abs(leader.getPosition().z - self.spot.z), 3)
        self.assertEqual(len({(p.x, p.z) for p in positions}), 8)

    def test_troop_moved_into_the_first_row_before_disclosure(self):
        names = self.launch()
        spot = self.spot
        z = spot.z + 2.25 * spot.sz + 1.72
        troop = obstacle(self.table, "dz:troop:1:1", (spot.x, 0.8, z))
        white, red = self.settle(names, fanned=True)
        # The battle controls occupy the opposite side.
        self.assertGreater(white.z, z + 2.1)
        self.assertAlmostEqual(red.z, z)
        self.assertAlmostEqual(troop.getPosition().x, spot.x)
        self.assertAlmostEqual(troop.getPosition().z, z)
        self.assertTrue(troop.getLock())

    def assert_cards_clear(self, cards, center, half_size):
        x, z = center
        width, depth = half_size
        for card in cards:
            if abs(card.x - x) < 1.06 + width:
                self.assertGreaterEqual(abs(card.z - z), 1.625 + depth)

    def assert_separate_cards(self, cards):
        for a, b in combinations(cards, 2):
            if abs(a.x - b.x) < 2.1199:
                self.assertGreaterEqual(abs(a.z - b.z), 3.2499)

    def test_extra_rows_clear_the_controls_and_one_another(self):
        for legacy, count in ((False, 3), (False, 4), (True, 3), (True, 4)):
            with self.subTest(legacy=legacy, count=count):
                names = self.launch(legacy=legacy, cards=count)
                troop_z = self.spot.z + 3.97
                obstacle(self.table, "dz:troop:1:1", (self.spot.x, 0.8, troop_z))
                cards = self.settle(names, fanned=not legacy)
                self.assert_cards_clear(cards, (self.spot.x, troop_z), (0.5, 0.5))
                # Keep the outcome row and the two central buttons accessible.
                self.assert_cards_clear(cards, (0, self.spot.z - 3.13), (2.26, 0.45))
                self.assert_cards_clear(cards, (0, self.spot.z), (1.24, 1.3))
                self.assert_separate_cards(cards)

    def test_blocked_wheel_keeps_both_plans_private(self):
        for legacy in (False, True):
            with self.subTest(legacy=legacy):
                self.launch(legacy=legacy)
                obstacle(self.table, "dz:spice", (self.spot.x, 0.8, self.spot.z))
                self.game.flush()
                self.game.intact()
                self.assertAlmostEqual(self.game.w.getPosition().z, self.spot.home.z)
                self.assertAlmostEqual(self.game.r.getPosition().x, self.game.redHome.x)


if __name__ == "__main__":
    unittest.main()
