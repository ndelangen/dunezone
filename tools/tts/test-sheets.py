"""Run python tools/tts/test-sheets.py to check native faction sheets without a server."""

import json
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fixture_script, fresh_save
from test import TABLE, click_control, pick_factions, responses, start_draft, to_python


REVISION = "a1" * 16
RESOLVE = "https://dune.zone/published/files/resolve?path="


def sheet(prefix):
    return f"https://dune.zone/published/factions/{prefix * 32}/sheet.pdf"


class SheetTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.save = fresh_save()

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
        self.sheets = lua.execute(fixture_script(self.save) + "\nreturn Sheets")
        game.onLoad(json.dumps(dict(stage="draft", count=2, rule="kiss")))
        game.flush()
        self.requests = []
        game.WebRequest.head = lambda url, callback: self.requests.append(url)
        self.lookups = []

        def lookup(url, callback):
            self.assertTrue(url.startswith(RESOLVE))
            self.lookups.append(url[len(RESOLVE):])
            callback(lua.table(response_code=404))

        game.WebRequest.get = lookup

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
        click_control(game, "dz:draft:scope")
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
        click_control(game, "dz:draft:scope")
        game.turn(game.find("dz:draft:crest:1"), 15)
        game.onChat("!find Jade", game.Player.White)
        before = self.state()
        game.dropOn(game.find("dz:draft:pool:" + "a" * 32), game.find("dz:draft:eye"))
        self.check_sheet(sheet("c") + "?v=" + REVISION)
        self.assertEqual(self.state(), before)

    def test_invalid_faction_id_never_opens_a_sheet(self):
        game = self.game
        click_control(game, "dz:draft:scope")
        before = self.state()
        self.drop(4)
        self.check_sheet()
        self.assertEqual(self.lookups, [])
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
                self.assertEqual(self.lookups, [])
                self.assertEqual(self.state(), before)

    def test_old_catalogue_falls_back_to_canonical_address_without_head(self):
        del self.variants[0]["sheet"]
        self.load()
        self.drop(1)
        self.check_sheet(sheet("a"))

    def test_resolve_only_the_requested_variant_and_reuse_its_pdf(self):
        requests = []
        self.game.WebRequest.get = lambda url, callback: requests.append((url, callback))
        self.game.turn(self.game.find("dz:draft:crest:1"), 15)
        self.assertEqual(requests, [])
        self.drop(1)
        [(url, callback)] = requests
        path = sheet("c").removeprefix("https://dune.zone")
        self.assertEqual(url, RESOLVE + path)
        file = "/published/files/" + "f" * 64 + ".pdf"
        callback(self.lua.table(response_code=200, text=json.dumps({"files": {path: file}})))
        self.check_sheet("https://dune.zone" + file)
        self.drop(1)
        self.check_sheet()
        self.drop(1)
        self.check_sheet("https://dune.zone" + file)
        self.assertEqual(len(requests), 1)

    def test_bad_lookup_keeps_the_catalogue_edition(self):
        path = sheet("a").removeprefix("https://dune.zone")
        wrong_type = {"files": {path: "/published/files/" + "f" * 64 + ".jpg"}}
        for reply in ("not json", '{"files":false}', json.dumps(wrong_type)):
            with self.subTest(reply=reply):
                self.game.WebRequest.get = lambda url, cb: cb(self.lua.table(response_code=200, text=reply))
                self.drop(1)
                self.check_sheet(sheet("a") + "?v=" + REVISION)
                self.drop(1)

    def private_reader(self, seat=1):
        pose = self.lua.table(at=self.lua.table(0, 1, 0), scale=1, yaw=0)
        row = self.lua.table_from(self.variants[0])
        self.sheets.show(f"shield:{seat}", row, "White", pose)

    def test_failed_shared_lookup_keeps_draft_edition_while_private_readers_check_etag(self):
        for draft_first in (True, False):
            with self.subTest(draft_first=draft_first):
                self.load()
                lookups, heads = [], []
                self.game.WebRequest.get = lambda url, callback: lookups.append(callback)
                self.game.WebRequest.head = lambda url, callback: heads.append((url, callback))
                if draft_first:
                    self.drop(1)
                self.private_reader()
                if not draft_first:
                    self.drop(1)
                [resolve] = lookups
                resolve(self.lua.table(response_code=503))
                self.check_sheet(sheet("a") + "?v=" + REVISION)
                self.private_reader(2)
                self.drop(1)
                self.drop(1)
                self.check_sheet(sheet("a") + "?v=" + REVISION)
                [(url, head)] = heads
                self.assertEqual(url, sheet("a"))
                self.assertEqual(len(lookups), 1)
                head(self.lua.table(response_code=200, getResponseHeader={"ETag": '"abc123"'}.get))
                for seat in (1, 2):
                    page = self.game.find(f"dz:sheet:shield:{seat}")
                    self.assertEqual(page.data.CustomPDF.PDFUrl, sheet("a") + "?v=abc123")
                draft = self.game.find("dz:sheet:draft")
                self.assertEqual(draft.data.CustomPDF.PDFUrl, sheet("a") + "?v=" + REVISION)

    def test_closing_the_private_reader_skips_the_extra_edition_check(self):
        lookups = []
        self.game.WebRequest.get = lambda url, callback: lookups.append(callback)
        self.private_reader()
        self.drop(1)
        self.sheets.close("shield:1")
        [resolve] = lookups
        resolve(self.lua.table(response_code=503))
        self.check_sheet(sheet("a") + "?v=" + REVISION)

    def test_successful_shared_lookup_delivers_one_file_to_both_readers_without_head(self):
        lookups = []
        self.game.WebRequest.get = lambda url, callback: lookups.append(callback)
        self.drop(1)
        self.private_reader()
        [resolve] = lookups
        path = sheet("a").removeprefix("https://dune.zone")
        file = "/published/files/" + "f" * 64 + ".pdf"
        resolve(self.lua.table(response_code=200, text=json.dumps({"files": {path: file}})))
        self.assertEqual(self.requests, [])
        for key in ("draft", "shield:1"):
            self.assertEqual(self.game.find("dz:sheet:" + key).data.CustomPDF.PDFUrl, "https://dune.zone" + file)

    def test_late_reply_cannot_reopen_a_closed_preview(self):
        requests = []
        self.game.WebRequest.get = lambda url, callback: requests.append(callback)
        self.drop(1)
        self.drop(1)
        [callback] = requests
        callback(self.lua.table(response_code=503))
        self.check_sheet()

    def test_deal_clears_the_sheet(self):
        pick_factions(self.game)
        self.drop(1)
        self.check_sheet(sheet("a") + "?v=" + REVISION)
        start_draft(self.game)
        self.assertEqual(self.state()["stage"], "swap")
        self.check_sheet()


if __name__ == "__main__":
    unittest.main()
