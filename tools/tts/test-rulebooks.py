"""Exercise the compiled TTS rulebook controls with offline publication responses."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import PHASES, TABLE, responses, to_python


WELCOME = "dz:welcome:book:1"
PUBLIC = "dz:rulebook:public"
WHITE = "dz:rulebook:1"
RED = "dz:rulebook:2"
INDEX = "rulebooks/kiss"
GUIDE = dict(id="p" * 32, edition=2, name="My guide", slug="my-guide")
NOTES = dict(id="q" * 32, edition=7, name="Field notes", slug="field-notes")
VOTE = "Place your pledge face down at the council."


def pdf(book):
    return f"https://dune.zone/published/rulebooks/{book['id']}/editions/{book['edition']}/rulebook.pdf"


class RulebookTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

    def setUp(self):
        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        self.fixtures = responses()
        self.fixtures[INDEX] = dict(books=[GUIDE, NOTES])
        extra = self.fixtures["factions/" + "a" * 32]["data"]["extraPhases"]
        next(phase for phase in extra if phase["id"] == "vote")["instructions"] = VOTE
        self.requests = []

        def fetch(key):
            self.requests.append(key)
            return json.dumps(self.fixtures[key])

        game.fetch = fetch
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE)
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))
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
        self.assertTrue(game.onObjectNumberTyped(game.find("dz:draft:count"), "White", 2))
        game.flush()

    def swap(self):
        self.game.flip(self.game.find("dz:draft:start"))
        self.assertEqual(self.state()["stage"], "swap")

    def start(self):
        game = self.game
        game.flip(game.find("dz:swap:crest:1"))
        game.rotate(game.find("dz:swap:crest:2"), 0, True, "Red")
        game.flip(game.find("dz:swap:start"))
        self.assertIn("map", self.state())
        self.assertNotIn("queue", self.state())
        self.controls(WHITE, RED)
        self.pages()

    def play(self):
        self.draft()
        self.swap()
        self.start()

    def controls(self, *expected):
        tags = [o.getGMNotes() for o in self.game.getObjects().values()]
        self.assertCountEqual([tag for tag in tags if tag.startswith("dz:rulebook:")], expected)
        for tag in expected:
            token = self.game.find(tag)
            self.assertFalse(token.getLock())
            self.assertEqual(token.data.Nickname, "Rules token")
            self.assertIn("/obj/medal/face.obj?", token.data.CustomMesh.MeshURL)
            self.assertIn("/obj/generic/lamp-of-knowledge.obj?", token.data.ChildObjects[1].CustomMesh.MeshURL)

    def pages(self, public=None, white=None, red=None):
        # A number is a zero-based chapter of the table guide. A record is an authored rulebook.
        expected = {"public": public, "1": white, "2": red}
        tags = [o.getGMNotes() for o in self.game.getObjects().values()]
        self.assertFalse(any(tag.startswith("dz:binding:") for tag in tags))
        self.assertCountEqual([tag for tag in tags if tag.startswith("dz:reader:")], [
            "dz:reader:" + key for key, book in expected.items() if book is not None
        ])
        for seat, book in expected.items():
            if book is None:
                continue
            obj = self.game.find("dz:reader:" + seat)
            self.assertEqual(obj.data.Name, "Custom_PDF")
            if isinstance(book, int):
                mesh = self.game.find("dz:rulebook:" + seat).data.CustomMesh.MeshURL
                guide = "https://dune.zone/obj/books/table-guide.pdf?" + mesh.split("?")[1]
                self.assertEqual(obj.data.CustomPDF.PDFUrl, guide)
                self.assertEqual(obj.data.CustomPDF.PDFPage, book)
            else:
                self.assertEqual(obj.data.CustomPDF.PDFUrl, pdf(book))
            self.assertTrue(obj.getLock())
            self.assertIs(obj.data.Hands, False)
            if seat == "public":
                self.assertIsNone(obj.hidden)
            else:
                colors = {key for key in self.game.Player.keys() if key != "getPlayers"} | {"Grey", "Black"}
                owner = {"1": "White", "2": "Red"}[seat]
                self.assertEqual(set(obj.hidden.values()), colors - {owner})

    def drop(self, tag, target, color="White"):
        game = self.game
        token = game.find(tag)
        home = to_python(token.getPosition())
        if isinstance(target, str):
            marker = game.find(target)
            before = to_python(marker.getPosition()), marker.highlighted
            game.dropOn(token, marker, color)
            self.assertFalse(marker.isDestroyed())
            self.assertEqual((to_python(marker.getPosition()), marker.highlighted), before)
        else:
            x, z = target
            token.setPosition(self.lua.table_from([x, 1, z]))
            game.onObjectDrop(color, token)
            game.flush()
        self.assertEqual(game.find(tag).getGUID(), token.getGUID())
        self.assertEqual(to_python(token.getPosition()), home)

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

    def respond(self, pending, status=200):
        self.assertEqual(len(pending), 1)
        callback = pending.pop()
        callback(self.lua.table(response_code=status, is_error=status != 200, text=json.dumps(self.fixtures[INDEX])))
        self.game.flush()

    def test_welcome_reads_in_publication_order_without_selecting(self):
        game = self.game
        self.assertNotIn(INDEX, self.requests)
        book = game.find(WELCOME)
        for selection in (GUIDE, NOTES, None):
            game.turn(book, 15)
            self.pages(public=selection)
            self.assertEqual(self.state()["stage"], "welcome")
        self.assertEqual(self.requests.count(INDEX), 1)
        game.turn(book, -15, "Red")
        game.rotate(book, 0, True, "Red")
        self.pages(public=NOTES)
        self.assertEqual(self.state()["stage"], "welcome")
        self.assertLess(abs(game.find("dz:reader:public").getPosition().z - 10.36), 4.04)
        game.flip(book)
        self.assertEqual(self.state()["rule"], "kiss")
        self.controls(PUBLIC)
        self.pages()

    def test_shared_copy_during_draft_and_trading(self):
        game = self.game
        self.draft()
        self.controls(PUBLIC)
        token = game.find(PUBLIC)
        before = self.state()["draft"]
        game.flip(game.find(PUBLIC))
        self.pages(public=GUIDE)
        game.turn(game.find(PUBLIC), 15)
        self.pages(public=NOTES)
        game.flip(game.find(PUBLIC))
        self.pages()
        self.assertEqual(self.state()["draft"], before)
        self.swap()
        self.controls(PUBLIC)
        self.assertEqual(game.find(PUBLIC).getGUID(), token.getGUID())
        before = self.state()["picks"]
        game.flip(game.find(PUBLIC))
        self.pages(public=GUIDE)
        game.turn(game.find(PUBLIC), 15)
        self.pages(public=NOTES)
        self.assertEqual(self.state()["picks"], before)
        self.start()
        game.flip(game.find(WHITE))
        self.pages(white=GUIDE)
        self.assertEqual(self.requests.count(INDEX), 1)

    def test_independent_private_copies_and_seat_permissions(self):
        game = self.game
        self.play()
        pending = self.hold_index()
        game.rotate(game.find(WHITE), 0, True, "Red")
        game.flip(game.find(RED))
        self.pages()
        self.assertFalse(pending)
        game.flip(game.find(WHITE))
        game.rotate(game.find(RED), 0, True, "Red")
        self.respond(pending)
        self.pages(white=GUIDE, red=GUIDE)
        game.turn(game.find(RED), 15, "Red")
        game.turn(game.find(WHITE), 15, "Red")
        game.turn(game.find(RED), -15)
        self.pages(white=GUIDE, red=NOTES)
        game.flip(game.find(WHITE))
        self.pages(red=NOTES)
        game.rotate(game.find(RED), 0, True, "Red")
        self.pages()

    def test_simultaneous_readers_share_one_request_and_can_cancel_independently(self):
        game = self.game
        self.play()
        self.assertNotIn(INDEX, self.requests)
        pending = self.hold_index()
        game.flip(game.find(WHITE))
        game.turn(game.find(RED), -15, "Red")
        self.pages()
        game.flip(game.find(WHITE))
        self.respond(pending)
        self.pages(red=NOTES)
        game.flip(game.find(WHITE))
        self.pages(white=GUIDE, red=NOTES)
        self.assertFalse(pending)

    def test_reload_keeps_native_page_privacy_and_editions(self):
        game = self.game
        self.play()
        game.flip(game.find(WHITE))
        game.find("dz:reader:1").data.CustomPDF.PDFPage = 11
        game.turn(game.find(WHITE), 15)
        self.pages(white=NOTES)
        page = game.find("dz:reader:1")
        token = game.find(WHITE)
        page.data.CustomPDF.PDFPage = 6
        page.hidden = None
        self.fixtures[INDEX] = dict(books=[dict(GUIDE, edition=3), dict(NOTES, edition=8)])
        self.requests.clear()
        self.load(game.onSave())
        self.controls(WHITE, RED)
        self.assertEqual(game.find(WHITE).getGUID(), token.getGUID())
        self.pages(white=NOTES)
        self.assertEqual(game.find("dz:reader:1").data.CustomPDF.PDFPage, 6)
        game.turn(game.find(WHITE), -15)
        game.rotate(game.find(RED), 0, True, "Red")
        self.pages(white=GUIDE, red=GUIDE)
        self.assertEqual(game.find("dz:reader:1").data.CustomPDF.PDFPage, 11)
        self.assertEqual(game.find("dz:reader:2").data.CustomPDF.PDFPage, 0)
        game.turn(game.find(WHITE), 15)
        self.pages(white=NOTES, red=GUIDE)
        self.assertEqual(game.find("dz:reader:1").data.CustomPDF.PDFPage, 6)
        self.assertNotIn(INDEX, self.requests)
        game.flip(game.find(WHITE))
        self.load(game.onSave())
        game.flip(game.find(WHITE))
        self.pages(white=NOTES, red=GUIDE)
        self.assertEqual(game.find("dz:reader:1").data.CustomPDF.PDFPage, 6)

    def test_publication_can_finish_after_the_table_is_saved(self):
        self.fixtures[INDEX] = dict(books=[])
        self.play()
        self.game.flip(self.game.find(WHITE))
        self.pages(white=2)
        self.game.flip(self.game.find(WHITE))
        self.pages()
        self.load(self.game.onSave())
        self.fixtures[INDEX] = dict(books=[GUIDE])
        self.game.flip(self.game.find(WHITE))
        self.pages(white=GUIDE)

    def test_returning_to_the_same_chapter_or_only_rulebook_keeps_the_page(self):
        self.fixtures[INDEX] = dict(books=[GUIDE])
        self.play()
        game = self.game
        self.drop(WHITE, "dz:phase:2")
        chapter = game.find("dz:reader:1")
        self.drop(WHITE, "dz:phase:2")
        self.assertEqual(chapter.getGUID(), game.find("dz:reader:1").getGUID())
        game.turn(game.find(WHITE), 15)
        self.pages(white=GUIDE)
        page = game.find("dz:reader:1")
        page.data.CustomPDF.PDFPage = 7
        game.turn(game.find(WHITE), -15)
        self.assertEqual(page.getGUID(), game.find("dz:reader:1").getGUID())
        self.assertEqual(page.data.CustomPDF.PDFPage, 7)

    def test_drop_on_center_opens_current_setup_chapter(self):
        self.draft()
        self.drop(PUBLIC, (12, 10))
        self.pages()
        self.drop(PUBLIC, (12, 8), "Red")
        self.pages(public=0)
        self.game.flip(self.game.find(PUBLIC))
        self.pages()
        self.swap()
        before = self.state()["picks"]
        self.drop(PUBLIC, (0, 0))
        self.pages(public=1)
        self.assertEqual(self.state()["picks"], before)
        self.assertNotIn(INDEX, self.requests)
        self.game.turn(self.game.find(PUBLIC), 15)
        self.pages(public=GUIDE)

    def test_phase_coins_open_their_chapter_without_advancing(self):
        self.play()
        before = self.state()
        self.drop(WHITE, "dz:phase:1")
        self.pages(white=2)
        self.assertIn(VOTE, self.game.find("dz:reader:1").data.Description)
        for i, phase in enumerate(PHASES, 2):
            with self.subTest(phase=phase):
                self.drop(WHITE, f"dz:phase:{i}")
                self.pages(white=i + 3)
        after = self.state()
        for key in ("phaseStep", "opening", "turns", "storm"):
            self.assertEqual(before.get(key), after.get(key))
        self.assertNotIn(INDEX, self.requests)
        self.game.flip(self.game.find(WHITE))
        self.pages()

    def test_long_homebrew_phase_track_reads_the_visible_coins(self):
        extra = self.fixtures["factions/" + "a" * 32]["data"]["extraPhases"]
        for i in range(3):
            extra.append(dict(id=f"council-{i}", type="instruction", before="mentat-pause", priority=i,
                              label="Council", symbol="/vector/icon/balance.svg", instructions=f"Count vote {i}."))
        self.play()
        game = self.game
        for _ in self.state()["opening"]["steps"]:
            game.turn(game.find("dz:setup:coin"), 15)
        game.flip(game.find("dz:phase:11"), 20)
        game.flip(game.find("dz:phase:11"))
        game.flip(game.find("dz:phase:11"))
        self.assertEqual(self.state()["phaseStep"], 11)
        self.drop(WHITE, "dz:phase:1")
        self.pages(white=2)
        self.assertIn("Count vote 2.", game.find("dz:reader:1").data.Description)
        self.drop(WHITE, "dz:phase:2")
        self.pages(white=13)

    def test_shield_follows_active_step_and_piece_help_stays_private(self):
        game = self.game
        self.play()
        self.drop(WHITE, "dz:shield:1", "Red")
        self.drop(RED, "dz:phase:2")
        self.pages()
        self.drop(WHITE, "dz:shield:1")
        self.pages(white=2)
        opening = self.state()["opening"]
        step = opening["steps"][opening["index"] - 1]
        self.assertIn(step["text"], game.find("dz:reader:1").data.Description)
        self.drop(RED, "dz:wheel:Red:advanced", "Red")
        self.pages(white=2, red=4)
        self.drop(WHITE, "dz:faction:1")
        self.pages(white=3, red=4)
        # Skip setup and override the outstanding homebrew vote to reach Spice Blow.
        for _ in self.state()["opening"]["steps"]:
            game.turn(game.find("dz:setup:coin"), 15)
        game.flip(game.find("dz:phase:3"), 20)
        game.flip(game.find("dz:phase:3"))
        self.assertEqual(self.state()["phaseStep"], 2)
        self.drop(WHITE, "dz:shield:1")
        self.pages(white=6, red=4)

    def test_legacy_play_save_can_use_the_guide_without_an_inferred_ruleset(self):
        self.play()
        saved = self.state()
        saved.pop("library")
        self.load(json.dumps(saved))
        self.drop(WHITE, "dz:phase:8")
        self.pages(white=11)
        self.game.flip(self.game.find(WHITE))
        self.game.rotate(self.game.find(RED), 0, True, "Red")
        self.pages(red=2)
        self.assertNotIn(INDEX, self.requests)
        self.load(self.game.onSave())
        self.pages(red=2)

    def test_legacy_play_save_without_phase_track_keeps_setup_help(self):
        self.play()
        saved = self.state()
        for key in ("library", "opening", "phases", "phaseStep", "turns"):
            saved.pop(key, None)
        self.load(json.dumps(saved))
        self.game.flip(self.game.find(WHITE))
        self.pages(white=2)
        self.drop(WHITE, "dz:shield:1")
        self.pages(white=2)
        self.assertNotIn(INDEX, self.requests)

    def test_opening_storm_still_works_on_tables_with_no_phase_track(self):
        self.play()
        saved = self.state()
        for key in ("library", "phases", "phaseStep", "turns", "predictions"):
            saved.pop(key, None)
        saved["opening"]["index"] = len(saved["opening"]["steps"])
        self.load(json.dumps(saved))
        self.game.flip(self.game.find("dz:setup:coin"))
        self.assertGreater(self.state()["opening"]["index"], len(saved["opening"]["steps"]))
        self.drop(WHITE, "dz:shield:1")
        self.pages(white=2)

    def test_guide_survives_reload_and_can_be_reopened_after_deletion(self):
        game = self.game
        self.play()
        self.drop(WHITE, "dz:phase:2")
        self.pages(white=5)
        page = game.find("dz:reader:1")
        page.data.CustomPDF.PDFPage = 9
        page.hidden = None
        self.load(game.onSave())
        self.pages(white=9)
        game.find("dz:reader:1").destruct()
        game.flush()
        self.pages()
        self.drop(WHITE, "dz:phase:2")
        self.pages(white=5)
        game.flip(game.find(WHITE))
        self.pages()

    def test_late_web_response_cannot_displace_selected_chapter(self):
        self.play()
        pending = self.hold_index()
        self.game.flip(self.game.find(WHITE))
        self.drop(WHITE, "dz:phase:3")
        self.pages(white=6)
        self.respond(pending)
        self.pages(white=6)
        self.game.turn(self.game.find(WHITE), 15)
        self.pages(white=GUIDE)
        self.drop(WHITE, "dz:phase:2")
        self.pages(white=5)

    def test_old_cover_and_binding_are_retired_without_losing_the_open_page(self):
        self.play()
        game = self.game
        game.flip(game.find(WHITE))
        page = game.find("dz:reader:1")
        page.data.CustomPDF.PDFPage = 5
        old = game.find(WHITE)
        old.data.CustomMesh.MeshURL = "https://dune.zone/obj/books/book.obj"
        binding = game.spawnObjectData(self.lua.table_from(
            dict(data=dict(Name="Custom_Model", GMNotes="dz:binding:1")), recursive=True
        ))
        self.load(game.onSave())
        self.controls(WHITE, RED)
        self.pages(white=GUIDE)
        self.assertTrue(old.isDestroyed())
        self.assertTrue(binding.isDestroyed())
        self.assertEqual(page.getGUID(), game.find("dz:reader:1").getGUID())
        self.assertEqual(page.data.CustomPDF.PDFPage, 5)

    def test_reading_does_not_consume_payment_or_replace_faction_sheet(self):
        game = self.game
        self.play()
        crest = game.find("dz:faction:1")
        game.dropOn(crest, game.find("dz:shield:1"))
        sheet = game.find("dz:sheet:shield:1")
        purse = game.find("dz:purse:2")
        balance = purse.getQuantity()
        self.assertTrue(game.onObjectNumberTyped(crest, "White", 1))
        game.flip(game.find(WHITE))
        self.pages(white=GUIDE)
        game.dropOn(crest, game.find("dz:faction:2"))
        self.assertEqual(purse.getQuantity(), balance + 1)
        game.flip(game.find(WHITE))
        self.assertFalse(sheet.isDestroyed())
        self.assertTrue(game.onObjectNumberTyped(crest, "White", 1))
        game.dropOn(crest, game.find(WHITE))
        self.pages()
        self.assertEqual(purse.getQuantity(), balance + 1)

    def test_failed_index_can_retry_without_blocking_setup(self):
        pending = self.hold_index()
        self.game.turn(self.game.find(WELCOME), 15)
        self.respond(pending, 503)
        self.pages()
        self.game.turn(self.game.find(WELCOME), 15)
        self.respond(pending)
        self.pages(public=GUIDE)
        self.play()

    def test_no_published_volumes_does_not_block_setup(self):
        self.fixtures[INDEX] = dict(books=[])
        game = self.game
        messages = []
        game.printToColor = lambda text, *_: messages.append(text)
        game.turn(game.find(WELCOME), 15)
        self.pages()
        self.assertIn("https://dune.zone/rulesets/kiss", messages[-1])
        for stage, cover, chapter in (
            (self.draft, PUBLIC, dict(public=0)),
            (self.swap, PUBLIC, dict(public=1)),
            (self.start, WHITE, dict(white=2)),
        ):
            stage()
            messages.clear()
            game.flip(game.find(cover))
            self.pages(**chapter)
            self.assertIn("https://dune.zone/rulesets/kiss", messages[-1])
            game.flip(game.find(cover))
            self.pages()

    def test_invalid_ids_and_editions_cannot_supply_a_pdf(self):
        self.fixtures[INDEX] = dict(books=[
            "bad", {}, dict(GUIDE, id=False), dict(GUIDE, edition=False),
            dict(GUIDE, id="../bad"), dict(GUIDE, edition=0), dict(GUIDE, edition=1.5),
            dict(GUIDE, edition="../../bad"), dict(GUIDE, id="https://invalid.example/book.pdf"),
        ])
        self.game.turn(self.game.find(WELCOME), 15)
        self.pages()
        self.play()

    def test_pdf_url_is_built_from_validated_id_and_edition(self):
        self.fixtures[INDEX] = dict(books=[dict(GUIDE, href="https://invalid.example/book.pdf")])
        self.game.turn(self.game.find(WELCOME), 15)
        self.pages(public=GUIDE)

    def test_public_page_cannot_open_after_choosing_the_ruleset(self):
        pending = self.hold_index()
        self.game.turn(self.game.find(WELCOME), 15)
        self.draft()
        self.respond(pending)
        self.controls(PUBLIC)
        self.pages()

    def test_pending_public_page_cannot_reappear_during_play(self):
        self.draft()
        self.swap()
        pending = self.hold_index()
        self.game.flip(self.game.find(PUBLIC))
        self.start()
        self.respond(pending)
        self.controls(WHITE, RED)
        self.pages()


if __name__ == "__main__":
    unittest.main()
