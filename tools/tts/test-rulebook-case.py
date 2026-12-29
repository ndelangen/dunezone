"""Check the movable rulebooks in the shared case using the compiled TTS save."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, responses, to_python


CASE = "More decks and tokens"
GUIDE = dict(id="p" * 32, edition=2, name="Guide", slug="guide")
NOTES = dict(id="q" * 32, edition=7, name="Field notes", slug="notes")


def pdf(book):
    return f"https://dune.zone/published/rulebooks/{book['id']}/editions/{book['edition']}/rulebook.pdf"


class RulebookCaseTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

    def setUp(self):
        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        data = self.data = responses()
        game.fetch = lambda key: json.dumps(data[key])
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE)
        for obj in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=obj), recursive=True))
        self.requests = []
        get = game.WebRequest.get

        def request(url, callback):
            if "/rulebooks/" in url:
                self.requests.append((url, callback))
            else:
                get(url, callback)

        game.WebRequest.get = request

    def load(self, saved):
        self.game.discardCallbacks()
        self.lua.execute(self.save["LuaScript"])
        self.game.onLoad(saved)
        self.game.flush()

    def begin(self, *, extra=False, cached=None, frames=None):
        slots = self.data["rulesets/r"]["slots"]
        if extra:
            slots.append(dict(slot="custom", asset=slots[-1]["asset"]))
        if cached:
            self.data["catalogue"]["rulesets"][0]["books"] = cached
        picks = [dict(id=prefix * 32, seat=i, ready=True) for i, prefix in enumerate(("a", "b"), 1)]
        self.load(json.dumps(dict(stage="swap", count=2, rule="kiss", picks=picks)))
        self.game.flip(self.game.find("dz:swap:start"), frames)

    def respond(self, books, frames=None):
        self.assertEqual(len(self.requests), 1)
        url, callback = self.requests.pop()
        self.assertEqual(url, "https://dune.zone/api/tts/v1/rulebooks/kiss.json")
        callback(self.lua.table(response_code=200, text=json.dumps(dict(books=books))))
        self.game.flush(frames)

    def case(self):
        case, = [o for o in self.game.getObjects().values() if o.getName() == CASE]
        return case

    def copies(self, *expected):
        pages = [item for item in self.case().data.ContainedObjects.values() if item.Name == "Custom_PDF"]
        self.assertEqual([p.CustomPDF.PDFUrl for p in pages], [pdf(book) for book in expected])
        for page, book in zip(pages, expected):
            self.assertIn(book["name"], page.Nickname)
            self.assertIn(f"Edition {book['edition']}", page.Nickname)
            self.assertIn(f"/rulesets/kiss/rulebooks/{book['slug']}", page.Description)
            self.assertFalse(page.Locked)
            self.assertTrue(page.DragSelectable)
        return pages

    def test_existing_deck_and_cached_editions_survive_reloading_a_partial_deal(self):
        self.begin(extra=True, cached=[GUIDE, NOTES], frames=0)
        game = self.game
        for _ in range(60):
            game.flush(1)
            saved = game.onSave()
            if "queue" in json.loads(saved):
                break
        self.assertIn("queue", json.loads(saved))
        self.load(saved)
        self.copies(GUIDE, NOTES)
        deck = self.case().data.ContainedObjects[1]
        self.assertEqual(deck.Name, "Deck")
        self.assertEqual(deck.ContainedObjects[2].GMNotes, "dz:double-back")
        self.assertFalse(self.requests)

    def test_books_alone_create_one_case_and_can_be_taken_and_returned(self):
        self.begin(cached=[GUIDE, NOTES])
        game = self.game
        case = self.case()
        self.copies(GUIDE, NOTES)
        page = case.takeObject()
        game.onObjectLeaveContainer(case, page)
        page.data.CustomPDF.PDFPage = 6
        self.assertFalse(page.getLock())
        self.load(game.onSave())
        self.copies(NOTES)
        self.assertEqual(self.case().getGUID(), case.getGUID())
        self.assertEqual(page.data.CustomPDF.PDFPage, 6)
        self.assertTrue(game.tryObjectEnterContainer(case, page))
        case.putObject(page)
        self.load(game.onSave())
        self.assertEqual(self.copies(NOTES, GUIDE)[1].CustomPDF.PDFPage, 6)
        self.assertFalse(self.requests)

    def test_late_list_shares_the_private_request_and_keeps_the_live_case(self):
        self.begin(extra=True)
        game = self.game
        case = self.case()
        original = to_python(case.data.ContainedObjects[1])
        self.assertNotIn("queue", json.loads(game.onSave()))
        game.find("dz:items:1").menu["Toggle rulebooks"]("White")
        self.respond([GUIDE, dict(GUIDE, name="Duplicate"), dict(NOTES, id="../bad"), NOTES])
        self.assertEqual(self.case().getGUID(), case.getGUID())
        self.assertEqual(to_python(case.data.ContainedObjects[1]), original)
        self.copies(GUIDE, NOTES)
        reader = game.find("dz:reader:1")
        self.assertTrue(reader.getLock())
        self.assertEqual(reader.data.CustomPDF.PDFUrl, pdf(GUIDE))
        self.assertEqual(game.find("dz:reader:1:2").data.CustomPDF.PDFUrl, pdf(NOTES))
        game.find("dz:items:1").menu["Toggle rulebooks"]("White")
        game.flush()
        self.assertTrue(reader.isDestroyed())
        self.copies(GUIDE, NOTES)

    def test_reload_during_late_transfer_issues_only_the_missing_copy(self):
        self.begin(extra=True)
        game = self.game
        self.respond([GUIDE, NOTES], frames=1)
        self.copies(GUIDE)
        pending = game.find("dz:packing:book")
        self.assertTrue(pending.getLock())
        self.assertLess(pending.getPosition().y, 0)
        self.load(game.onSave())
        self.assertTrue(pending.isDestroyed())
        self.copies(GUIDE, NOTES)
        self.assertFalse(self.requests)

    def test_legacy_table_without_a_case_can_receive_published_editions(self):
        self.begin()
        game = self.game
        self.respond([])
        self.assertFalse(any(o.getName() == CASE for o in game.getObjects().values()))
        saved = json.loads(game.onSave())
        saved.pop("opening")
        self.load(json.dumps(saved))
        self.respond([GUIDE])
        self.copies(GUIDE)
        self.assertNotEqual(self.case().getPosition().x, 0)
        self.load(game.onSave())
        self.copies(GUIDE)
        self.assertFalse(self.requests)

    def test_no_books_leaves_the_case_and_chat_alone(self):
        self.begin(extra=True)
        game = self.game
        messages = []
        game.printToAll = game.printToColor = lambda text, *_: messages.append(text)
        before = to_python(self.case().data)
        self.respond([])
        self.assertEqual(to_python(self.case().data), before)
        self.assertFalse(messages)


if __name__ == "__main__":
    unittest.main()
