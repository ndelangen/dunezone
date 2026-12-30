"""Exercise faction sheets during trades and play in the compiled TTS save."""

import json
import unittest
from itertools import combinations

from lupa.lua52 import LuaRuntime

from compiled_table import fresh_save
from test import TABLE, pick_factions, responses, start_draft, start_trade, to_python


OWN = "dz:sheet:swap:1:own"
OTHER = "dz:sheet:swap:1:other"
SHIELD = "dz:sheet:shield:1"
RED_SHIELD = "dz:sheet:shield:2"


def sheet(prefix):
    return f"https://dune.zone/published/factions/{prefix * 32}/sheet.pdf"


class ReaderTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.save = fresh_save()

    def setUp(self):
        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        fixtures = self.fixtures = responses()
        # Amber Silver shares a family with the default Amber Gold.
        fixtures["factions/" + "c" * 32] = fixtures["factions/" + "a" * 32]
        game.fetch = lambda key: json.dumps(fixtures[key])
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE)
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))
        self.deal("cb")

    def deal(self, variants):
        game = self.game
        self.lua.execute(self.save["LuaScript"])
        picks = [dict(id=prefix * 32, seat=i, ready=False) for i, prefix in enumerate(variants, 1)]
        game.onLoad(json.dumps(dict(stage="swap", count=len(picks), rule="kiss", picks=picks)))
        game.flush()
        game.Player.Red.seated = True
        game.Player.Red.steam_id = "guest"
        game.onPlayerChangeColor("Red")
        self.own = game.find("dz:swap:crest:1")
        self.theirs = game.find("dz:swap:crest:2")

    def state(self):
        return json.loads(self.game.onSave())

    def sheets(self, *expected):
        objects = [o for o in self.game.getObjects().values() if o.data.Name == "Custom_PDF"]
        actual = [(o.getGMNotes(), o.data.CustomPDF.PDFUrl) for o in objects]
        self.assertCountEqual(actual, [(tag, sheet(prefix)) for tag, prefix in expected])
        for obj in objects:
            self.assertTrue(obj.getLock())
            self.assertIs(obj.data.Hands, False)
            if obj.getGMNotes() in (SHIELD, RED_SHIELD):
                reader, other = ("White", "Red") if obj.getGMNotes() == SHIELD else ("Red", "White")
                hidden = list(obj.hidden.values())
                self.assertNotIn(reader, hidden)
                self.assertTrue({"Grey", "Black", other, "Plum"}.issubset(hidden))
            else:
                self.assertIsNone(obj.hidden)

    def compare(self):
        game = self.game
        game.dropOn(self.theirs, self.own, "Red")
        offer = game.find("dz:swap:offer:2:1")
        before = self.state()
        self.assertEqual(len(before["offers"]), 1)
        game.dropOn(offer, self.own, "Red")
        self.sheets((OWN, "c"), (OTHER, "b"))
        game.dropOn(offer, self.own)
        self.sheets((OWN, "c"), (OTHER, "b"))
        self.assertEqual(self.state(), before)
        return offer

    def play(self):
        game = self.game
        # Accepting an offer replaces both physical crests.
        game.flip(game.find("dz:swap:crest:1"))
        game.rotate(game.find("dz:swap:crest:2"), 0, True, "Red", 0)
        start_trade(game)
        self.assertNotIn("queue", self.state())
        return game.find("dz:faction:1"), game.find("dz:shield:1")

    def test_either_player_can_turn_a_public_crest_to_read_without_readying(self):
        game = self.game
        before = self.state()
        game.turn(self.own, 15, "Red")
        self.sheets((OWN, "c"))
        game.turn(self.own, -15)
        self.sheets()
        self.assertEqual(self.state(), before)

    def test_close_comparison_without_replying(self):
        self.compare()
        before = self.state()
        self.game.turn(self.own, 15)
        self.sheets()
        self.assertEqual(self.state(), before)

    def assert_offer_spacing(self, offers):
        spots = [offer.getPosition() for offer in offers]
        self.assertEqual(len({p.z for p in spots}), 3)
        for p in spots:
            self.assertLess(abs(p.x), 5)
            self.assertTrue(31 < -p.z < 36)
        for p, other in combinations(spots, 2):
            self.assertGreater((p.x - other.x)**2 + (p.z - other.z)**2, 1.4**2)

    def test_fifteen_offers_fit_at_the_receiving_seat(self):
        variants = self.fixtures["rulesets/r"]["factions"]
        for letter in "efghijklmnopq":
            variants.append(dict(variants[0], name=letter, slug=letter, familyId=letter, id=letter * 32))
        self.deal("cbdefghijklmnopq")
        game = self.game
        game.dropOn(self.theirs, self.own, "Red")
        for seat in range(3, 17):
            game.dropOn(game.find(f"dz:swap:crest:{seat}"), self.own)
        offers = [game.find(f"dz:swap:offer:{seat}:1") for seat in range(2, 17)]
        self.assert_offer_spacing(offers)
        game.dropOn(offers[-1], self.own)
        self.sheets((OWN, "c"), (OTHER, "q"))
        game.turn(offers[-1], 15)
        self.sheets()
        self.assertEqual(len(self.state()["offers"]), 14)
        game.flip(offers[0])
        self.assertFalse(self.state()["offers"])
        self.assertTrue(all(offer.isDestroyed() for offer in offers))

    def test_compare_the_selected_offer_when_two_arrive(self):
        self.deal("cbd")
        game = self.game
        game.dropOn(self.theirs, self.own, "Red")
        game.dropOn(game.find("dz:swap:crest:3"), self.own)
        before = self.state()
        self.assertEqual(len(before["offers"]), 2)
        game.dropOn(game.find("dz:swap:offer:3:1"), self.own)
        self.sheets((OWN, "c"), (OTHER, "d"))
        game.dropOn(game.find("dz:swap:offer:2:1"), self.own)
        self.sheets((OWN, "c"), (OTHER, "b"))
        self.assertEqual(self.state(), before)
        game.turn(game.find("dz:swap:offer:3:1"), 15)
        self.sheets((OWN, "c"), (OTHER, "b"))

    def test_accept_clears_comparison_and_updates_shield(self):
        self.game.flip(self.compare())
        self.sheets()
        self.assertFalse(self.state()["offers"])
        crest, shield = self.play()
        self.game.dropOn(crest, shield)
        self.sheets((SHIELD, "b"))

    def test_decline_clears_comparison_and_keeps_variant(self):
        self.game.turn(self.compare(), 15)
        self.sheets()
        self.assertFalse(self.state()["offers"])
        self.game.turn(self.own, 15)
        self.sheets((OWN, "c"))

    def test_withdrawn_offer_cannot_finish_opening(self):
        game = self.game
        game.dropOn(self.theirs, self.own, "Red")
        offer = game.find("dz:swap:offer:2:1")
        game.dropOn(offer, self.own, "White", 0)
        game.turn(offer, 15, "Red")
        self.assertFalse(self.state()["offers"])
        self.sheets()

    def test_new_deal_ignores_pending_sheet(self):
        game = self.game
        pending = []
        head = game.WebRequest.head
        game.WebRequest.head = lambda url, callback: pending.append((url, callback))
        game.turn(self.own, 15)
        game.WebRequest.head = head
        self.assertEqual([url for url, _ in pending], [sheet("c")])
        game.flip(game.find("dz:swap:redraft"))
        game.flip(game.find("dz:swap:redraft"))
        pick_factions(game)
        start_draft(game)
        before = self.state()
        self.assertEqual(before["stage"], "swap")
        for _, callback in pending:
            callback(self.lua.table(response_code=200))
        game.flush()
        self.sheets()
        self.assertEqual(self.state(), before)

    def test_a_crest_on_its_shield_toggles_only_the_readers_private_copy(self):
        game = self.game
        crest, shield = self.play()
        home = crest.getPosition()
        game.dropOn(crest, game.find("dz:shield:2"))
        self.sheets()
        game.dropOn(crest, shield, "Red")
        self.sheets((RED_SHIELD, "c"))
        guest_page = game.find(RED_SHIELD)
        self.assertAlmostEqual(crest.getPosition().x, home.x)
        self.assertAlmostEqual(crest.getPosition().z, home.z)
        game.dropOn(crest, shield)
        self.sheets((SHIELD, "c"), (RED_SHIELD, "c"))
        self.assertAlmostEqual(game.find(SHIELD).getPosition().z, -guest_page.getPosition().z)
        self.assertAlmostEqual(crest.getPosition().x, home.x)
        self.assertAlmostEqual(crest.getPosition().z, home.z)
        game.dropOn(crest, shield, "Red")
        self.sheets((SHIELD, "c"))
        game.dropOn(crest, shield)
        self.sheets()

    def test_reload_preserves_page_and_crest_can_still_close_it(self):
        game = self.game
        crest, shield = self.play()
        game.dropOn(crest, shield)
        self.sheets((SHIELD, "c"))
        game.find(SHIELD).data.CustomPDF.PDFPage = 1
        game.find(SHIELD).hidden = None
        saved = game.onSave()
        self.lua.execute(self.save["LuaScript"])
        game.onLoad(saved)
        game.flush()
        self.sheets((SHIELD, "c"))
        self.assertEqual(game.find(SHIELD).data.CustomPDF.PDFPage, 1)
        game.dropOn(game.find("dz:faction:1"), game.find("dz:shield:1"))
        self.sheets()

    def test_republished_sheet_keeps_the_current_page_on_reload(self):
        game = self.game
        crest, shield = self.play()
        game.dropOn(crest, shield)
        original = game.find(SHIELD)
        original.data.Memo = None  # Older saves only identify the faction in the URL.
        original.data.CustomPDF.PDFUrl += "?v=1234"
        saved = game.onSave()
        delayed = []
        game.WebRequest.head = lambda url, callback: delayed.append(callback)
        self.lua.execute(self.save["LuaScript"])
        game.onLoad(saved)
        game.flush()
        original.data.CustomPDF.PDFPage = 1
        [callback] = delayed
        callback(self.lua.table(response_code=200))
        game.flush()
        self.assertTrue(original.isDestroyed())
        self.sheets((SHIELD, "c"))
        self.assertEqual(game.find(SHIELD).data.CustomPDF.PDFPage, 1)

    def test_readers_share_one_lookup_after_reload_and_keep_their_own_pages(self):
        game = self.game
        crest, shield = self.play()
        requests = []
        get = game.WebRequest.get

        def intercept(url, callback):
            if "/published/files/resolve?" in url:
                requests.append((url, callback))
            else:
                get(url, callback)

        game.WebRequest.get = intercept
        path = sheet("c").removeprefix("https://dune.zone")

        def publish(digit):
            [(url, callback)] = requests
            requests.clear()
            self.assertEqual(url, "https://dune.zone/published/files/resolve?path=" + path)
            file = "/published/files/" + digit * 64 + ".pdf"
            callback(self.lua.table(response_code=200, text=json.dumps({"files": {path: file}})))
            game.flush()
            for tag, reader in ((SHIELD, "White"), (RED_SHIELD, "Red")):
                page = game.find(tag)
                self.assertEqual(page.data.CustomPDF.PDFUrl, "https://dune.zone" + file)
                self.assertNotIn(reader, page.hidden.values())
                self.assertIn("Grey", page.hidden.values())

        game.dropOn(crest, shield)
        game.dropOn(crest, shield, "Red")
        publish("a")
        saved = game.onSave()
        self.lua.execute(self.save["LuaScript"])
        game.onLoad(saved)
        game.flush()
        game.find(SHIELD).data.CustomPDF.PDFPage = 1
        game.find(RED_SHIELD).data.CustomPDF.PDFPage = 2
        publish("b")
        self.assertEqual(game.find(SHIELD).data.CustomPDF.PDFPage, 1)
        self.assertEqual(game.find(RED_SHIELD).data.CustomPDF.PDFPage, 2)

    def test_older_save_uses_variant_from_shield_texture(self):
        game = self.game
        self.play()
        saved = self.state()
        for row in saved["order"]:
            del row["id"]
        self.lua.execute(self.save["LuaScript"])
        game.onLoad(json.dumps(saved))
        game.flush()
        game.dropOn(game.find("dz:faction:1"), game.find("dz:shield:1"))
        self.sheets((SHIELD, "c"))

    def test_pending_payment_takes_priority_over_reading(self):
        game = self.game
        crest, shield = self.play()
        purse = game.find("dz:purse:1")
        before = purse.getQuantity()
        self.assertTrue(game.onObjectNumberTyped(crest, "White", 1))
        game.dropOn(crest, shield)
        self.sheets()
        self.assertEqual(purse.getQuantity(), before)
        game.dropOn(crest, shield)
        self.sheets((SHIELD, "c"))


if __name__ == "__main__":
    unittest.main()
