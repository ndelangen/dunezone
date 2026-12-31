"""Verify deck selection and retries in the compiled save, before placing the map."""

import json
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fresh_save, static_url
from test import TABLE, check_control, responses, to_python


CARD_IMAGES = "https://dune.zone/api/tts/v1/images/cards"


class SuppliesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.save = fresh_save()

    def setUp(self):
        self.data = responses()
        self.rules = self.data["rulesets/r"]
        self.slots = self.rules["slots"]
        for entry in self.slots:
            entry["asset"]["id"] = entry["asset"]["slug"]
        self.rules["defaultStorm"] = self.deck("stock")
        self.requests = []
        self.failures = {}

    def deck(self, slug, kind="storm"):
        supply = responses()["assets/deck/" + kind]
        supply["asset"].update(id=slug, slug=slug, name=slug)
        supply["members"][0]["front"] = f"/published/cards/test/{slug}.jpg"
        self.data["assets/deck/" + slug] = supply
        return supply["asset"]

    def begin(self, supplement=None):
        lua = LuaRuntime()
        game = self.game = lua.globals()
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        game.fetch = lambda key: json.dumps(self.data[key])
        lua.execute(TABLE)
        get = game.WebRequest.get

        def request(url, callback):
            key = url.split("/v1/")[1].removesuffix("?files=1").removesuffix(".json")
            self.requests.append(key)
            if key in self.failures or key not in self.data:
                status = self.failures.get(key, 404)
                game.Wait.frames(lambda: callback(lua.table_from(dict(response_code=status))))
            else:
                get(url, callback)

        game.WebRequest.get = request
        for piece in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=piece), recursive=True))
        lua.execute(self.save["LuaScript"])
        picks = [dict(id=prefix * 32, seat=i, ready=True) for i, prefix in enumerate(("a", "b"), 1)]
        saved = dict(stage="swap", count=2, rule="kiss", picks=picks)
        if supplement:
            rule = dict(id="s", slug="more", name="More", ready=False)
            self.data["catalogue"]["rulesets"].append(rule)
            self.data["rulesets/s"] = dict(ruleset=rule, slots=supplement)
            saved["extra"] = "more"
        game.onLoad(json.dumps(saved))
        game.flush()
        game.flip(game.find("dz:swap:start"))

    def show_supplies(self):
        for _ in range(5):
            if any(obj.getGMNotes() == "dz:bay:tray:storm" for obj in self.game.getObjects().values()):
                return
            self.game.turn(self.game.find("dz:setup:coin"), 15)
        self.fail("Setup did not reach the deck wells")

    def check_storm(self, name):
        self.show_supplies()
        storm = [obj for obj in self.game.getObjects().values() if obj.getGMNotes().startswith("dz:supply:storm")]
        self.assertEqual(len(storm), 1)
        self.assertEqual(json.loads(storm[0].getGMNotes().split("|")[1]), {"effect": 5})
        self.assertEqual(next(iter(storm[0].data.CustomDeck.values())).FaceURL, f"{CARD_IMAGES}/test/{name}.jpg")

    def check_retry(self, name):
        self.assertEqual(json.loads(self.game.onSave())["stage"], "swap")
        self.assertIn(name, self.game.find("dz:swap:status").data.Text.Text)
        self.assertIn("reopen", self.game.find("dz:swap:help").data.Text.Text)
        for action, label in (("start", "startTitle"), ("redraft", "back")):
            check_control(self.game.find("dz:swap:" + action), self.game.find("dz:swap:" + label), action.title())
        self.assertFalse(any(obj.getGMNotes() == "dz:map" for obj in self.game.getObjects().values()))

    def card_order(self, data):
        order = []
        for card in data.ContainedObjects.values() if data.ContainedObjects else [data]:
            sheet = card.CustomDeck[str(int(card.CardID // 100))]
            order.append((card.CardID, card.GMNotes, sheet.FaceURL, sheet.BackURL))
        return order

    def protected(self, case, size):
        deck, = case.data.ContainedObjects.values()
        self.assertEqual(deck.Name, "Deck")
        self.assertEqual(deck.Transform.rotZ, 180)
        cards = self.card_order(deck)
        self.assertEqual(len(cards), size + 1)
        self.assertEqual(to_python(deck.DeckIDs), [card[0] for card in cards])
        self.assertEqual([i for i, card in enumerate(cards) if card[1] == "dz:double-back"], [size])
        self.assertEqual(cards[-1][2], cards[-2][3])
        self.assertEqual(cards[-1][3], cards[-2][3])
        self.assertNotIn(cards[-1][0], [card[0] for card in cards[:-1]])
        return deck.Nickname or "", deck.GMNotes, cards[:-1]

    def search(self, case, size):
        expected = self.protected(case, size)
        pack = case.takeObject()
        self.game.onObjectLeaveContainer(case, pack)
        self.game.flush()
        piece = pack.remainder if size == 1 else pack
        self.assertEqual(piece.type, "Card" if size == 1 else "Deck")
        self.assertFalse(piece.isDestroyed())
        self.assertTrue(piece.is_face_down)
        actual = piece.data.Nickname or "", piece.getGMNotes(), self.card_order(piece.data)
        self.assertEqual(actual, expected)
        self.assertFalse(any(o.getGMNotes() == "dz:double-back" for o in self.game.getObjects().values()))
        return piece

    def return_to_case(self, case, piece):
        order = self.card_order(piece.data)
        expected = piece.data.Nickname or "", piece.getGMNotes(), order
        # TTS must wait for the back before it can list this deck in Search.
        self.assertFalse(self.game.tryObjectEnterContainer(case, piece))
        self.assertEqual(case.getQuantity(), 0)
        self.game.flush()
        self.assertTrue(piece.isDestroyed())
        self.assertEqual(self.protected(case, len(order)), expected)

    def test_explicit_storm_beats_custom_and_is_placed_once(self):
        self.slots.insert(0, dict(slot="custom", asset=self.deck("other")))
        self.slots.append(dict(slot="custom", asset=self.slots[1]["asset"]))
        self.begin()
        self.check_storm("storm")
        self.assertEqual(self.requests.count("assets/deck/storm"), 1)
        self.assertNotIn("assets/deck/stock", self.requests)
        self.assertEqual(len(self.game.find("More decks and tokens").data.ContainedObjects), 1)

    def test_first_all_storm_custom_deck_moves_out_of_the_spares(self):
        self.slots.pop(0)
        mixed = self.deck("mixed")
        self.data["assets/deck/mixed"]["members"].extend(self.data["assets/deck/spice"]["members"])
        for asset in (mixed, self.deck("first"), self.deck("second")):
            self.slots.append(dict(slot="custom", asset=asset))
        self.begin()
        self.check_storm("first")
        self.assertNotIn("assets/deck/stock", self.requests)
        self.assertEqual(len(self.game.find("More decks and tokens").data.ContainedObjects), 2)

    def test_deck_relief_reads_across_the_case_before_and_after_docking(self):
        self.slots.append(dict(slot="custom", asset=self.deck("bonus", "treachery")))
        self.begin()
        case = self.game.find("More decks and tokens")
        self.assertAlmostEqual(case.getRotation().y, 0)
        art = case.data.ChildObjects[1].Transform
        self.assertEqual(art.rotY, 180)
        self.assertAlmostEqual(art.scaleX, art.scaleZ)
        self.assertAlmostEqual(art.posX + 50 * art.scaleX, 0)
        self.assertAlmostEqual(art.posZ + 50 * art.scaleZ, 0)
        # The horizontal print is 100 by 49.2. Keep it inside the 1.59-inch strip.
        self.assertTrue(1 < 49.2 * art.scaleZ < 1.59 - 2 * .12)
        self.show_supplies()
        self.assertLess(case.getRotation().y, 0)
        self.assertEqual(case.data.ChildObjects[1].Transform.rotY, 180)

    def test_case_keeps_whole_decks_and_never_uses_card_art_for_its_lid(self):
        extra = self.deck("nexus", "treachery")
        self.data["assets/deck/nexus"]["members"] = [
            dict(asset=dict(type="card-custom"), count=1, front=f"/published/custom-cards/nexus/{i}.jpg")
            for i in range(4)
        ]
        self.slots.append(dict(slot="custom", asset=extra))
        self.begin()
        case = self.game.find("More decks and tokens")
        self.assertTrue(case.getLock())
        self.assertIsNot(case.interactable, False)
        self.assertEqual(case.getGMNotes(), "dz:case")
        self.assertEqual(case.data.Name, "Custom_Model_Bag")
        self.assertEqual(case.data.CustomMesh.MeshURL, static_url("/obj/vats/decks.obj"))
        self.assertEqual(case.data.CustomMesh.DiffuseURL, static_url("/obj/wells/tray.png"))
        self.assertEqual(case.data.ChildObjects[1].CustomMesh.MeshURL, static_url("/obj/decal/tarot-deck.obj"))
        self.assertEqual(case.getQuantity(), 1)
        pack = self.search(case, 4)
        self.assertEqual(pack.data.Nickname, "nexus")
        self.assertEqual(pack.getGMNotes(), "dz:supply:custom")
        self.assertEqual(pack.getQuantity(), 4)
        self.assertEqual(len({card[2] for card in self.card_order(pack.data)}), 4)
        self.assertTrue(all(card.Nickname is None for card in pack.data.ContainedObjects.values()))
        self.return_to_case(case, pack)
        self.assertEqual(self.requests.count("assets/deck/nexus"), 1)

    def test_singleton_spice_expansion_stays_in_the_case_even_when_listed_first(self):
        self.slots.insert(0, dict(slot="spiceExtras", asset=self.deck("expansion", "spice")))
        self.begin()
        self.show_supplies()
        spice = next(o for o in self.game.getObjects().values() if o.getGMNotes().startswith("dz:supply:spice"))
        self.assertEqual(next(iter(spice.data.CustomDeck.values())).FaceURL, f"{CARD_IMAGES}/test/spice.jpg")
        case = self.game.find("More decks and tokens")
        card = self.search(case, 1)
        self.assertEqual(card.data.Nickname, "expansion")
        self.assertTrue(card.getGMNotes().startswith("dz:supply:spice|"))
        self.assertIsNone(card.data.supplySlot)
        self.return_to_case(case, card)

    def test_loose_homebrew_card_returns_to_its_original_face_after_search(self):
        asset = dict(type="card-homeworld", name="Home", slug="home", id="home")
        self.slots.append(dict(slot="custom", asset=asset))
        self.data["assets/card-homeworld/home"] = dict(
            asset=asset, front="/published/cards/home/front.jpg", back="/published/cards/home/back.jpg")
        self.begin()
        case = self.game.find("More decks and tokens")
        card = self.search(case, 1)
        self.assertEqual(card.getGMNotes(), "dz:supply:custom")
        self.assertEqual(self.card_order(card.data)[0][2], f"{CARD_IMAGES}/home/front.jpg")
        self.return_to_case(case, card)

    def test_reload_protects_uncovered_homebrew_cards_from_older_saves_only_once(self):
        self.slots.append(dict(slot="custom", asset=self.deck("bonus", "treachery")))
        self.begin()
        g = self.game
        case = g.find("More decks and tokens")
        card = self.search(case, 1)
        card.setName("Local variant")
        card.setGMNotes("players' notes")
        order = self.card_order(card.data)
        # Older saves put real cards straight into the bag.
        case.putObject(card)
        saved = g.onSave()
        g.onLoad(saved)
        g.flush()
        covered = g.find("More decks and tokens")
        self.assertEqual(self.protected(covered, 1), ("Local variant", "players' notes", order))
        guid = covered.getGUID()
        g.onLoad(g.onSave())
        g.flush()
        self.assertEqual(g.find("More decks and tokens").getGUID(), guid)
        self.assertEqual(self.card_order(self.search(covered, 1).data), order)

    def test_non_storm_card_in_storm_slot_uses_stock(self):
        self.data["assets/deck/storm"]["members"].extend(self.data["assets/deck/spice"]["members"])
        self.begin()
        self.check_storm("stock")
        self.assertIn("Skipped storm", self.game.find("dz:map").data.Description)

    def test_mixed_storm_slot_prefers_custom_over_stock(self):
        self.data["assets/deck/storm"]["members"].extend(self.data["assets/deck/spice"]["members"])
        self.slots.append(dict(slot="custom", asset=self.deck("gusts")))
        self.begin()
        self.check_storm("gusts")
        self.assertNotIn("assets/deck/stock", self.requests)

    def test_unavailable_stock_fallback_never_blocks_the_deal(self):
        self.slots.pop(0)
        path = "assets/deck/stock"
        card = self.data[path]["members"][0]
        for issue, changes in (
            ("front", dict(members=[dict(card, front=None)])),
            ("back", dict(back=None)),
            ("empty", dict(members=[])),
            ("truncated", dict(membersTruncated=True)),
            ("mixed", dict(members=[card, self.data["assets/deck/spice"]["members"][0]])),
            (404, {}),
            (503, {}),
        ):
            with self.subTest(issue=issue):
                self.deck("stock")
                self.data[path].update(changes)
                if isinstance(issue, int):
                    self.failures[path] = issue
                self.begin()
                self.assertNotIn("stock", self.game.find("dz:map").data.Description)
                self.show_supplies()
                self.assertFalse(any(o.getGMNotes().startswith("dz:supply:storm") for o in self.game.getObjects().values()))

    def test_missing_face_still_blocks_a_selected_stock_deck(self):
        self.data["assets/deck/stock"]["members"][0]["front"] = None
        for slot in ("storm", "custom"):
            with self.subTest(slot=slot):
                self.slots[0] = dict(slot=slot, asset=self.rules["defaultStorm"])
                self.begin()
                self.check_retry("stock")

    def test_broken_stock_cannot_hide_a_failed_required_card(self):
        self.slots.pop(0)
        self.data["assets/deck/stock"]["back"] = None
        self.data["factions/" + "a" * 32]["data"]["extras"].append(
            dict(type="card-homeworld", slug="home", name="Home"))
        self.begin()
        self.check_retry("Home")

    def test_unavailable_explicit_storm_deck_blocks_deal(self):
        del self.data["assets/deck/storm"]
        self.begin()
        self.check_retry("storm")

    def test_missing_configured_core_deck_can_retry(self):
        value = self.data.pop("assets/deck/spice")
        self.begin()
        self.check_retry("spice")
        self.data["assets/deck/spice"] = value
        self.game.flip(self.game.find("dz:swap:start"))
        self.game.find("dz:map")

    def test_missing_card_in_core_deck_blocks_deal(self):
        self.data["assets/deck/treachery"]["members"][0]["front"] = None
        self.begin()
        self.check_retry("treachery")
        for _ in range(2):
            self.game.flip(self.game.find("dz:swap:redraft"))
        self.assertEqual(self.game.find("dz:draft:supply").getName(), "Borrow Treachery deck")

    def test_missing_supplied_faction_card_blocks_deal(self):
        ref = dict(type="card-homeworld", slug="home", name="Home")
        self.data["factions/" + "a" * 32]["data"]["extras"].append(ref)
        self.begin()
        self.check_retry("Home")

    def test_supplement_fills_broken_and_absent_core_decks(self):
        self.slots.pop(1)
        self.data["assets/deck/treachery"]["membersTruncated"] = True
        self.begin([dict(slot="spice", asset=self.deck("more-spice", "spice")),
                    dict(slot="treachery", asset=self.deck("more-tricks", "treachery"))])
        self.game.find("dz:map")
        self.show_supplies()
        self.assertTrue(any(obj.getGMNotes().startswith("dz:supply:spice") for obj in self.game.getObjects().values()))
        self.game.find("dz:supply:treachery")

    def test_intentionally_empty_slot_can_stay_empty(self):
        self.slots.pop(1)
        self.begin()
        self.assertIn("Playing without a spice deck", self.game.find("dz:map").data.Description)

    def test_missing_supplement_is_not_an_intentionally_empty_slot(self):
        missing = self.slots.pop(1)
        del self.data["assets/deck/spice"]
        self.begin([missing])
        self.check_retry("spice")


if __name__ == "__main__":
    unittest.main()
