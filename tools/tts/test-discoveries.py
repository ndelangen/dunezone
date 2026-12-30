"""Deal the selected ruleset's Tech and Discovery tokens in the compiled table."""

import json
import math
import unittest
from importlib import import_module
from itertools import combinations, product

from compiled_table import static_url


supplies = import_module("test-supplies")
IMAGES = "https://dune.zone/api/tts/v1/images"


def token(name, back=None, kind="token-disc", version=1):
    family = "gear-tokens" if kind == "token-tech" else "round-tokens"
    front = f"/published/{family}/{name}/token.jpg"
    return dict(
        asset=dict(type=kind, id=name, slug=name, name=name, data=dict(physicalSize=1)),
        front=front, back=f"/published/{family}/{back}.back/token.jpg?v={version}" if back else front,
        backMode="reference" if back else "same", count=1,
    )


def token_stack(item, copies, size=1):
    asset = dict(item["asset"], data=dict(physicalSize=size))
    return dict(item, asset=asset, count=copies)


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

    def deal(self, *, vote=False):
        faction = self.table.data["factions/" + "a" * 32]["data"]
        faction["extraPhases"] = [step for step in faction["extraPhases"] if vote and step["id"] == "vote"]
        self.table.begin()
        self.game = self.table.game
        self.game.find("dz:map")
        return [o for o in self.game.getObjects().values() if o.getGMNotes().startswith("dz:draw:")]

    def reload(self, saved):
        self.game.discardCallbacks()
        self.game.onLoad(json.dumps(saved))
        self.game.flush()

    def ready(self):
        for seat in (1, 2):
            self.game.flip(self.game.find(f"dz:order:{seat}"))

    def open_storm(self):
        self.ready()
        self.game.Player.Red.seated = True
        self.game.flip(self.game.find("dz:setup:coin"))

    def finish_storm(self):
        self.game.answerStorm()
        self.game.flush()
        self.game.Player.Red.seated = False

    def check_stowed(self, piece):
        self.assertLess(piece.getPosition().y, 0)
        self.assertTrue(piece.getLock())
        self.assertFalse(piece.interactable)
        self.assertTrue({"Grey", "Black", "White", "Red"}.issubset(piece.hidden.values()))

    def check_case(self, case, height=0.516):
        self.assertAlmostEqual(case.getPosition().y, height)
        self.assertTrue(case.getLock())
        self.assertIsNot(case.interactable, False)
        self.assertFalse(case.hidden and len(case.hidden))

    def check_slot_position(self, piece, index, height=0.516):
        # The deck case itself can be absent when no tokens are in play.
        middle = .61 + math.asin(.06 / 19.65) + .113
        p = piece.getPosition()
        self.assertAlmostEqual(p.y, height)
        self.assertAlmostEqual(math.hypot(p.x, p.z), 20.505)
        self.assertAlmostEqual(math.atan2(p.x, -p.z), middle + (index - 2) * .226 / 3)

    def legacy_token(self, case):
        # Older saves have a loose token with no record of a player draw.
        piece = case.takeObject()
        piece.setPosition(self.game.decode("[3,0.7,-2]"))
        piece.setLock(False)
        return piece

    def test_all_draw_cases_are_available_before_the_opening_storm(self):
        self.bundle("discovery", token("shrine", "hiereg"), token("stash", "smuggler"))
        self.bundle("techToken", token_stack(token("customs", kind="token-tech"), 2))
        cases = self.deal()
        self.assertEqual(len(cases), 3)
        for case in cases:
            self.check_case(case)
        discovery = self.game.find("dz:draw:discovery:1")
        drawn = discovery.takeObject()
        self.game.onObjectLeaveContainer(discovery, drawn)
        drawn.setPosition(self.game.decode("[3,0.7,-2]"))
        self.reload(json.loads(self.game.onSave()))
        self.assertTrue(drawn.is_face_down)
        self.assertEqual(supplies.to_python(drawn.getPosition()), dict(x=3, y=0.7, z=-2))
        self.assertEqual(discovery.getQuantity(), 0)
        self.open_storm()
        for case in cases:
            self.check_case(case)
        self.finish_storm()
        for case in cases:
            self.check_case(case)

    def test_extra_phase_delays_only_legacy_loose_discoveries(self):
        self.bundle("discovery", token("shrine", "hiereg"), token("stash", "smuggler"))
        cases = self.deal(vote=True)
        loose = self.legacy_token(cases[0])
        self.reload(json.loads(self.game.onSave()))
        self.open_storm()
        self.finish_storm()
        vote = self.game.find("dz:phase:1")
        self.game.turn(vote, 15)
        for case in cases:
            self.check_case(case)
        self.check_stowed(loose)
        self.ready()
        self.game.turn(vote, 30)
        self.assertAlmostEqual(loose.getPosition().y, 0.7)
        for case in cases:
            self.check_case(case)
        self.game.turn(self.game.find("dz:phase:3"), -15)
        saved = json.loads(self.game.onSave())
        self.assertEqual(saved["phaseStep"], 0)
        self.reload(saved)
        self.assertAlmostEqual(loose.getPosition().y, 0.7)
        for case in cases:
            self.check_case(case)

    def test_interrupted_deal_spawns_below_table_and_recovers_original_height(self):
        self.table.data["factions/" + "a" * 32]["data"]["rules"]["treacheryCount"] = 1
        self.supply("discovery", token("shrine", "hiereg"))
        case, = self.deal()
        y, _, _, x, z = json.loads(case.memo.removeprefix("dz:stowed:"))
        data = supplies.to_python(case.data)
        case.destruct()
        saved = json.loads(self.game.onSave())
        data["Transform"].update(posX=x, posY=y, posZ=z)
        saved["queue"] = [data]
        spawned = []
        spawn = self.game.spawnObjectData

        def capture(params):
            if params.data.GMNotes == data["GMNotes"]:
                spawned.append(params.data.Transform.posY)
            return spawn(params)

        self.game.spawnObjectData = capture
        self.reload(saved)
        self.assertEqual(len(spawned), 1)
        self.assertLess(spawned[0], 0)
        case = self.game.find(data["GMNotes"])
        self.check_stowed(case)
        self.reload(json.loads(self.game.onSave()))
        self.check_stowed(case)
        self.game.turn(self.game.find("dz:setup:coin"), 15)
        self.check_case(case)
        self.check_slot_position(case, 1)

    def test_interrupted_legacy_queue_unparks_discovery_cases_during_placement(self):
        self.supply("discovery", token("station", "hiereg"))
        case, = self.deal()
        data = supplies.to_python(case.getData())
        data["Transform"]["posY"] = 0.516 - 5
        case.destruct()
        saved = json.loads(self.game.onSave())
        saved["queue"] = [data]
        self.reload(saved)
        self.check_case(self.game.find("dz:draw:discovery:1"))

    def test_legacy_setup_stows_loose_tokens_without_repacking_or_moving_them(self):
        self.supply("discovery", token("shrine", "hiereg"))
        case, = self.deal()
        case.memo = ""
        case.setPosition(self.game.decode("[18,0.69,-8]"))
        case.interactable = True
        case.setInvisibleTo(self.game.decode("[]"))
        piece = self.legacy_token(case)
        old = self.game.find("dz:map")
        old.data.Name = "backgammon_piece_white"
        old.data.CustomMesh = None
        saved = json.loads(self.game.onSave())
        saved.pop("discoveriesShown", None)
        self.game.onLoad(json.dumps(saved))
        # A legacy board can spend several frames waiting for its replacement.
        self.assertFalse(old.isDestroyed())
        self.check_case(case, height=0.69)
        self.check_stowed(piece)
        self.game.flush()
        self.assertTrue(old.isDestroyed())
        self.check_case(case, height=0.69)
        self.check_stowed(piece)
        saved["map"] = self.game.find("dz:map").getGUID()
        saved["opening"]["index"] = len(saved["opening"]["steps"]) + 1
        saved["phaseStep"] = len(saved["phases"])
        self.reload(saved)
        self.check_case(case, height=0.69)
        self.assertEqual(case.getQuantity(), 0)
        self.assertAlmostEqual(piece.getPosition().y, 0.7)
        self.assertEqual((piece.getPosition().x, piece.getPosition().z), (3, -2))
        self.assertFalse(piece.getLock())
        self.assertTrue(piece.interactable)

    def test_no_spice_blow_phase_releases_legacy_loose_tokens_at_end_of_setup(self):
        self.table.data["catalogue"]["phases"] = []
        self.supply("discovery", token("station", "hiereg"))
        case, = self.deal()
        loose = self.legacy_token(case)
        self.reload(json.loads(self.game.onSave()))
        self.check_case(case)
        self.check_stowed(loose)
        self.open_storm()
        self.finish_storm()
        self.check_case(case)
        self.assertAlmostEqual(loose.getPosition().y, 0.7)

    def test_discovery_piles_follow_the_back_and_keep_the_contents_secret(self):
        self.bundle("discovery", token_stack(token("cistern", "hiereg"), 2, size=2),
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
            self.assertEqual(case.data.ChildObjects[1].CustomMesh.DiffuseURL,
                             f"{IMAGES}/round-tokens/{back}.back/token.jpg?v=1")
            for item in case.data.ContainedObjects.values():
                self.assertEqual(item.Transform.rotZ, 180)
                self.assertEqual(item.Nickname, "Discovery token")
                self.assertFalse(item.HideWhenFaceDown)
                self.assertFalse(item.CustomImage.CustomTile.Stackable)
                self.assertIn(f"/{back}.back/", item.CustomImage.ImageSecondaryURL)
        self.assertEqual(sorted(t.Transform.scaleX for t in first.data.ContainedObjects.values()), [0.4, 0.8, 0.8])

    def test_piles_follow_publications_even_when_the_same_file_serves_two_backs(self):
        first, second = token("a", "gold"), token("b", "silver")
        revised = token("c", "gold", version=2)
        self.bundle("discovery", first, second, revised)
        shared = "/published/files/" + "a" * 64 + ".jpg"
        self.table.data["assets/bundle/discovery"]["files"] = {
            first["back"]: shared, second["back"]: shared, revised["back"]: "/published/files/" + "b" * 64 + ".jpg"
        }
        cases = self.deal()
        self.assertEqual(sorted(case.getQuantity() for case in cases), [1, 2])
        for case in cases:
            self.assertEqual(case.data.ChildObjects[1].CustomMesh.DiffuseURL, "https://dune.zone" + shared)

    def test_a_single_disc_needs_no_bundle(self):
        self.supply("discovery", token("station", "hiereg"))
        case, = self.deal()
        self.assertEqual(case.getQuantity(), 1)
        self.open_storm()
        self.finish_storm()
        item = case.takeObject()
        self.assertTrue(item.is_face_down)
        self.assertEqual(item.data.CustomImage.ImageURL, f"{IMAGES}/round-tokens/station/token.jpg")

    def check_stock_row(self, slots, brightness):
        pieces = [o for o in self.game.getObjects().values()
                  if o.getGMNotes().startswith(("dz:draw:", "dz:draw-slot:"))]
        self.assertEqual(len(pieces), 3)
        guids = []
        for index, (present, title, symbol) in enumerate(slots, 1):
            name = title + " tokens" if present else f"dz:draw-slot:{index}"
            piece = self.game.find(name)
            guids.append(piece.getGUID())
            if present:
                self.check_case(piece)
                self.assertEqual(piece.data.Name, "Custom_Model_Bag")
                self.assertEqual(piece.getQuantity(), 1)
            else:
                self.assertEqual(piece.data.Name, "Custom_Model")
                self.assertIsNone(piece.data.Bag)
                self.assertIsNone(piece.data.ContainedObjects)
                self.assertTrue(piece.getLock())
                self.assertIs(piece.interactable, False)
                self.assertIs(piece.data.DragSelectable, False)
                self.assertIs(piece.data.Tooltip, False)
                self.assertFalse(piece.hidden and len(piece.hidden))
            self.assertEqual(piece.data.CustomMesh.MeshURL, static_url("/obj/vats/draw.obj"))
            self.assertEqual(piece.data.CustomMesh.ColliderURL, static_url("/obj/vats/draw-collider.obj"))
            mark = piece.data.ChildObjects[1]
            self.assertEqual(mark.CustomMesh.MeshURL, static_url(f"/obj/{symbol}.obj"))
            ink = mark.ColorDiffuse
            brightness[present].append((ink.r + ink.g + ink.b) * ink.a)
            self.check_slot_position(piece, index)
        return guids

    def supply_stock_slots(self, slots):
        if slots[1][0]:
            self.supply("techToken", token("customs", kind="token-tech"))
        members = []
        # Supply the backs in reverse to catch layouts based on bundle order.
        for present, title, symbol in (slots[2], slots[0]):
            if present:
                member = token(title, title)
                member["asset"]["data"]["backKey"] = f"/vector/{symbol}.svg"
                members.append(member)
        if members:
            self.bundle("discovery", *members)

    def reload_stock_slots(self):
        # TTS saves the lock but resets interaction when loading the table.
        for piece in self.game.getObjects().values():
            if piece.getGMNotes().startswith("dz:draw-slot:"):
                piece.interactable = True
        self.reload(json.loads(self.game.onSave()))

    def test_stock_slots_keep_their_positions_and_dim_missing_tokens_after_reload(self):
        brightness = {True: [], False: []}
        for hiereg, tech, smuggler in product((True, False), repeat=3):
            with self.subTest(tech=tech, hiereg=hiereg, smuggler=smuggler):
                self.table.setUp()
                slots = [(hiereg, "Hiereg", "emblem/fremen"), (tech, "Tech", "decal/sun-gear"),
                         (smuggler, "Smuggler", "emblem/guild")]
                self.supply_stock_slots(slots)
                cases = self.deal()
                self.assertEqual(len(cases), sum((hiereg, tech, smuggler)))
                guids = self.check_stock_row(slots, brightness)
                self.open_storm()
                self.finish_storm()
                self.assertEqual(self.check_stock_row(slots, brightness), guids)
                self.reload_stock_slots()
                self.assertEqual(self.check_stock_row(slots, brightness), guids)
        self.assertLess(max(brightness[False]), min(brightness[True]))

    def test_round_cases_from_old_saves_fit_their_slots_even_without_a_name(self):
        member = token("stash", "smuggler")
        member["asset"]["data"]["backKey"] = "/vector/emblem/guild.svg"
        self.supply("discovery", member)
        self.supply("techToken", token("customs", kind="token-tech"))
        cases = self.deal()
        for piece in cases:
            piece.data.CustomMesh.MeshURL = "https://dune.zone/obj/cases/reserve.obj"
            piece.setScale(self.game.decode("[0.963, 0.38, 0.963]"))
        discovery = self.game.find("dz:draw:discovery:1")
        discovery.setName("Discovery tokens")
        discovery.setPosition(self.game.decode("[1,0.69,2]"))
        self.reload(json.loads(self.game.onSave()))
        self.check_slot_position(discovery, 3, height=0.69)
        self.check_slot_position(self.game.find("dz:draw-slot:1"), 1)
        for piece in cases:
            self.assertLess(piece.getScale().x, 0.76)
            self.assertEqual(piece.getQuantity(), 1)

    def test_distinct_prints_with_the_same_emblem_keep_their_own_backs(self):
        items = [token("a", "gold"), token("b", "silver")]
        for item in items:
            item["asset"]["data"]["backKey"] = "/vector/emblem/fremen.svg"
        self.bundle("discovery", *items)
        cases = self.deal()
        self.assertEqual(len(cases), 2)
        for i, back in enumerate(["gold", "silver"], start=1):
            case = self.game.find(f"dz:draw:discovery:{i}")
            self.assertIn(f"/{back}.back/", case.data.ChildObjects[1].CustomMesh.DiffuseURL)

    def test_tech_draw_includes_custom_tech_but_keeps_distinct_prints(self):
        self.supply("custom", token("tank", kind="token-tech"))
        self.bundle("techToken", token("customs", "other", kind="token-tech"))
        case, = self.deal()
        self.assertEqual(case.getGMNotes(), "dz:draw:tech")
        self.check_case(case)
        deck = self.game.find("More decks and tokens")
        self.assertAlmostEqual(case.getRotation().y, deck.getRotation().y)
        self.assertAlmostEqual(math.hypot(case.getPosition().x, case.getPosition().z), 20.505)
        self.assertEqual(case.getQuantity(), 2)
        self.assertEqual(case.data.CustomMesh.DiffuseURL, static_url("/obj/wells/tray.png"))
        self.assertEqual(case.data.ChildObjects[1].CustomMesh.MeshURL, static_url("/obj/decal/sun-gear.obj"))
        by_name = {item.Nickname: item for item in case.data.ContainedObjects.values()}
        tank = by_name["tank"]
        self.assertEqual(tank.Name, "Custom_Model")
        self.assertEqual(tank.CustomMesh.MeshURL, static_url("/obj/cases/tech.obj"))
        self.assertEqual(tank.CustomMesh.ColliderURL, tank.CustomMesh.MeshURL)
        self.assertEqual(tank.CustomMesh.DiffuseURL, f"{IMAGES}/gear-tokens/tank/token.jpg")
        self.assertEqual(tank.Transform.rotZ, 0)
        self.assertEqual(tank.Transform.scaleX, 0.975)
        alternate = by_name["customs"]
        self.assertEqual(alternate.CustomImage.ImageURL, f"{IMAGES}/gear-tokens/customs/token.jpg")
        self.assertEqual(alternate.CustomImage.ImageSecondaryURL, f"{IMAGES}/gear-tokens/other.back/token.jpg?v=1")

    def test_mixed_bundle_does_not_hide_unrelated_tokens_or_leak_a_front(self):
        self.bundle("discovery", token("shrine", "hiereg"), token("water", kind="token-tech"),
                    token_stack(token("plate", kind="token-plate"), 2))
        self.bundle("custom", token("ordinary", "hiereg"))
        self.table.slots.append(dict(slot="custom", asset=self.table.deck("surprise", "treachery")))
        self.assertEqual(len(self.deal()), 2)
        self.assertEqual(self.game.find("dz:draw:discovery:1").getQuantity(), 1)
        self.assertEqual(self.game.find("dz:draw:tech").getQuantity(), 1)
        case = self.game.find("More decks and tokens")
        extra, ordinary, deck = case.data.ContainedObjects.values()
        self.assertEqual(extra.CustomMesh.DiffuseURL, f"{IMAGES}/round-tokens/plate/token.jpg")
        self.assertEqual(len(extra.ContainedObjects), 2)
        self.assertEqual(ordinary.ContainedObjects[1].Nickname, "ordinary")
        self.assertEqual(deck.ContainedObjects[2].GMNotes, "dz:double-back")
        bundle = case.takeObject()
        self.game.onObjectLeaveContainer(case, bundle)
        self.game.flush()
        self.assertEqual(bundle.getQuantity(), 2)
        self.assertTrue(self.game.tryObjectEnterContainer(case, bundle))
        case.putObject(bundle)
        self.assertEqual(case.getQuantity(), 3)
        self.assertEqual(len(case.data.ContainedObjects[3].ContainedObjects), 2)

    def test_return_requires_a_matching_case_and_redraw_restores_the_side(self):
        self.bundle("discovery", token("shrine", "hiereg"), token("stash", "smuggler"))
        self.supply("techToken", token("tank", kind="token-tech"))
        cases = self.deal()
        self.open_storm()
        self.finish_storm()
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

    def check_ring_clearance(self, cases):
        deck = self.game.find("More decks and tokens")
        middle = -math.radians(deck.getRotation().y)
        for case in cases:
            p, scale = case.getPosition(), case.getScale().x
            r = .795 * scale
            self.assertAlmostEqual(case.getRotation().y, -math.degrees(math.atan2(p.x, -p.z)))
            self.assertGreater(math.hypot(p.x, p.z) - r, 19.709)
            self.assertLess(math.hypot(p.x, p.z) + r, 21.301)
            self.assertLess(abs(math.atan2(p.x, -p.z) - middle) + .113 / 3 * scale, .1131)
            self.assertGreater(-p.z - r, 3.34 + 1.55)

    def check_case_spacing(self, cases):
        for a, b in combinations(cases, 2):
            p, q = a.getPosition(), b.getPosition()
            scale = a.getScale().x + b.getScale().x
            if abs(math.hypot(p.x, p.z) - math.hypot(q.x, q.z)) < .795 * scale:
                self.assertGreater(math.hypot(p.x - q.x, p.z - q.z), .74 * scale)

    def test_homebrew_piles_clear_the_market_tanks_and_ring(self):
        for count in (1, 2, 3, 4, 6, 7, 12, 24, 50):
            with self.subTest(count=count):
                self.table.setUp()
                self.bundle("discovery", *(token(f"entry{i}", f"back{i}") for i in range(count)))
                self.supply("techToken", token("tank", kind="token-tech"))
                cases = self.deal()
                self.assertEqual(len(cases), count + 1)
                self.open_storm()
                self.finish_storm()
                self.check_ring_clearance(cases)
                self.check_case_spacing(cases)

    def test_no_draw_cases_without_matching_tokens(self):
        self.bundle("custom", token("ordinary", "smuggler"))
        self.assertEqual(self.deal(), [])


if __name__ == "__main__":
    unittest.main()
