"""Deal the selected ruleset's Tech and Discovery tokens in the compiled table."""

import math
import unittest
from importlib import import_module
from itertools import combinations


supplies = import_module("test-supplies")


def token(name, back=None, *, kind="token-disc", copies=1, size=1, version=1):
    family = "gear-tokens" if kind == "token-tech" else "round-tokens"
    front = f"/published/{family}/{name}/token.jpg"
    return dict(
        asset=dict(type=kind, id=name, slug=name, name=name, data=dict(physicalSize=size)),
        front=front, back=f"/published/{family}/{back}.back/token.jpg?v={version}" if back else front,
        backMode="reference" if back else "same", count=copies,
    )


class DiscoveryTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        supplies.SuppliesTest.setUpClass()

    def setUp(self):
        self.table = supplies.SuppliesTest()
        self.table.setUp()

    def supply(self, slot, item):
        asset = item["asset"]
        self.table.slots.append(dict(slot=slot, asset=asset))
        self.table.data[f"assets/{asset['type']}/{asset['slug']}"] = item

    def bundle(self, slot, *members):
        asset = dict(type="bundle", name=slot, slug=slot.lower(), id=slot)
        self.supply(slot, dict(asset=asset, members=members))

    def deal(self):
        self.table.begin()
        self.game = self.table.game
        self.game.find("dz:map")
        return [o for o in self.game.getObjects().values() if o.getGMNotes().startswith("dz:draw:")]

    def test_discovery_piles_follow_the_back_and_keep_the_contents_secret(self):
        self.bundle("discovery", token("cistern", "hiereg", size=2, copies=2),
                    token("stash", "smuggler"), token("shrine", "hiereg", version=2))
        cases = self.deal()
        self.assertEqual(len(cases), 2)
        first = self.game.find("dz:draw:discovery:1")
        second = self.game.find("dz:draw:discovery:2")
        for case, back, count in ((first, "hiereg", 3), (second, "smuggler", 1)):
            self.assertTrue(case.getLock())
            self.assertEqual(case.getQuantity(), count)
            self.assertEqual(case.data.Name, "Custom_Model_Bag")
            self.assertEqual(case.data.CustomMesh.CustomShader.SpecularIntensity, 0)
            self.assertIn(f"/{back}.back/token.png?v=1", case.data.CustomMesh.DiffuseURL)
            for item in case.data.ContainedObjects.values():
                self.assertEqual(item.Transform.rotZ, 180)
                self.assertEqual(item.Nickname, "Discovery token")
                self.assertFalse(item.HideWhenFaceDown)
                self.assertFalse(item.CustomImage.CustomTile.Stackable)
                self.assertIn(f"/{back}.back/", item.CustomImage.ImageSecondaryURL)
        self.assertEqual(sorted(t.Transform.scaleX for t in first.data.ContainedObjects.values()), [0.7, 1.4, 1.4])

    def test_a_single_disc_needs_no_bundle(self):
        self.supply("discovery", token("station", "hiereg"))
        case, = self.deal()
        self.assertEqual(case.getQuantity(), 1)
        item = case.takeObject()
        self.assertTrue(item.is_face_down)
        self.assertIn("/station/token.png", item.data.CustomImage.ImageURL)

    def test_tech_draw_includes_custom_tech_but_keeps_distinct_prints(self):
        self.supply("custom", token("tank", kind="token-tech"))
        self.bundle("techToken", token("customs", "other", kind="token-tech"))
        case, = self.deal()
        self.assertEqual(case.getGMNotes(), "dz:draw:tech")
        self.assertEqual(case.getQuantity(), 2)
        self.assertIsNone(case.data.CustomMesh.DiffuseURL)
        self.assertIn("/generic/tech.obj", case.data.ChildObjects[1].CustomMesh.MeshURL)
        by_name = {item.Nickname: item for item in case.data.ContainedObjects.values()}
        tank = by_name["tank"]
        self.assertEqual(tank.Name, "Custom_Model")
        self.assertIn("/cases/tech.obj", tank.CustomMesh.MeshURL)
        self.assertEqual(tank.CustomMesh.ColliderURL, tank.CustomMesh.MeshURL)
        self.assertIn("/tank/token.png", tank.CustomMesh.DiffuseURL)
        self.assertEqual(tank.Transform.rotZ, 0)
        self.assertEqual(tank.Transform.scaleX, 0.975)
        alternate = by_name["customs"]
        self.assertIn("/customs/token.png", alternate.CustomImage.ImageURL)
        self.assertIn("/other.back/token.png", alternate.CustomImage.ImageSecondaryURL)

    def test_mixed_bundle_does_not_hide_unrelated_tokens_or_leak_a_front(self):
        self.bundle("discovery", token("shrine", "hiereg"), token("water", kind="token-tech"),
                    token("plate", kind="token-plate", copies=2))
        self.bundle("custom", token("ordinary", "hiereg"))
        self.assertEqual(len(self.deal()), 2)
        self.assertEqual(self.game.find("dz:draw:discovery:1").getQuantity(), 1)
        self.assertEqual(self.game.find("dz:draw:tech").getQuantity(), 1)
        extra, ordinary = self.game.find("More decks and tokens").data.ContainedObjects.values()
        self.assertIn("/plate/token.png", extra.CustomMesh.DiffuseURL)
        self.assertEqual(len(extra.ContainedObjects), 2)
        self.assertEqual(ordinary.ContainedObjects[1].Nickname, "ordinary")

    def test_return_requires_a_matching_case_and_redraw_restores_the_side(self):
        self.bundle("discovery", token("shrine", "hiereg"), token("stash", "smuggler"))
        self.supply("techToken", token("tank", kind="token-tech"))
        cases = self.deal()
        for case in cases:
            piece = case.takeObject()
            down = case.getGMNotes() != "dz:draw:tech"
            for other in cases:
                self.assertEqual(self.game.tryObjectEnterContainer(other, piece),
                                 other.getGUID() == case.getGUID())
            piece.setRotation(self.game.decode("[0,115,0]" if down else "[0,115,180]"))
            self.assertTrue(self.game.tryObjectEnterContainer(case, piece))
            self.assertEqual(piece.is_face_down, down)
            case.putObject(piece)
            redrawn = case.takeObject()
            self.game.onObjectLeaveContainer(case, redrawn)
            self.assertEqual(redrawn.is_face_down, down)
            self.assertEqual(redrawn.getRotation().y, 115)
            redrawn.setRotation(self.game.decode("[0,115,0]" if down else "[0,115,180]"))
            self.game.flush()
            self.assertEqual(redrawn.is_face_down, down)
        self.game.onLoad(self.game.onSave())
        self.game.flush()
        for case in cases:
            self.assertEqual(self.game.find(case.getGMNotes()).getQuantity(), 0)

    def test_homebrew_piles_clear_the_market_tanks_and_ring(self):
        for count in (1, 3, 6, 7, 12, 24, 50):
            with self.subTest(count=count):
                self.table.setUp()
                self.bundle("discovery", *(token(f"entry{i}", f"back{i}") for i in range(count)))
                cases = self.deal()
                self.assertEqual(len(cases), count)
                for case in cases:
                    p, r = case.getPosition(), case.getScale().x
                    self.assertGreater(math.hypot(p.x, p.z) - r, 17.84)
                    self.assertLess(math.hypot(p.x, p.z) + r, 23)
                    self.assertGreater(-p.z - r, 3.34 + 1.55)
                    self.assertGreater(p.x * math.cos(.61) + p.z * math.sin(.61), r)
                for a, b in combinations(cases, 2):
                    p, q = a.getPosition(), b.getPosition()
                    self.assertGreater(math.hypot(p.x - q.x, p.z - q.z), a.getScale().x + b.getScale().x)

    def test_no_draw_cases_without_matching_tokens(self):
        self.bundle("custom", token("ordinary", "smuggler"))
        self.assertEqual(self.deal(), [])


if __name__ == "__main__":
    unittest.main()
