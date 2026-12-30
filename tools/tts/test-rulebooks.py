"""Exercise the compiled TTS rulebook controls with offline publication responses."""

import json
import re
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from rulebook_catalogue import RulebookCatalogue
from rulebook_fixtures import INDEX, PAIR, READER, TITLE, TOGGLE_BOOKS, VOTE, WELCOME, pdf
from rulebook_guide import RulebookGuide
from rulebook_readers import RulebookReaders
from test import TABLE, pick_factions, responses, start_draft, to_python


class RulebookTest(RulebookCatalogue, RulebookGuide, RulebookReaders, unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

    def setUp(self):
        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        self.fixtures = responses()
        self.fixtures[INDEX] = {"books": PAIR}
        extra = self.fixtures["factions/" + "a" * 32]["data"]["extraPhases"]
        next(phase for phase in extra if phase["id"] == "vote")["instructions"] = VOTE
        self.requests = []

        def fetch(key):
            self.requests.append(key)
            return json.dumps(self.fixtures[key])

        game.fetch = fetch
        game.fetchBooks = fetch
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE)
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from({"data": data}, recursive=True))
        game.Player.Red.seated = True
        game.Player.Red.steam_id = "guest"
        self.load("")

    def load(self, saved):
        self.lua.execute(self.save["LuaScript"])
        self.game.onLoad(saved)
        self.game.flush()

    def state(self):
        return json.loads(self.game.onSave())

    def draft(self):
        game = self.game
        game.flip(game.find(WELCOME))
        self.assertEqual(self.state()["stage"], "draft")
        count = game.find("dz:draft:count")
        self.assertFalse(count.getLock())
        self.assertTrue(game.onObjectNumberTyped(count, "White", 2))
        game.flush()
        pick_factions(game)

    def swap(self):
        start_draft(self.game)
        self.assertEqual(self.state()["stage"], "swap")

    def start(self):
        game = self.game
        game.flip(game.find("dz:swap:crest:1"))
        game.rotate(game.find("dz:swap:crest:2"), 0, True, "Red")
        self.assertIn("map", self.state())
        self.assertNotIn("queue", self.state())
        self.no_lamps()
        self.pages()

    def play(self, *, opening=True):
        self.draft()
        self.swap()
        self.start()
        if not opening:
            saved = self.state()
            saved.pop("opening")
            self.load(json.dumps(saved))

    def no_lamps(self):
        tags = [o.getGMNotes() for o in self.game.getObjects().values()]
        self.assertFalse(any(tag.startswith("dz:rulebook:") for tag in tags))
        self.assertNotIn("dz:swap:guide", tags)

    @staticmethod
    def reader_pages(seat, books):
        # A number is a zero-based chapter. A list is every open book in publication order.
        if isinstance(books, int):
            return {seat: books}
        if not books:
            return {}
        pages = {seat: books[0]}
        pages.update({f"{seat}:{n}": book for n, book in enumerate(books[1:], 2)})
        return pages

    def pages(self, public=None, white=None, red=None):
        expected = {
            **self.reader_pages("public", public),
            **self.reader_pages("1", white),
            **self.reader_pages("2", red),
        }
        self.check_reader_tags(expected)
        positions = set()
        for key, book in expected.items():
            obj = self.game.find(READER + key)
            self.assertEqual(obj.data.Name, "Custom_PDF")
            position = obj.getPosition()
            positions.add((position.x, position.y, position.z))
            if isinstance(book, int):
                self.check_chapter(obj, book)
            else:
                self.check_book(obj, key, book)
            self.assertTrue(obj.getLock())
            self.assertIs(obj.data.Hands, False)
            self.check_visibility(obj, key.split(":")[0])
        self.assertEqual(len(positions), len(expected), "Every PDF needs its own reading space")

    def check_reader_tags(self, expected):
        tags = [o.getGMNotes() for o in self.game.getObjects().values()]
        self.assertFalse(any(tag.startswith("dz:binding:") for tag in tags))
        self.check_tags(tags, READER, expected)
        published = [key for key, book in expected.items() if isinstance(book, dict)]
        self.check_tags(tags, TITLE, published)

    def check_tags(self, tags, prefix, keys):
        actual = [tag for tag in tags if tag.startswith(prefix)]
        self.assertCountEqual(actual, [prefix + key for key in keys])

    def check_chapter(self, obj, chapter):
        version = re.search(r'local mediaVersion = "([^"]+)"', self.save["LuaScript"]).group(1)
        guide = "https://dune.zone/obj/books/table-guide.pdf" + version
        self.assertEqual(obj.data.CustomPDF.PDFUrl, guide)
        self.assertEqual(obj.data.CustomPDF.PDFPage, chapter)

    def check_book(self, obj, key, book):
        self.assertEqual(obj.data.CustomPDF.PDFUrl, pdf(book))
        label = self.game.find(TITLE + key)
        self.assertEqual(label.data.Name, "3DText")
        self.assertTrue(label.getLock())
        self.assertFalse(label.interactable)
        self.assertEqual(to_python(label.hidden), to_python(obj.hidden))
        self.assertEqual(label.data.Text.Text, book["name"])

    def check_visibility(self, obj, seat):
        if seat == "public":
            self.assertIsNone(obj.hidden)
            return
        colors = set(self.game.Player.keys()) - {"getPlayers", "Action"} | {"Grey", "Black"}
        owner = {"1": "White", "2": "Red"}[seat]
        self.assertEqual(set(obj.hidden.values()), colors - {owner})

    def books(self, seat=1, color="White", frames=None):
        self.game.find(f"dz:items:{seat}").menu[TOGGLE_BOOKS](color)
        self.game.flush(frames)

    def packed(self, books):
        case = self.game.find("More decks and tokens")
        urls = [o.CustomPDF.PDFUrl for o in case.data.ContainedObjects.values() if o.Name == "Custom_PDF"]
        self.assertEqual(urls, [pdf(book) for book in books])

    def guide(self, seat=1, color="White"):
        self.game.find(f"dz:items:{seat}").menu["Toggle table guide"](color)
        self.game.flush()

    def hold_index(self):
        pending = []
        get = self.game.WebRequest.get

        def intercept(url, callback):
            if url == f"https://dune.zone/api/tts/v1/{INDEX}.json":
                pending.append(callback)
            else:
                get(url, callback)

        self.game.WebRequest.get = intercept
        return pending

    def respond(self, pending, status=200, *, frames=None):
        self.assertEqual(len(pending), 1)
        callback = pending.pop()
        callback(self.lua.table(response_code=status, is_error=status != 200, text=json.dumps(self.fixtures[INDEX])))
        self.game.flush(frames)


if __name__ == "__main__":
    unittest.main()
