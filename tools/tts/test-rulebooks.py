"""Exercise the compiled TTS rulebook controls with offline publication responses."""

import json
import re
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
PAIR = [GUIDE, NOTES]
BOOKS = [
    *PAIR,
    dict(id="r" * 32, edition=1, name="Advanced rules", slug="advanced"),
    dict(id="s" * 32, edition=3, name="Appendix", slug="appendix"),
]
VOTE = "Place your pledge face down at the council."


def pdf(book):
    return f"https://dune.zone/published/rulebooks/{book['id']}/editions/{book['edition']}/rulebook.pdf"


def volumes(count):
    return [dict(GUIDE, id=f"{n:032d}", edition=n, slug=f"volume-{n}") for n in range(1, count + 1)]


class RulebookTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

    def setUp(self):
        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        self.fixtures = responses()
        self.fixtures[INDEX] = dict(books=PAIR)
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
        game.flip(game.find("dz:draft:settings"))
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

    def play(self, *, opening=True):
        self.draft()
        self.swap()
        self.start()
        if not opening:
            saved = self.state()
            saved.pop("opening")
            self.load(json.dumps(saved))

    def active_phase(self):
        coins = [piece for piece in self.game.getObjects().values()
                 if re.fullmatch(r"dz:phase:\d+", piece.getGMNotes()) and not piece.getLock()]
        self.assertEqual(len(coins), 1)
        return coins[0]

    def advance_to(self, target):
        state = self.state()
        while state["phaseStep"] < target:
            step = state["phaseStep"]
            coin = self.active_phase()
            coin.menu["Next phase"]("White")
            self.game.flush(30)
            if self.state()["phaseStep"] == step:
                # The host can confirm an outstanding vote.
                coin.menu["Next phase"]("White")
                self.game.flush(30)
            state = self.state()
            self.assertGreater(state["phaseStep"], step)
        self.assertEqual(state["phaseStep"], target)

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
        # A number is a zero-based chapter. A list is every open book in publication order.
        expected = {}
        for seat, books in (("public", public), ("1", white), ("2", red)):
            if isinstance(books, int):
                expected[seat] = books
            else:
                for n, book in enumerate(books or [], 1):
                    expected[seat if n == 1 else f"{seat}:{n}"] = book
        tags = [o.getGMNotes() for o in self.game.getObjects().values()]
        self.assertFalse(any(tag.startswith("dz:binding:") for tag in tags))
        self.assertCountEqual([tag for tag in tags if tag.startswith("dz:reader:")],
                              ["dz:reader:" + key for key in expected])
        self.assertCountEqual([tag for tag in tags if tag.startswith("dz:booknav:")], [
            "dz:booknav:" + key for key, book in expected.items() if isinstance(book, dict)
        ])
        positions = set()
        for key, book in expected.items():
            seat = key.split(":")[0]
            obj = self.game.find("dz:reader:" + key)
            self.assertEqual(obj.data.Name, "Custom_PDF")
            position = obj.getPosition()
            positions.add((position.x, position.y, position.z))
            if isinstance(book, int):
                mesh = self.game.find("dz:rulebook:" + seat).data.CustomMesh.MeshURL
                guide = "https://dune.zone/obj/books/table-guide.pdf?" + mesh.split("?")[1]
                self.assertEqual(obj.data.CustomPDF.PDFUrl, guide)
                self.assertEqual(obj.data.CustomPDF.PDFPage, book)
            else:
                self.assertEqual(obj.data.CustomPDF.PDFUrl, pdf(book))
                label = self.game.find("dz:booknav:" + key)
                self.assertEqual(label.data.Name, "3DText")
                self.assertTrue(label.getLock())
                self.assertFalse(label.interactable)
                self.assertEqual(to_python(label.hidden), to_python(obj.hidden))
                self.assertEqual(label.data.Text.Text, book["name"])
            self.assertTrue(obj.getLock())
            self.assertIs(obj.data.Hands, False)
            if seat == "public":
                self.assertIsNone(obj.hidden)
            else:
                colors = {key for key in self.game.Player.keys() if key != "getPlayers"} | {"Grey", "Black"}
                owner = {"1": "White", "2": "Red"}[seat]
                self.assertEqual(set(obj.hidden.values()), colors - {owner})
        self.assertEqual(len(positions), len(expected), "Every PDF needs its own reading space")

    def drop(self, tag, target, color="White"):
        game = self.game
        token = game.find(tag)
        home = to_python(token.getPosition())
        if isinstance(target, str):
            marker = game.find(target)
            before = to_python(marker.getPosition()), marker.getLock()
            game.dropOn(token, marker, color)
            self.assertFalse(marker.isDestroyed())
            self.assertEqual((to_python(marker.getPosition()), marker.getLock()), before)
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

    def test_only_playable_rulesets_have_a_token_across_pages_and_pasted_links(self):
        rules = self.fixtures["catalogue"]["rulesets"]
        for i in range(1, 21):
            rules.append(dict(id=str(i), slug=f"set-{i}", name=f"Set {i}", ready=i % 2 == 0))
        rules.append(dict(id="old", slug="old", name="Older catalogue"))
        self.load("")

        def visible():
            return {piece.getGMNotes().split(":")[-1] for piece in self.game.getObjects().values()
                    if piece.getGMNotes().startswith("dz:welcome:book:")}

        self.assertEqual(visible(), {str(i) for i in range(1, 16, 2)})
        self.game.flip(self.game.find("dz:welcome:coin:1"))
        self.assertEqual(visible(), {"17","19","21"})
        self.game.onChat("https://dune.zone/rulesets/set-1", self.game.Player.White)
        self.assertNotIn("rulesets/1", self.requests)
        self.assertEqual(self.state()["stage"], "welcome")
        self.game.flip(self.game.find("dz:welcome:coin:-1"))
        self.assertIn("1", visible())

    def test_welcome_shows_all_books_in_publication_order_without_selecting(self):
        self.fixtures[INDEX] = dict(books=BOOKS)
        game = self.game
        self.assertNotIn(INDEX, self.requests)
        token = game.find(WELCOME)
        for step in (15, -15):
            game.turn(token, step)
            self.pages(public=BOOKS)
            game.turn(token, step)
            self.pages()
            self.assertEqual(self.state()["stage"], "welcome")
        self.assertEqual(self.requests.count(INDEX), 1)
        game.turn(token, -15, "Red")
        game.rotate(token, 0, True, "Red")
        self.pages(public=BOOKS)
        self.assertEqual(self.state()["stage"], "welcome")
        game.flip(token)
        self.assertEqual(self.state()["rule"], "kiss")
        self.controls(PUBLIC)
        self.pages()

    def test_second_turn_cancels_pending_preview_and_the_next_turn_uses_the_cache(self):
        pending = self.hold_index()
        game = self.game
        token = game.find(WELCOME)
        game.turn(token, 15)
        game.turn(token, -15)
        self.pages()
        self.respond(pending)
        self.pages()
        game.turn(token, -15)
        self.pages(public=PAIR)
        self.assertFalse(pending)

    def test_many_books_with_repeated_titles_do_not_collapse_or_require_paging(self):
        books = volumes(13)
        self.fixtures[INDEX] = dict(books=books)
        game = self.game
        game.turn(game.find(WELCOME), -15)
        self.pages(public=books)
        game.turn(game.find(WELCOME), 15)
        self.pages()
        self.assertEqual(self.requests.count(INDEX), 1)

    def test_sixteen_readers_share_one_frame_budget_and_get_all_twenty_books(self):
        self.fixtures[INDEX] = dict(books=volumes(20))
        self.play()
        self.load(json.dumps(dict(self.state(), count=16)))
        game = self.game
        seats = self.state()["seats"]
        for i, color in enumerate(seats, 1):
            game.Player[color].seated = True
            game.rotate(game.find(f"dz:rulebook:{i}"), 15, False, color, 0)

        # Include the frame that handles the HTTP response. Each subsequent frame
        # can add at most four books and their titles, regardless of seat count.
        previous = 0
        for frame in range(120):
            game.flush(1)
            pieces = [o for o in game.getObjects().values()
                      if o.getGMNotes().startswith(("dz:reader:", "dz:booknav:"))]
            self.assertLessEqual(len(pieces) - previous, 8)
            previous = len(pieces)
            if frame == 4:
                self.assertCountEqual([o.getGMNotes() for o in pieces],
                                      [f"dz:{kind}:{i}" for i in range(1, 17) for kind in ("reader", "booknav")])
            if len(pieces) == 640:
                break
        self.assertEqual(self.requests.count(INDEX), 1)
        self.assertEqual(len({o.getGMNotes() for o in pieces}), 640)
        for piece in pieces:
            owner = seats[int(piece.getGMNotes().split(":")[2]) - 1]
            self.assertEqual(set(piece.hidden.values()), (set(seats) | {"Grey", "Black"}) - {owner})

    def test_close_then_reopen_during_a_batch_preserves_marks_without_duplicates(self):
        books = volumes(13)
        self.fixtures[INDEX] = dict(books=books)
        self.play()
        game = self.game
        lamp = game.find(WHITE)
        game.flip(lamp, 2)
        self.pages(white=books[:4])
        game.find("dz:reader:1:3").data.CustomPDF.PDFPage = 7
        game.flip(lamp, 0)
        self.pages()
        game.flip(lamp)
        self.pages(white=books)
        self.assertEqual(game.find("dz:reader:1:3").data.CustomPDF.PDFPage, 7)
        self.assertEqual(self.requests.count(INDEX), 1)

    def test_trade_stage_cancels_the_remaining_draft_batches(self):
        books = volumes(13)
        self.fixtures[INDEX] = dict(books=books)
        self.draft()
        self.game.flip(self.game.find(PUBLIC), 2)
        self.pages(public=books[:4])
        self.swap()
        self.pages()
        self.game.flip(self.game.find(PUBLIC))
        self.pages(public=books)

    def test_reloading_during_a_batch_preserves_open_volumes_and_finishes_the_set(self):
        books = volumes(13)
        self.fixtures[INDEX] = dict(books=books)
        self.play()
        game = self.game
        game.flip(game.find(WHITE), 3)
        self.pages(white=books[:8])
        last = game.find("dz:reader:1:8")
        last.data.CustomPDF.PDFPage = 5
        last.hidden = None
        saved = game.onSave()
        game.discardCallbacks()
        self.lua.execute(self.save["LuaScript"])
        game.onLoad(saved)
        self.assertNotIn("White", last.hidden.values())
        self.assertIn("Red", last.hidden.values())
        game.flush()
        self.pages(white=books)
        self.assertEqual(game.find("dz:reader:1:8").getGUID(), last.getGUID())
        self.assertEqual(last.data.CustomPDF.PDFPage, 5)
        self.assertEqual(self.requests.count(INDEX), 1)

    def test_another_cover_replaces_the_pending_preview(self):
        self.fixtures["catalogue"]["rulesets"].append(dict(id="s", slug="other", name="Other", ready=True))
        self.fixtures["rulebooks/other"] = dict(books=[NOTES])
        self.load("")
        pending = self.hold_index()
        game = self.game
        game.turn(game.find(WELCOME), 15)
        game.turn(game.find("dz:welcome:book:2"), 15)
        self.pages(public=[NOTES])
        self.respond(pending)
        self.pages(public=[NOTES])
        game.turn(game.find(WELCOME), -15)
        self.pages(public=PAIR)
        self.assertFalse(pending)

    def test_private_books_and_lamps_fit_the_current_shields_after_reload(self):
        self.fixtures[INDEX] = dict(books=[GUIDE])
        self.play()
        game = self.game
        game.flip(game.find(WHITE))
        game.turn(game.find(RED), 15, "Red")
        # The shield stays put when the hidden zone grows towards the player.
        zone = game.find("dz:private")
        radius = abs(zone.getPosition().z) - zone.getScale().z / 2 + 5.7
        for side, key, tag in ((1, "1", WHITE), (-1, "2", RED)):
            lamp = game.find(tag)
            self.assertAlmostEqual(lamp.getPosition().x, side * -6.14)
            self.assertAlmostEqual(lamp.getPosition().z, side * (-3.49 - radius))
            page = game.find("dz:reader:" + key)
            self.assertAlmostEqual(page.getPosition().x, side * -2.95)
            self.assertAlmostEqual(page.getPosition().z, side * (4.12 - radius))
            self.assertAlmostEqual(page.getScale().x, 0.88)
            self.assertGreater(game.find("dz:booknav:" + key).getPosition().y, page.getPosition().y)
        page = game.find("dz:reader:2")
        page.setPosition(self.lua.table_from([0, 0, 0]))
        page.setScale(self.lua.table_from([1, 1, 1]))
        self.load(game.onSave())
        self.pages(white=[GUIDE], red=[GUIDE])
        self.assertAlmostEqual(page.getPosition().x, 2.95)
        self.assertAlmostEqual(page.getScale().x, 0.88)

    def test_shared_books_during_draft_and_trading(self):
        self.fixtures[INDEX] = dict(books=BOOKS)
        game = self.game
        self.draft()
        self.controls(PUBLIC)
        token = game.find(PUBLIC)
        before = self.state()["draft"]
        game.flip(token)
        self.pages(public=BOOKS)
        game.turn(token, 15)
        self.pages()
        self.assertEqual(self.state()["draft"], before)
        game.turn(token, -15)
        self.pages(public=BOOKS)
        self.swap()
        self.pages()
        self.controls(PUBLIC)
        self.assertEqual(game.find(PUBLIC).getGUID(), token.getGUID())
        before = self.state()["picks"]
        game.turn(token, 15)
        self.pages(public=BOOKS)
        game.flip(token)
        self.pages()
        game.flip(token)
        self.pages(public=BOOKS)
        self.assertEqual(self.state()["picks"], before)
        self.start()
        game.flip(game.find(WHITE))
        self.pages(white=BOOKS)
        self.assertEqual(self.requests.count(INDEX), 1)

    def test_independent_private_copies_and_seat_permissions(self):
        game = self.game
        self.fixtures[INDEX] = dict(books=BOOKS)
        self.play()
        pending = self.hold_index()
        white, red = game.find(WHITE), game.find(RED)
        game.rotate(white, 0, True, "Red")
        game.flip(red)
        self.pages()
        self.assertFalse(pending)
        game.flip(white)
        game.rotate(red, 0, True, "Red")
        self.respond(pending)
        self.pages(white=BOOKS, red=BOOKS)
        game.turn(white, 15, "Red")
        game.turn(red, -15)
        self.pages(white=BOOKS, red=BOOKS)
        game.turn(red, 15, "Red")
        self.pages(white=BOOKS)
        game.turn(red, -15, "Red")
        game.flip(white)
        self.pages(red=BOOKS)
        game.rotate(red, 0, True, "Red")
        self.pages()

    def test_simultaneous_readers_share_one_request_and_can_cancel_independently(self):
        game = self.game
        self.play()
        self.assertNotIn(INDEX, self.requests)
        pending = self.hold_index()
        white, red = game.find(WHITE), game.find(RED)
        game.flip(white)
        game.turn(red, -15, "Red")
        self.pages()
        game.turn(white, 15)
        game.turn(white, -15)
        game.flip(white)
        game.turn(red, -15)
        self.respond(pending)
        self.pages(red=PAIR)
        game.flip(white)
        self.pages(white=PAIR, red=PAIR)
        self.assertFalse(pending)

    def test_reload_keeps_all_pdfs_private_and_remembers_every_edition_and_page(self):
        self.fixtures[INDEX] = dict(books=BOOKS)
        game = self.game
        self.play()
        token = game.find(WHITE)
        game.flip(token)
        self.pages(white=BOOKS)
        marks = {"1": 11, "1:2": 6, "1:3": 3, "1:4": 9}
        guids = {}
        for key, number in marks.items():
            page = game.find("dz:reader:" + key)
            guids[key] = page.getGUID()
            page.data.CustomPDF.PDFPage = number
            page.hidden = None
            game.find("dz:booknav:" + key).hidden = None
        self.fixtures[INDEX] = dict(books=[dict(book, edition=book["edition"] + 1) for book in BOOKS])
        self.requests.clear()
        self.load(game.onSave())
        self.controls(WHITE, RED)
        self.assertEqual(game.find(WHITE).getGUID(), token.getGUID())
        self.pages(white=BOOKS)
        for key, number in marks.items():
            page = game.find("dz:reader:" + key)
            self.assertEqual(page.getGUID(), guids[key])
            self.assertEqual(page.data.CustomPDF.PDFPage, number)
        game.turn(token, -15)
        self.pages()
        game.rotate(game.find(RED), 0, True, "Red")
        self.pages(red=BOOKS)
        self.load(game.onSave())
        game.flip(game.find(WHITE))
        self.pages(white=BOOKS, red=BOOKS)
        for key, number in marks.items():
            self.assertEqual(game.find("dz:reader:" + key).data.CustomPDF.PDFPage, number)
            self.assertEqual(game.find("dz:reader:2" + key[1:]).data.CustomPDF.PDFPage, 0)
        self.assertNotIn(INDEX, self.requests)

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
        self.pages(white=[GUIDE])

    def test_returning_to_the_same_chapter_or_only_rulebook_keeps_the_page(self):
        self.fixtures[INDEX] = dict(books=[GUIDE])
        self.play()
        game = self.game
        self.drop(WHITE, "dz:phase:2")
        chapter = game.find("dz:reader:1")
        self.drop(WHITE, "dz:phase:2")
        self.assertEqual(chapter.getGUID(), game.find("dz:reader:1").getGUID())
        game.turn(game.find(WHITE), 15)
        self.pages(white=[GUIDE])
        page = game.find("dz:reader:1")
        page.data.CustomPDF.PDFPage = 7
        game.turn(game.find(WHITE), -15)
        self.pages()
        game.flip(game.find(WHITE))
        self.pages(white=[GUIDE])
        self.assertEqual(game.find("dz:reader:1").data.CustomPDF.PDFPage, 7)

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
        self.pages(public=PAIR)

    def test_phase_coins_open_their_chapter_without_advancing(self):
        self.play(opening=False)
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

    def test_setup_medallions_open_their_own_instructions_including_storm_placement(self):
        faction = self.fixtures["factions/" + "a" * 32]
        faction["data"]["rules"]["treacheryCount"] = 1
        faction["data"]["leaders"] = [dict(memberId="One", name="One")]
        faction["cardbacks"] = dict(traitor="/published/cards/test/back.jpg")
        for kind in ("leaders", "traitors"):
            faction[kind] = [dict(memberId="One", front=f"/published/{kind}/a/One.jpg")]
        self.play()
        before = self.state()
        steps = before["opening"]["steps"]
        self.assertEqual([step["kind"] for step in steps], ["traitors", "treachery", "prediction", "forces", "storm"])
        self.assertEqual(steps[-1]["title"], "Place the storm")
        for i, step in enumerate(steps, 1):
            with self.subTest(step=step["title"]):
                tile = "dz:setup:coin" if i == before["opening"]["index"] else f"dz:phase:{i}"
                self.drop(WHITE, tile)
                self.pages(white=2)
                self.assertIn(step["text"], self.game.find("dz:reader:1").data.Description)
        after = self.state()
        for key in ("phaseStep", "opening", "turns", "storm"):
            self.assertEqual(after.get(key), before.get(key))

    def test_long_homebrew_phase_track_reads_the_visible_coins(self):
        extra = self.fixtures["factions/" + "a" * 32]["data"]["extraPhases"]
        for i in range(3):
            extra.append(dict(id=f"council-{i}", type="instruction", before="mentat-pause", priority=i,
                              label="Council", symbol="/vector/icon/balance.svg", instructions=f"Count vote {i}."))
        self.play(opening=False)
        game = self.game
        self.advance_to(11)
        self.drop(WHITE, "dz:phase:1")
        self.pages(white=2)
        self.assertIn("Count vote 2.", game.find("dz:reader:1").data.Description)
        self.drop(WHITE, "dz:phase:2")
        self.pages(white=13)
        game.find("dz:phase:1").menu["Previous phase"]("White")
        game.flush(30)
        self.assertEqual(self.state()["phaseStep"], 10)
        self.assertFalse(game.find("dz:phase:11").getLock())
        self.drop(WHITE, "dz:phase:11")
        self.assertIn("Count vote 1.", game.find("dz:reader:1").data.Description)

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
        crest = game.find("dz:faction:1").getPosition()
        self.drop(WHITE, (crest.x + 1.25, crest.z))
        self.pages(white=3, red=4)
        # The opening storm replaces Turn 1's standard Storm. The earlier homebrew pledge stays.
        for _ in opening["steps"][:-1]:
            game.turn(game.find("dz:setup:coin"), 15)
        game.answerStorm()
        game.flush()
        self.assertTrue(game.find("dz:phase:2").getLock())
        self.drop(WHITE, "dz:phase:2")
        self.pages(white=5, red=4)
        self.drop(WHITE, "dz:shield:1")
        self.pages(white=2, red=4)
        self.assertIn(VOTE, game.find("dz:reader:1").data.Description)
        self.assertEqual(self.state()["phaseStep"], 0)
        pledge = self.active_phase()
        game.rotate(pledge, 30, False, "White", 30)
        self.assertEqual(self.state()["phaseStep"], 0)
        game.rotate(pledge, 30, False, "White", 30)
        self.assertEqual(self.state()["phaseStep"], 2)
        self.drop(WHITE, "dz:shield:1")
        self.pages(white=6, red=4)
        game.rotate(self.active_phase(), -30, False, "White", 30)
        self.assertEqual(self.state()["phaseStep"], 0)
        self.drop(WHITE, "dz:shield:1")
        self.pages(white=2, red=4)
        self.assertIn(VOTE, game.find("dz:reader:1").data.Description)

    def test_legacy_play_save_can_use_the_guide_without_an_inferred_ruleset(self):
        self.play()
        saved = self.state()
        saved.pop("library")
        saved.pop("opening")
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
        saved["opening"]["steps"][-1].update(title="Random storm", text="Flip to choose a random starting sector.")
        self.load(json.dumps(saved))
        self.drop(WHITE, "dz:shield:1")
        self.pages(white=2)
        instructions = self.game.find("dz:reader:1").data.Description
        self.assertIn("0 to 20", instructions)
        self.assertNotIn("random", instructions.lower())
        self.game.answerStorm()
        self.game.flush()
        self.assertGreater(self.state()["opening"]["index"], len(saved["opening"]["steps"]))
        self.assertFalse(any(o.getGMNotes() == "dz:setup:coin" for o in self.game.getObjects().values()))
        self.drop(WHITE, "dz:shield:1")
        self.pages(white=2)

    def test_guide_survives_reload_and_can_be_reopened_after_deletion(self):
        game = self.game
        self.play(opening=False)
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
        self.play(opening=False)
        pending = self.hold_index()
        self.game.flip(self.game.find(WHITE))
        self.drop(WHITE, "dz:phase:3")
        self.pages(white=6)
        self.respond(pending)
        self.pages(white=6)
        self.game.turn(self.game.find(WHITE), 15)
        self.pages(white=PAIR)
        self.drop(WHITE, "dz:phase:2")
        self.pages(white=5)

    def test_old_single_volume_save_keeps_its_page_beside_the_other_books(self):
        self.play()
        game = self.game
        game.flip(game.find(WHITE))
        # Older saves used the same tag for whichever volume the player had selected.
        data = game.find("dz:reader:1:2").getData()
        game.flip(game.find(WHITE))
        data.GMNotes = "dz:reader:1"
        data.CustomPDF.PDFPage = 5
        page = game.spawnObjectData(self.lua.table(data=data))
        old = game.find(WHITE)
        old.data.CustomMesh.MeshURL = "https://dune.zone/obj/books/book.obj"
        binding = game.spawnObjectData(self.lua.table_from(
            dict(data=dict(Name="Custom_Model", GMNotes="dz:binding:1")), recursive=True
        ))
        self.load(game.onSave())
        self.controls(WHITE, RED)
        self.pages(white=PAIR)
        self.assertTrue(old.isDestroyed())
        self.assertTrue(binding.isDestroyed())
        self.assertEqual(page.getGUID(), game.find("dz:reader:1:2").getGUID())
        self.assertEqual(page.data.CustomPDF.PDFPage, 5)

    def test_removing_a_volume_closes_only_its_readers_books_and_titles(self):
        self.play()
        game = self.game
        game.flip(game.find(WHITE))
        game.turn(game.find(RED), 15, "Red")
        self.pages(white=PAIR, red=PAIR)
        game.find("dz:reader:1:2").destruct()
        game.flush()
        self.pages(red=PAIR)
        game.flip(game.find(WHITE))
        self.pages(white=PAIR, red=PAIR)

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
        self.pages(white=PAIR)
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
        self.pages(public=PAIR)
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
        self.pages(public=[GUIDE])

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
