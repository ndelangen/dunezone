"""Exercise the compiled TTS rulebook controls with offline publication responses."""

import json
import math
import re
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import PHASES, TABLE, pick_factions, responses, start_draft, start_trade, to_python


WELCOME = "dz:welcome:book:1"
PUBLIC = "dz:rulebook:public"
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
        game.fetchBooks = fetch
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

    def cover_indices(self):
        return {int(piece.getGMNotes().split(":")[-1]) for piece in self.game.getObjects().values()
                if piece.getGMNotes().startswith("dz:welcome:book:")}

    def toggle_rulesets(self, color="White"):
        scope = self.game.find("dz:welcome:scope")
        self.assertEqual(scope.button.click_function, "toggleRulesets")
        self.game.toggleRulesets(scope, color, False)
        self.game.flush()
        return scope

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
        start_trade(game)
        self.assertIn("map", self.state())
        self.assertNotIn("queue", self.state())
        self.controls()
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
                version = re.search(r'local mediaVersion = "([^"]+)"', self.save["LuaScript"]).group(1)
                guide = "https://dune.zone/obj/books/table-guide.pdf" + version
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

    def drop(self, target, color="White"):
        game = self.game
        token = game.find(PUBLIC)
        home = to_python(token.getPosition())
        x, z = target
        token.setPosition(self.lua.table_from([x, 1, z]))
        game.onObjectDrop(color, token)
        game.flush()
        self.assertEqual(game.find(PUBLIC).getGUID(), token.getGUID())
        self.assertEqual(to_python(token.getPosition()), home)

    def books(self, seat=1, color="White", frames=None):
        self.game.find(f"dz:items:{seat}").menu["Toggle rulebooks"](color)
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

    def check_shelf(self, seats):
        hands = {hand.data.FogColor: hand for hand in self.game.Hands.getHands().values()}
        rows = {}
        for page in self.game.getObjects().values():
            key = page.getGMNotes().removeprefix("dz:reader:")
            if key == page.getGMNotes():
                continue
            owner = seats[int(key.split(":")[0]) - 1]
            hand = hands[owner]
            origin = hand.getPosition()
            yaw = math.radians(hand.getRotation().y)
            c, s = math.cos(yaw), math.sin(yaw)

            def relative(piece):
                p = piece.getPosition()
                dx, dz = p.x - origin.x, p.z - origin.z
                return dx * c - dz * s, dx * s + dz * c

            x, z = relative(page)
            scale = page.getScale().x
            self.assertLessEqual(scale, .88)
            self.assertAlmostEqual(page.getPosition().y, .74)
            self.assertEqual(page.data.Transform.rotX, 0)
            self.assertAlmostEqual((page.getRotation().y - hand.getRotation().y) % 360, 180)
            self.assertLess(z + 2 * scale, -hand.getScale().z / 2)
            title_x, title_z = relative(self.game.find("dz:booknav:" + key))
            self.assertAlmostEqual(title_x, x)
            self.assertLess(title_z, z - 2 * scale)
            rows.setdefault((owner, round(z, 5)), []).append(x)
        self.assertEqual({owner for owner, _ in rows}, set(seats))
        for row in rows.values():
            self.assertAlmostEqual(min(row) + max(row), 0)

    def test_default_filter_limits_pages_and_pasted_links_to_playable_rulesets(self):
        rules = self.fixtures["catalogue"]["rulesets"]
        for i in range(1, 21):
            rules.append(dict(id=str(i), slug=f"set-{i}", name=f"Set {i}", ready=i % 2 == 0))
        rules.append(dict(id="old", slug="old", name="Older catalogue"))
        self.load("")

        self.assertEqual(self.cover_indices(), set(range(1, 16, 2)))
        self.game.flip(self.game.find("dz:welcome:coin:1"))
        self.assertEqual(self.cover_indices(), {17, 19, 21})
        self.game.onChat("https://dune.zone/rulesets/set-1", self.game.Player.White)
        self.game.flush()
        self.assertNotIn("rulesets/1", self.requests)
        self.assertEqual(self.state()["stage"], "welcome")
        self.game.flip(self.game.find("dz:welcome:coin:-1"))
        self.assertIn(1, self.cover_indices())

    def test_changing_the_ruleset_filter_returns_to_page_one_and_ignores_old_clicks(self):
        rules = self.fixtures["catalogue"]["rulesets"]
        rules.append(dict(id="old", slug="old", name="Older catalogue"))
        for i in range(1, 10):
            rules.append(dict(id=str(i), slug=f"set-{i}", name=f"Set {i}", ready=True))
        self.load("")
        game = self.game
        ready = {1, 3, 4, 5, 6, 7, 8, 9}
        self.assertEqual(self.cover_indices(), ready)
        game.flip(game.find("dz:welcome:coin:1"))
        self.assertEqual(self.cover_indices(), {10, 11})
        old = self.toggle_rulesets("Red")
        first = set(range(1, 9))
        self.assertEqual(self.cover_indices(), first)
        game.toggleRulesets(old, "Red", False)
        game.flush()
        self.assertEqual(self.cover_indices(), first)
        self.toggle_rulesets()
        self.assertEqual(self.cover_indices(), ready)

    def test_show_all_opens_an_incomplete_ruleset_by_cover_or_link_when_none_are_ready(self):
        other = dict(id="s", slug="other", name="Other", ready=False)
        self.fixtures["catalogue"]["rulesets"] = [other]
        self.fixtures["rulesets/s"] = dict(self.fixtures["rulesets/r"], ruleset=other, slots=[])
        self.fixtures["rulebooks/other"] = dict(books=[NOTES])
        game = self.game
        for method in ("cover", "link"):
            with self.subTest(method=method):
                self.load("")
                self.assertFalse(self.cover_indices())
                self.toggle_rulesets("Blue")
                self.assertFalse(self.cover_indices())
                self.toggle_rulesets("Red")
                self.assertEqual(self.cover_indices(), {1})
                if method == "cover":
                    game.flip(game.find(WELCOME))
                else:
                    game.onChat("https://dune.zone/rulesets/other", game.Player.Red)
                    game.flush()
                self.assertEqual(self.state()["stage"], "draft")
                self.assertEqual(self.state()["rule"], "other")
                self.assertFalse(any(row["enabled"] for row in self.state()["draft"]))
                self.pages(public=[NOTES])

    def test_changing_the_ruleset_filter_cancels_a_pending_preview(self):
        self.fixtures["catalogue"]["rulesets"].append(dict(id="s", slug="other", name="Other", ready=False))
        self.fixtures["rulebooks/other"] = dict(books=[NOTES])
        self.load("")
        pending = self.hold_index()
        game = self.game
        game.turn(game.find(WELCOME), 15)
        self.toggle_rulesets()
        game.turn(game.find("dz:welcome:book:2"), 15)
        self.pages(public=[NOTES])
        self.respond(pending)
        self.pages(public=[NOTES])
        self.toggle_rulesets()
        self.pages()
        self.assertEqual(self.cover_indices(), {1})

    def test_turn_previews_all_books_and_either_player_can_flip_to_select(self):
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
        self.pages(public=BOOKS)
        self.assertEqual(self.state()["stage"], "welcome")
        game.rotate(token, 0, True, "Red")
        self.assertEqual(self.state()["stage"], "draft")
        self.assertEqual(self.state()["rule"], "kiss")
        self.controls()
        self.pages(public=BOOKS)
        self.assertEqual(self.requests.count(INDEX), 1)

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

    def test_one_book_stops_the_batch_before_a_second_remove(self):
        # TTS raises on table.remove({}, 1). Lua 5.2 silently returns nil.
        self.lua.execute("""
            local remove = table.remove
            table.remove = function(list, index)
                assert(not index or index <= #list, "position out of bounds")
                return remove(list, index)
            end
        """)
        self.fixtures[INDEX] = dict(books=[GUIDE])
        self.draft()
        self.pages(public=[GUIDE])

    def test_sixteen_readers_share_one_frame_budget_and_get_all_twenty_books(self):
        self.fixtures[INDEX] = dict(books=volumes(20))
        self.play()
        game = self.game
        # Expand the two-seat fixture with the rest of the table's cases.
        case = to_python(game.find("dz:items:1").getData())
        for seat in range(3, 17):
            data = dict(case, GMNotes=f"dz:items:{seat}")
            game.spawnObjectData(self.lua.table_from(dict(data=data), recursive=True))
        self.load(json.dumps(dict(self.state(), count=16)))
        seats = self.state()["seats"]
        for i, color in enumerate(seats, 1):
            game.Player[color].seated = True
            self.books(i, color, frames=0)

        # The draft already loaded the editions. Each frame can add at most
        # four books and their titles, regardless of seat count.
        previous = 0
        for frame in range(120):
            game.flush(1)
            pieces = [o for o in game.getObjects().values()
                      if o.getGMNotes().startswith(("dz:reader:", "dz:booknav:"))]
            self.assertLessEqual(len(pieces) - previous, 8)
            previous = len(pieces)
            if frame == 3:
                self.assertCountEqual([o.getGMNotes() for o in pieces],
                                      [f"dz:{kind}:{i}" for i in range(1, 17) for kind in ("reader", "booknav")])
            if len(pieces) == 640:
                break
        self.assertEqual(self.requests.count(INDEX), 1)
        self.assertEqual(len({o.getGMNotes() for o in pieces}), 640)
        for piece in pieces:
            owner = seats[int(piece.getGMNotes().split(":")[2]) - 1]
            self.assertEqual(set(piece.hidden.values()), (set(seats) | {"Grey", "Black"}) - {owner})
        self.check_shelf(seats)

    def test_close_then_reopen_during_a_batch_preserves_marks_without_duplicates(self):
        books = volumes(13)
        self.fixtures[INDEX] = dict(books=books)
        self.play()
        game = self.game
        self.books(frames=1)
        self.pages(white=books[:4])
        game.find("dz:reader:1:3").data.CustomPDF.PDFPage = 7
        self.books(frames=0)
        self.pages()
        self.books()
        self.pages(white=books)
        self.assertEqual(game.find("dz:reader:1:3").data.CustomPDF.PDFPage, 7)
        self.assertEqual(self.requests.count(INDEX), 1)

    def test_trade_stage_cancels_the_remaining_draft_batches(self):
        books = volumes(13)
        self.fixtures[INDEX] = dict(books=books)
        pending = self.hold_index()
        self.draft()
        self.respond(pending, frames=1)
        self.pages(public=books[:4])
        self.swap()
        self.pages()
        self.game.flip(self.game.find(PUBLIC))
        self.pages(public=books)

    def test_deleting_a_draft_volume_restores_only_that_book_on_the_next_frame(self):
        self.draft()
        game = self.game
        first = game.find("dz:reader:public")
        second = game.find("dz:reader:public:2")
        second.data.CustomPDF.PDFPage = 7
        second.destruct()
        game.flush(1)
        self.pages(public=PAIR)
        self.assertEqual(game.find("dz:reader:public").getGUID(), first.getGUID())
        self.assertEqual(game.find("dz:reader:public:2").data.CustomPDF.PDFPage, 7)
        self.assertEqual(self.requests.count(INDEX), 1)

    def test_trading_cancels_a_pending_draft_volume_replacement(self):
        self.draft()
        self.game.find("dz:reader:public").destruct()
        self.swap()
        self.pages()
        self.controls(PUBLIC)

    def test_reloading_during_a_batch_preserves_open_volumes_and_finishes_the_set(self):
        books = volumes(13)
        self.fixtures[INDEX] = dict(books=books)
        self.play()
        game = self.game
        self.books(frames=2)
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

    def test_late_books_from_an_old_draft_cannot_replace_the_new_selection(self):
        other = dict(id="s", slug="other", name="Other", ready=True)
        self.fixtures["catalogue"]["rulesets"].append(other)
        self.fixtures["rulesets/s"] = dict(self.fixtures["rulesets/r"], ruleset=other)
        self.fixtures["rulebooks/other"] = dict(books=[NOTES])
        self.load("")
        pending = self.hold_index()
        self.draft()
        game = self.game
        game.flip(game.find("dz:draft:rule"))
        game.flip(game.find("dz:welcome:book:2"))
        self.assertEqual(self.state()["rule"], "other")
        self.assertFalse(any(row["enabled"] for row in self.state()["draft"]))
        self.pages(public=[NOTES])
        self.respond(pending)
        self.pages(public=[NOTES])

    def test_private_books_return_below_the_hand_after_reload(self):
        self.fixtures[INDEX] = dict(books=[GUIDE])
        self.play()
        game = self.game
        self.books()
        self.books(2, "Red")
        self.check_shelf(self.state()["seats"])
        for key in ("1", "2"):
            page = game.find("dz:reader:" + key)
            self.assertAlmostEqual(page.getScale().x, 0.88)
        page = game.find("dz:reader:2")
        page.setPosition(self.lua.table_from([0, 0, 0]))
        page.setScale(self.lua.table_from([1, 1, 1]))
        self.load(game.onSave())
        self.pages(white=[GUIDE], red=[GUIDE])
        self.check_shelf(self.state()["seats"])
        self.assertAlmostEqual(page.getScale().x, 0.88)

    def test_older_deal_keeps_extras_and_adds_only_missing_controls(self):
        self.play()
        game = self.game
        bag = game.find("dz:items:1")
        bag.setGMNotes("dz:case")
        bag.setName("Extras")
        bag.setPosition(self.lua.table(-6.15, .55, -32.75+2.77))
        game.find("dz:items:2").destruct()
        for seat, sign in ((1, 1), (2, -1)):
            game.find(f"dz:purse:{seat}").setPosition(self.lua.table(sign*6.15, .55, sign*(-32.75+2.77)))
        for _ in range(2):
            self.load(game.onSave())
            self.assertEqual(game.find("dz:items:1").getGUID(), bag.getGUID())
            cases = [o for o in game.getObjects().values() if o.getGMNotes().startswith("dz:items:")]
            self.assertEqual(len(cases), 2)
            for case in cases:
                self.assertIsNotNone(case.menu["Toggle rulebooks"])

    def test_faction_items_switch_from_the_guide_to_books_and_keep_bookmarks(self):
        self.play()
        game = self.game
        white, red = game.find("dz:items:1"), game.find("dz:items:2")
        for case in (white, red):
            self.assertTrue(case.getLock())
            self.assertIsNot(case.interactable, False)
        self.guide()
        self.pages(white=2)
        white.menu["Toggle rulebooks"]("White")
        red.menu["Toggle rulebooks"]("Red")
        game.flush()
        self.pages(white=PAIR, red=PAIR)
        self.check_shelf(self.state()["seats"])
        game.find("dz:reader:1:2").data.CustomPDF.PDFPage = 7
        self.books()
        self.pages(red=PAIR)
        white.clearContextMenu()
        red.clearContextMenu()
        self.load(game.onSave())
        self.pages(red=PAIR)
        white.menu["Toggle rulebooks"]("White")
        game.flush()
        self.pages(white=PAIR, red=PAIR)
        self.assertEqual(game.find("dz:reader:1:2").data.CustomPDF.PDFPage, 7)
        self.assertEqual(game.find("dz:reader:2:2").data.CustomPDF.PDFPage, 0)
        red.menu["Toggle rulebooks"]("Red")
        game.flush()
        self.pages(white=PAIR)
        self.assertEqual(self.requests.count(INDEX), 1)

    def test_draft_opens_the_books_on_the_right_and_trading_starts_with_a_lamp(self):
        self.fixtures[INDEX] = dict(books=BOOKS)
        game = self.game
        self.draft()
        self.controls()
        tags = {o.getGMNotes() for o in game.getObjects().values()}
        self.assertNotIn("dz:draft:settings", tags)
        self.pages(public=BOOKS)
        start = game.find("dz:draft:start")
        right_edge = start.getPosition().x + max(line.points[1][1] for line in start.getVectorLines().values())
        for page in game.getObjects().values():
            if page.getGMNotes().startswith("dz:reader:public"):
                self.assertGreater(page.getPosition().x - 2 * page.getScale().x, right_edge)
        self.fixtures[INDEX] = dict(books=[dict(GUIDE, edition=99)])
        self.swap()
        self.pages()
        self.controls(PUBLIC)
        token = game.find(PUBLIC)
        before = self.state()["picks"]
        game.turn(token, 15)
        self.pages(public=BOOKS)
        game.flip(token)
        self.pages()
        game.flip(token)
        self.pages(public=BOOKS)
        self.assertEqual(self.state()["picks"], before)
        self.start()
        self.books()
        self.pages(white=BOOKS)
        self.assertEqual(self.requests.count(INDEX), 1)

    def test_redraft_replaces_the_lamp_and_open_guide_with_books(self):
        self.draft()
        self.swap()
        self.drop((0, 0))
        self.pages(public=1)
        for _ in range(2):
            self.game.flip(self.game.find("dz:swap:redraft"))
        self.assertEqual(self.state()["stage"], "draft")
        self.controls()
        self.pages(public=PAIR)
        self.assertEqual(self.requests.count(INDEX), 1)

    def test_any_case_controls_only_the_clickers_private_books_and_guide(self):
        self.fixtures[INDEX] = dict(books=BOOKS)
        self.play()
        self.guide(1, "Red")
        self.pages(red=2)
        self.guide(2, "White")
        self.pages(white=2, red=2)
        self.guide(2, "Red")
        self.pages(white=2)
        self.books(1, "Red")
        self.books(2, "White")
        self.pages(white=BOOKS, red=BOOKS)
        self.books(1, "Red")
        self.pages(white=BOOKS)
        self.books(2, "White")
        self.pages()

    def test_simultaneous_readers_share_one_request_and_can_cancel_independently(self):
        pending = self.hold_index()
        self.play()
        self.books()
        self.books(2, "Red")
        self.pages()
        self.books()
        self.books()
        self.books(2, "White")
        self.respond(pending)
        self.pages(red=PAIR)
        self.books()
        self.pages(white=PAIR, red=PAIR)
        self.assertFalse(pending)

    def test_reload_keeps_all_pdfs_private_and_remembers_every_edition_and_page(self):
        self.fixtures[INDEX] = dict(books=BOOKS)
        game = self.game
        self.play()
        case = game.find("dz:items:1")
        self.books()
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
        self.controls()
        self.assertEqual(game.find("dz:items:1").getGUID(), case.getGUID())
        self.pages(white=BOOKS)
        for key, number in marks.items():
            page = game.find("dz:reader:" + key)
            self.assertEqual(page.getGUID(), guids[key])
            self.assertEqual(page.data.CustomPDF.PDFPage, number)
        self.books()
        self.pages()
        self.books(2, "Red")
        self.pages(red=BOOKS)
        self.load(game.onSave())
        self.books()
        self.pages(white=BOOKS, red=BOOKS)
        for key, number in marks.items():
            self.assertEqual(game.find("dz:reader:" + key).data.CustomPDF.PDFPage, number)
            self.assertEqual(game.find("dz:reader:2" + key[1:]).data.CustomPDF.PDFPage, 0)
        self.assertNotIn(INDEX, self.requests)

    def test_publication_can_finish_after_the_table_is_saved(self):
        self.fixtures[INDEX] = dict(books=[])
        self.play()
        menu = self.game.find("dz:items:1").menu
        menu["Toggle rulebooks"]("White")
        self.game.flush()
        self.pages(white=2)
        menu["Toggle rulebooks"]("White")
        self.game.flush()
        self.pages()
        self.load(self.game.onSave())
        self.fixtures[INDEX] = dict(books=[GUIDE])
        self.books()
        self.pages(white=[GUIDE])
        self.packed([GUIDE])

    def test_returning_to_the_only_rulebook_keeps_the_page(self):
        self.fixtures[INDEX] = dict(books=[GUIDE])
        self.play()
        game = self.game
        self.guide()
        self.books()
        self.pages(white=[GUIDE])
        page = game.find("dz:reader:1")
        page.data.CustomPDF.PDFPage = 7
        self.books()
        self.pages()
        self.books()
        self.pages(white=[GUIDE])
        self.assertEqual(game.find("dz:reader:1").data.CustomPDF.PDFPage, 7)

    def test_drop_on_center_opens_the_trade_chapter(self):
        self.draft()
        self.swap()
        self.drop((12, 10))
        self.pages()
        self.drop((12, 8), "Red")
        self.pages(public=1)
        self.game.flip(self.game.find(PUBLIC))
        self.pages()
        before = self.state()["picks"]
        self.drop((0, 0))
        self.pages(public=1)
        self.assertEqual(self.state()["picks"], before)
        self.assertEqual(self.requests.count(INDEX), 1)
        self.game.turn(self.game.find(PUBLIC), 15)
        self.pages(public=PAIR)

    def test_guide_opens_the_current_chapter_without_advancing(self):
        self.play(opening=False)
        self.requests.clear()
        saved = self.state()
        self.guide()
        self.pages(white=2)
        self.assertIn(VOTE, self.game.find("dz:reader:1").data.Description)
        self.guide()
        self.pages()
        for i, phase in enumerate(PHASES, 1):
            with self.subTest(phase=phase):
                self.load(json.dumps(dict(saved, phaseStep=i)))
                before = self.state()
                self.guide()
                self.pages(white=i + 4)
                self.assertNotIn("lamp", self.game.find("dz:reader:1").data.Description)
                after = self.state()
                for key in ("phaseStep", "opening", "turns", "storm"):
                    self.assertEqual(before.get(key), after.get(key))
                self.guide()
                self.pages()
        self.assertNotIn(INDEX, self.requests)

    def test_guide_includes_each_setup_instruction_including_storm_placement(self):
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
                before["opening"]["index"] = i
                self.load(json.dumps(before))
                self.guide()
                self.pages(white=2)
                self.assertIn(step["text"], self.game.find("dz:reader:1").data.Description)
                self.assertEqual(self.state()["opening"]["index"], i)
                self.guide()
                self.pages()

    def test_guide_tracks_homebrew_phases_across_pages(self):
        extra = self.fixtures["factions/" + "a" * 32]["data"]["extraPhases"]
        for i in range(3):
            extra.append(dict(id=f"council-{i}", type="instruction", before="mentat-pause", priority=i,
                              label="Council", symbol="/vector/icon/balance.svg", instructions=f"Count vote {i}."))
        self.play(opening=False)
        game = self.game
        self.advance_to(11)
        self.guide()
        self.pages(white=2)
        self.assertIn("Count vote 2.", game.find("dz:reader:1").data.Description)
        self.guide()
        game.find("dz:phase:1").menu["Previous phase"]("White")
        game.flush(30)
        self.assertEqual(self.state()["phaseStep"], 10)
        self.assertFalse(game.find("dz:phase:11").getLock())
        self.guide()
        self.assertIn("Count vote 1.", game.find("dz:reader:1").data.Description)

    def test_guide_follows_active_step_and_stays_private(self):
        game = self.game
        self.play()
        self.guide()
        self.pages(white=2)
        opening = self.state()["opening"]
        step = opening["steps"][opening["index"] - 1]
        self.assertIn(step["text"], game.find("dz:reader:1").data.Description)
        self.guide(2, "Red")
        self.pages(white=2, red=2)
        self.guide()
        self.pages(red=2)
        # The opening storm replaces Turn 1's standard Storm. The earlier homebrew pledge stays.
        for _ in opening["steps"][:-1]:
            game.turn(game.find("dz:setup:coin"), 15)
        game.answerStorm()
        game.flush()
        self.assertTrue(game.find("dz:phase:2").getLock())
        self.guide()
        self.pages(white=2, red=2)
        self.assertIn(VOTE, game.find("dz:reader:1").data.Description)
        self.assertEqual(self.state()["phaseStep"], 0)
        self.guide()
        pledge = self.active_phase()
        game.rotate(pledge, 30, False, "White", 30)
        self.assertEqual(self.state()["phaseStep"], 0)
        game.rotate(pledge, 30, False, "White", 30)
        self.assertEqual(self.state()["phaseStep"], 2)
        self.guide()
        self.pages(white=6, red=2)
        self.guide()
        game.rotate(self.active_phase(), -30, False, "White", 30)
        self.assertEqual(self.state()["phaseStep"], 0)
        self.guide()
        self.pages(white=2, red=2)
        self.assertIn(VOTE, game.find("dz:reader:1").data.Description)

    def test_legacy_play_save_can_use_the_guide_without_an_inferred_ruleset(self):
        self.play()
        self.requests.clear()
        saved = self.state()
        saved.pop("library")
        saved.pop("opening")
        self.load(json.dumps(saved))
        self.guide()
        self.pages(white=2)
        self.guide()
        self.books(2, "Red")
        self.pages(red=2)
        self.assertNotIn(INDEX, self.requests)
        self.load(self.game.onSave())
        self.pages(red=2)

    def test_legacy_play_save_without_phase_track_keeps_setup_help(self):
        self.play()
        self.requests.clear()
        saved = self.state()
        for key in ("library", "opening", "phases", "phaseStep", "turns"):
            saved.pop(key, None)
        self.load(json.dumps(saved))
        self.books()
        self.pages(white=2)
        self.guide()
        self.pages()
        self.guide()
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
        self.guide()
        self.pages(white=2)
        instructions = self.game.find("dz:reader:1").data.Description
        self.assertIn("0 to 20", instructions)
        self.assertNotIn("random", instructions.lower())
        self.guide()
        self.game.answerStorm()
        self.game.flush()
        self.assertGreater(self.state()["opening"]["index"], len(saved["opening"]["steps"]))
        self.assertFalse(any(o.getGMNotes() == "dz:setup:coin" for o in self.game.getObjects().values()))
        self.guide()
        self.pages(white=2)

    def test_guide_survives_reload_and_can_be_reopened_after_deletion(self):
        game = self.game
        self.play(opening=False)
        self.guide()
        self.pages(white=2)
        page = game.find("dz:reader:1")
        page.data.CustomPDF.PDFPage = 9
        page.hidden = None
        self.load(game.onSave())
        self.pages(white=9)
        game.find("dz:reader:1").destruct()
        game.flush()
        self.pages()
        self.guide()
        self.pages(white=2)
        self.guide()
        self.pages()

    def test_late_web_response_cannot_displace_selected_chapter(self):
        pending = self.hold_index()
        self.play()
        self.books()
        self.guide()
        self.pages(white=2)
        self.respond(pending)
        self.pages(white=2)
        self.books()
        self.pages(white=PAIR)
        self.guide()
        self.pages(white=2)

    def test_reload_discards_obsolete_private_lamps_and_keeps_open_readers(self):
        self.draft()
        game = self.game
        self.swap()
        lamp = to_python(game.find(PUBLIC).getData())
        self.start()
        self.guide()
        self.books(2, "Red")
        for seat in (1, 2):
            data = dict(lamp, GMNotes=f"dz:rulebook:{seat}")
            game.spawnObjectData(self.lua.table_from(dict(data=data), recursive=True))
        for _ in range(2):
            self.load(game.onSave())
            self.controls()
            self.pages(white=2, red=PAIR)
        self.guide()
        self.books(2, "Red")
        self.pages()

    def test_old_single_volume_save_keeps_its_page_beside_the_other_books(self):
        self.play()
        game = self.game
        self.books()
        # Older saves used the same tag for whichever volume the player had selected.
        data = game.find("dz:reader:1:2").getData()
        self.books()
        data.GMNotes = "dz:reader:1"
        data.CustomPDF.PDFPage = 5
        page = game.spawnObjectData(self.lua.table(data=data))
        old = game.spawnObjectData(self.lua.table_from(
            dict(data=dict(Name="Custom_Model", GMNotes="dz:rulebook:1",
                           CustomMesh=dict(MeshURL="https://dune.zone/obj/books/book.obj"))), recursive=True
        ))
        binding = game.spawnObjectData(self.lua.table_from(
            dict(data=dict(Name="Custom_Model", GMNotes="dz:binding:1")), recursive=True
        ))
        self.load(game.onSave())
        self.controls()
        self.pages(white=PAIR)
        self.assertTrue(old.isDestroyed())
        self.assertTrue(binding.isDestroyed())
        self.assertEqual(page.getGUID(), game.find("dz:reader:1:2").getGUID())
        self.assertEqual(page.data.CustomPDF.PDFPage, 5)

    def test_removing_a_volume_closes_only_its_readers_books_and_titles(self):
        self.play()
        game = self.game
        self.books()
        self.books(2, "Red")
        self.pages(white=PAIR, red=PAIR)
        game.find("dz:reader:1:2").destruct()
        game.flush()
        self.pages(red=PAIR)
        self.books()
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
        self.books()
        self.pages(white=PAIR)
        game.dropOn(crest, game.find("dz:faction:2"))
        self.assertEqual(purse.getQuantity(), balance)
        self.assertEqual(sum((o.memo or "").startswith("dz:payment:2:")
                             for o in game.getObjects().values()), 1)
        self.books()
        self.assertFalse(sheet.isDestroyed())
        self.assertTrue(game.onObjectNumberTyped(crest, "White", 1))
        game.dropOn(crest, game.find("dz:items:1"))
        self.pages()
        self.assertEqual(purse.getQuantity(), balance)
        self.assertEqual(sum((o.memo or "").startswith("dz:payment:2:")
                             for o in game.getObjects().values()), 1)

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
        self.draft()
        self.controls()
        self.pages()

        def public_books():
            game.flip(game.find(PUBLIC))

        for stage, toggle, chapter in (
            (self.swap, public_books, dict(public=1)),
            (self.start, self.books, dict(white=2)),
        ):
            stage()
            messages.clear()
            toggle()
            self.pages(**chapter)
            self.assertIn("https://dune.zone/rulesets/kiss", messages[-1])
            toggle()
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

    def test_draft_uses_the_pending_welcome_request_and_keeps_its_editions_for_play(self):
        pending = self.hold_index()
        self.game.turn(self.game.find(WELCOME), 15)
        self.draft()
        self.pages()
        self.respond(pending)
        self.controls()
        self.pages(public=PAIR)
        self.swap()
        self.start()
        self.books()
        self.pages(white=PAIR)
        self.assertFalse(pending)

    def test_failed_draft_request_does_not_block_dealing_or_retrying_at_the_lamp(self):
        pending = self.hold_index()
        self.draft()
        self.respond(pending, 503)
        self.pages()
        self.swap()
        self.game.flip(self.game.find(PUBLIC))
        self.respond(pending)
        self.pages(public=PAIR)
        self.start()

    def test_draft_retries_a_failed_lookup_after_a_delay(self):
        pending = self.hold_index()
        self.draft()
        self.respond(pending, 503, frames=1)
        self.pages()
        self.assertFalse(pending)
        self.game.flush()
        self.respond(pending)
        self.pages(public=PAIR)

    def test_leaving_draft_cancels_a_scheduled_retry(self):
        pending = self.hold_index()
        self.draft()
        self.respond(pending, 503, frames=0)
        self.swap()
        self.assertFalse(pending)
        self.pages()

    def test_an_empty_list_never_starts_an_automatic_retry(self):
        self.fixtures[INDEX] = dict(books=[])
        pending = self.hold_index()
        self.draft()
        self.respond(pending)
        self.assertFalse(pending)
        self.swap()
        self.start()
        self.respond(pending)
        self.assertFalse(pending)
        self.pages()

    def test_play_retries_once_then_a_later_private_lookup_supplies_the_case(self):
        pending = self.hold_index()
        self.play()
        self.respond(pending, 503)
        self.respond(pending, 503)
        self.assertFalse(pending)
        self.books()
        self.books()
        self.respond(pending)
        self.pages()
        self.packed(PAIR)
        self.books()
        self.pages(white=PAIR)
        self.assertFalse(pending)

    def test_play_retry_packs_the_case_without_opening_a_reader(self):
        pending = self.hold_index()
        self.play()
        self.respond(pending, 503)
        self.respond(pending)
        self.pages()
        self.packed(PAIR)
        self.assertFalse(pending)

    def test_pending_draft_books_stay_closed_during_trading(self):
        pending = self.hold_index()
        self.draft()
        self.swap()
        self.respond(pending)
        self.controls(PUBLIC)
        self.pages()
        self.game.flip(self.game.find(PUBLIC))
        self.pages(public=PAIR)
        self.assertFalse(pending)

    def test_pending_public_page_cannot_reappear_during_play(self):
        pending = self.hold_index()
        self.draft()
        self.swap()
        self.game.flip(self.game.find(PUBLIC))
        self.start()
        self.respond(pending)
        self.controls()
        self.pages()


if __name__ == "__main__":
    unittest.main()
