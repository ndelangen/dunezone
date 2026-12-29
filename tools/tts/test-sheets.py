"""Run python tools/tts/test-sheets.py to check native faction sheets without a server."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, responses, to_python


REVISION = "a1" * 16


def sheet(prefix):
    return f"https://dune.zone/published/factions/{prefix * 32}/sheet.pdf"


class SheetTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

    def setUp(self):
        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        fixtures = responses()
        variants = fixtures["rulesets/r"]["factions"]
        variants.append(dict(variants[-1], id="../bad", slug="zinc", familyId="Zinc", name="Zinc"))
        game.fetch = lambda key: json.dumps(fixtures.pop(key))
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE)
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))
        lua.execute(self.save["LuaScript"])
        game.onLoad(json.dumps(dict(stage="draft", count=2, rule="kiss")))
        game.flush()
        # Hold HEAD callbacks so we can deliver them in any order.
        self.requests = []
        game.WebRequest.head = lambda url, callback: self.requests.append((url, callback))

    def state(self):
        return json.loads(self.game.onSave())

    def drop(self, crest, book):
        game = self.game
        game.dropOn(game.find(f"dz:draft:crest:{crest}"), game.find(f"dz:draft:book:{book}"))

    def request(self, crest, book, prefix):
        before = len(self.requests)
        self.drop(crest, book)
        self.assertEqual(len(self.requests), before + 1)
        url, callback = self.requests[-1]
        self.assertEqual(url, sheet(prefix))
        return callback

    def reply(self, callback, status=200, error=False, etag=f'"{REVISION}"', mime="application/pdf"):
        headers = {"etag": etag, "content-type": mime}
        response = self.lua.table(response_code=status, is_error=error)
        response.getResponseHeader = lambda key: headers.get(key.lower())
        callback(response)
        self.game.flush()

    def check_sheets(self, first=None, second=None):
        expected = [(f"dz:sheet:draft:{i}", url) for i, url in enumerate((first, second), 1) if url]
        actual = [
            (obj.getGMNotes(), obj.data.CustomPDF.PDFUrl)
            for obj in self.game.getObjects().values() if obj.data.Name == "Custom_PDF"
        ]
        self.assertCountEqual(actual, expected)

    def test_comparison_spots_move_with_open_and_pending_sheets(self):
        game = self.game
        self.reply(self.request(1, 1, "a"))
        pending = self.request(2, 2, "b")
        previous = game.find("dz:draft:book:1").getPosition().z
        game.toggleFactions(game.find("dz:draft:search"), "White", False)
        game.flush()
        self.assertLess(game.find("dz:draft:book:1").getPosition().z, previous)
        self.reply(pending)
        for i in ("1", "2"):
            self.assertAlmostEqual(game.find("dz:sheet:draft:" + i).getPosition().z,
                                   game.find("dz:draft:book:" + i).getPosition().z)

    def test_preview_selected_variant_replace_and_close(self):
        self.game.turn(self.game.find("dz:draft:crest:1"), 15)
        before = self.state()
        self.reply(self.request(1, 1, "c"))
        self.reply(self.request(2, 2, "b"))
        self.check_sheets(sheet("c") + "?v=" + REVISION, sheet("b") + "?v=" + REVISION)
        self.drop(2, 2)
        self.check_sheets(sheet("c") + "?v=" + REVISION)
        self.reply(self.request(2, 1, "b"), etag='"beef"')
        self.check_sheets(sheet("b") + "?v=beef")
        self.assertEqual(self.state(), before)

    def test_caption_identifies_the_open_variant_after_turning_its_crest(self):
        game = self.game
        caption = game.find("dz:draft:sheet:1").data.Text
        request = self.request(1, 1, "a")
        self.assertEqual(caption.Text, "Opening…")
        game.turn(game.find("dz:draft:crest:1"), 15)
        self.reply(request)
        self.assertIn("Gold", caption.Text)
        self.reply(self.request(1, 1, "c"))
        self.assertIn("Silver", caption.Text)
        self.drop(1, 1)
        self.assertEqual(caption.Text, "")

    def test_books_share_one_lookup_and_close_independently(self):
        pending = self.request(1, 1, "a")
        self.drop(1, 2)
        self.drop(1, 1)
        self.assertEqual(len(self.requests), 1)
        self.reply(pending)
        self.check_sheets(None, sheet("a") + "?v=" + REVISION)

    def test_pool_crest_previews_current_variant_without_switching_pages(self):
        game = self.game
        game.toggleFactions(game.find("dz:draft:search"), "White", False)
        game.flush()
        game.turn(game.find("dz:draft:crest:1"), 15)
        game.onChat("!find Jade", game.Player.White)
        before = self.state()
        game.dropOn(game.find("dz:draft:pool:" + "a" * 32), game.find("dz:draft:book:2"))
        [(url, callback)] = self.requests
        self.assertEqual(url, sheet("c"))
        self.reply(callback)
        self.check_sheets(None, sheet("c") + "?v=" + REVISION)
        self.assertEqual(self.state(), before)

    def test_invalid_id_and_unavailable_sheets_leave_pool_unchanged(self):
        self.game.toggleFactions(self.game.find("dz:draft:search"), "White", False)
        self.game.flush()
        self.game.onChat("!find", self.game.Player.White)
        before = self.state()
        self.drop(4, 1)
        self.assertFalse(self.requests)
        self.check_sheets()
        for failure in (dict(status=404), dict(error=True), dict(mime="text/html")):
            with self.subTest(failure=failure):
                self.reply(self.request(3, 1, "d"), **failure)
                self.check_sheets()
                self.assertEqual(self.state(), before)

    def test_missing_or_unsafe_etag_keeps_canonical_url(self):
        self.reply(self.request(1, 1, "a"), etag=None, mime=None)
        self.reply(self.request(2, 2, "b"), etag='"unsafe?x=y#fragment"')
        self.check_sheets(sheet("a"), sheet("b"))

    def test_late_response_cannot_replace_newer_selection(self):
        before = self.state()
        stale = self.request(1, 1, "a")
        self.reply(self.request(2, 1, "b"))
        self.reply(stale)
        self.check_sheets(sheet("b") + "?v=" + REVISION)
        self.assertEqual(self.state(), before)

    def test_deal_clears_sheets_and_cancels_pending_preview(self):
        self.reply(self.request(1, 1, "a"))
        stale = self.request(2, 2, "b")
        self.game.flip(self.game.find("dz:draft:start"))
        swap = self.state()
        self.assertEqual(swap["stage"], "swap")
        self.check_sheets()
        self.reply(stale)
        self.check_sheets()
        self.assertEqual(self.state(), swap)


if __name__ == "__main__":
    unittest.main()
