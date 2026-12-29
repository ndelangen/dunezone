"""Run python tools/tts/test-sheets.py to check native faction sheets without a server."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, pick_factions, responses, start_draft, to_python


REVISION = "a1" * 16


def sheet(prefix):
    return f"https://dune.zone/published/factions/{prefix * 32}/sheet.pdf"


class SheetTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

    def setUp(self):
        fixtures = self.fixtures = responses()
        variants = fixtures["rulesets/r"]["factions"]
        for row in variants:
            row["sheet"] = f"/published/factions/{row['id']}/sheet.pdf?v={REVISION}"
        variants.append(dict(variants[-1], id="../bad", slug="zinc", familyId="Zinc", name="Zinc"))
        self.variants = variants
        self.load()

    def load(self):
        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        game.fetch = lambda key: json.dumps(self.fixtures[key])
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE)
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))
        lua.execute(self.save["LuaScript"])
        game.onLoad(json.dumps(dict(stage="draft", count=2, rule="kiss")))
        game.flush()
        self.requests = []
        game.WebRequest.head = lambda url, callback: self.requests.append(url)
        game.WebRequest.get = lambda url, callback: self.requests.append(url)

    def state(self):
        return json.loads(self.game.onSave())

    def drop(self, crest, target="dz:draft:eye"):
        game = self.game
        game.dropOn(game.find(f"dz:draft:crest:{crest}"), game.find(target))

    def check_sheet(self, url=None):
        actual = [
            (obj.getGMNotes(), obj.data.CustomPDF.PDFUrl)
            for obj in self.game.getObjects().values() if obj.data.Name == "Custom_PDF"
        ]
        self.assertEqual(self.requests, [])
        self.assertEqual(actual, [("dz:sheet:draft", url)] if url else [])

    def test_one_large_page_keeps_its_place_across_filters(self):
        game = self.game
        self.drop(1)
        eye = game.find("dz:draft:eye").getPosition()
        game.toggleFactions(game.find("dz:draft:search"), "White", False)
        game.flush()
        game.onChat("!find Jade", game.Player.White)
        self.check_sheet(sheet("a") + "?v=" + REVISION)
        page = game.find("dz:sheet:draft")
        self.assertEqual(page.getScale().x, 3)
        self.assertAlmostEqual(page.getPosition().x, eye.x)
        self.assertAlmostEqual(page.getPosition().z, eye.z)

    def test_preview_selected_variant_replace_and_close_on_the_page(self):
        self.game.turn(self.game.find("dz:draft:crest:1"), 15)
        before = self.state()
        self.drop(1)
        self.check_sheet(sheet("c") + "?v=" + REVISION)
        self.drop(2, "dz:sheet:draft")
        self.check_sheet(sheet("b") + "?v=" + REVISION)
        self.drop(2, "dz:sheet:draft")
        self.check_sheet()
        self.assertEqual(self.state(), before)

    def test_caption_identifies_the_open_variant_after_turning_its_crest(self):
        game = self.game
        caption = game.find("dz:draft:sheet").data.Text
        self.drop(1)
        game.turn(game.find("dz:draft:crest:1"), 15)
        self.assertIn("Gold", caption.Text)
        self.drop(1)
        self.assertIn("Silver", caption.Text)
        self.drop(1)
        self.assertEqual(caption.Text, "")

    def test_pool_crest_previews_current_variant_without_switching_pages(self):
        game = self.game
        game.flip(game.find("Amber / Gold"))
        game.toggleFactions(game.find("dz:draft:search"), "White", False)
        game.flush()
        game.turn(game.find("dz:draft:crest:1"), 15)
        game.onChat("!find Jade", game.Player.White)
        before = self.state()
        game.dropOn(game.find("dz:draft:pool:" + "a" * 32), game.find("dz:draft:eye"))
        self.check_sheet(sheet("c") + "?v=" + REVISION)
        self.assertEqual(self.state(), before)

    def test_invalid_faction_id_never_opens_a_sheet(self):
        game = self.game
        game.toggleFactions(game.find("dz:draft:search"), "White", False)
        game.flush()
        before = self.state()
        self.drop(4)
        self.check_sheet()
        self.assertEqual(self.state(), before)

    def test_missing_unsafe_and_mismatched_editions_are_refused(self):
        valid = self.variants[0]["sheet"]
        for bad in (False, "https://example.com" + valid, valid + "&x=1", self.variants[1]["sheet"]):
            with self.subTest(bad=bad):
                self.variants[0]["sheet"] = bad
                self.load()
                before = self.state()
                self.drop(1)
                self.check_sheet()
                self.assertEqual(self.state(), before)

    def test_old_catalogue_uses_canonical_address_without_probe(self):
        del self.variants[0]["sheet"]
        self.load()
        self.drop(1)
        self.check_sheet(sheet("a"))

    def test_deal_clears_the_sheet(self):
        pick_factions(self.game)
        self.drop(1)
        self.check_sheet(sheet("a") + "?v=" + REVISION)
        start_draft(self.game)
        self.assertEqual(self.state()["stage"], "swap")
        self.check_sheet()


if __name__ == "__main__":
    unittest.main()
