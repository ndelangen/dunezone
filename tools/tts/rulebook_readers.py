"""Check private rulebooks, bookmarks and the position of each reader’s shelf."""

import json
import math

from rulebook_fixtures import (
    BOOKS, GUIDE, INDEX, PAIR, READER, TITLE, TOGGLE_BOOKS, WHITE_READER, volumes,
)
from test import to_python

WHITE_CASE = "dz:items:1"
WHITE_SECOND_BOOK = "dz:reader:1:2"


class RulebookReaders:
    def check_shelf(self, seats):
        hands = {hand.data.FogColor: hand for hand in self.game.Hands.getHands().values()}
        rows = {}
        for page in self.game.getObjects().values():
            key = page.getGMNotes().removeprefix(READER)
            if key == page.getGMNotes():
                continue
            owner = seats[int(key.split(":")[0]) - 1]
            x, z = self.check_book_position(page, hands[owner], key)
            rows.setdefault((owner, round(z, 5)), []).append(x)
        owners = set()
        for (owner, _), row in rows.items():
            owners.add(owner)
            self.assertAlmostEqual(min(row) + max(row), 0)
        self.assertEqual(owners, set(seats))

    def check_book_position(self, page, hand, key):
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
        title_x, title_z = relative(self.game.find(TITLE + key))
        self.assertAlmostEqual(title_x, x)
        self.assertLess(title_z, z - 2 * scale)
        return x, z

    def open_all_shelves(self):
        game = self.game
        # Expand the two-seat fixture with the rest of the table's cases.
        case = to_python(game.find(WHITE_CASE).getData())
        for seat in range(3, 17):
            data = {**case, "GMNotes": f"dz:items:{seat}"}
            game.spawnObjectData(self.lua.table_from({"data": data}, recursive=True))
        self.load(json.dumps({**self.state(), "count": 16}))
        seats = self.state()["seats"]
        for i, color in enumerate(seats, 1):
            game.Player[color].seated = True
            self.books(i, color, frames=0)
        return seats

    def check_first_volumes(self, pieces):
        self.assertCountEqual(
            [o.getGMNotes() for o in pieces],
            [f"dz:{kind}:{i}" for i in range(1, 17) for kind in ("reader", "booknav")],
        )

    def load_shelves(self):
        game = self.game
        # The draft already loaded the editions. Each frame can add at most
        # four books and their titles, regardless of seat count.
        previous = 0
        for frame in range(120):
            game.flush(1)
            pieces = [o for o in game.getObjects().values()
                      if o.getGMNotes().startswith((READER, TITLE))]
            self.assertLessEqual(len(pieces) - previous, 8)
            previous = len(pieces)
            if frame == 3:
                self.check_first_volumes(pieces)
            if len(pieces) == 640:
                break
        return pieces

    def test_sixteen_readers_share_one_frame_budget_and_get_all_twenty_books(self):
        self.fixtures[INDEX] = {"books": volumes(20)}
        self.play()
        seats = self.open_all_shelves()
        pieces = self.load_shelves()
        self.assertEqual(self.requests.count(INDEX), 1)
        self.assertEqual(len({o.getGMNotes() for o in pieces}), 640)
        for piece in pieces:
            owner = seats[int(piece.getGMNotes().split(":")[2]) - 1]
            self.assertEqual(set(piece.hidden.values()), (set(seats) | {"Grey", "Black"}) - {owner})
        self.check_shelf(seats)

    def test_close_then_reopen_during_a_batch_preserves_marks_without_duplicates(self):
        books = volumes(13)
        self.fixtures[INDEX] = {"books": books}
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

    def test_reloading_during_a_batch_preserves_open_volumes_and_finishes_the_set(self):
        books = volumes(13)
        self.fixtures[INDEX] = {"books": books}
        self.play()
        game = self.game
        self.books(frames=2)
        self.pages(white=books[:8])
        reader = "dz:reader:1:8"
        last = game.find(reader)
        last.data.CustomPDF.PDFPage = 5
        last.hidden = None
        saved = game.onSave()
        game.discardCallbacks()
        self.lua.execute(self.save["LuaScript"])
        game.onLoad(saved)
        restored = game.find(reader)
        self.assertEqual(restored.getGUID(), last.getGUID())
        self.assertIsNotNone(restored.hidden)
        self.assertNotIn("White", restored.hidden.values())
        self.assertIn("Red", restored.hidden.values())
        game.flush()
        self.pages(white=books)
        self.assertEqual(game.find(reader).getGUID(), last.getGUID())
        self.assertEqual(last.data.CustomPDF.PDFPage, 5)
        self.assertEqual(self.requests.count(INDEX), 1)

    def test_private_books_return_below_the_hand_after_reload(self):
        self.fixtures[INDEX] = {"books": [GUIDE]}
        self.play()
        game = self.game
        self.books()
        self.books(2, "Red")
        self.check_shelf(self.state()["seats"])
        for key in ("1", "2"):
            page = game.find(READER + key)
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
        bag = game.find(WHITE_CASE)
        bag.setGMNotes("dz:case")
        bag.setName("Extras")
        bag.setPosition(self.lua.table(-6.15, .55, -32.75+2.77))
        game.find("dz:items:2").destruct()
        for seat, sign in ((1, 1), (2, -1)):
            game.find(f"dz:purse:{seat}").setPosition(self.lua.table(sign*6.15, .55, sign*(-32.75+2.77)))
        for _ in range(2):
            self.load(game.onSave())
            self.assertEqual(game.find(WHITE_CASE).getGUID(), bag.getGUID())
            cases = [o for o in game.getObjects().values() if o.getGMNotes().startswith("dz:items:")]
            self.assertEqual(len(cases), 2)
            for case in cases:
                self.assertIsNotNone(case.menu[TOGGLE_BOOKS])

    def test_faction_items_switch_from_the_guide_to_books_and_keep_bookmarks(self):
        self.play()
        game = self.game
        white, red = game.find(WHITE_CASE), game.find("dz:items:2")
        for case in (white, red):
            self.assertTrue(case.getLock())
            self.assertIsNot(case.interactable, False)
        self.guide()
        self.pages(white=2)
        white.menu[TOGGLE_BOOKS]("White")
        red.menu[TOGGLE_BOOKS]("Red")
        game.flush()
        self.pages(white=PAIR, red=PAIR)
        self.check_shelf(self.state()["seats"])
        game.find(WHITE_SECOND_BOOK).data.CustomPDF.PDFPage = 7
        self.books()
        self.pages(red=PAIR)
        white.clearContextMenu()
        red.clearContextMenu()
        self.load(game.onSave())
        self.pages(red=PAIR)
        white.menu[TOGGLE_BOOKS]("White")
        game.flush()
        self.pages(white=PAIR, red=PAIR)
        self.assertEqual(game.find(WHITE_SECOND_BOOK).data.CustomPDF.PDFPage, 7)
        self.assertEqual(game.find("dz:reader:2:2").data.CustomPDF.PDFPage, 0)
        red.menu[TOGGLE_BOOKS]("Red")
        game.flush()
        self.pages(white=PAIR)
        self.assertEqual(self.requests.count(INDEX), 1)

    def test_any_case_controls_only_the_clickers_private_books_and_guide(self):
        self.fixtures[INDEX] = {"books": BOOKS}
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
        self.fixtures[INDEX] = {"books": BOOKS}
        game = self.game
        self.play()
        case = game.find(WHITE_CASE)
        self.books()
        self.pages(white=BOOKS)
        marks = {"1": 11, "1:2": 6, "1:3": 3, "1:4": 9}
        guids = {}
        for key, number in marks.items():
            page = game.find(READER + key)
            guids[key] = page.getGUID()
            page.data.CustomPDF.PDFPage = number
            page.hidden = None
            game.find(TITLE + key).hidden = None
        self.fixtures[INDEX] = {"books": [{**book, "edition": book["edition"] + 1} for book in BOOKS]}
        self.requests.clear()
        self.load(game.onSave())
        self.no_lamps()
        self.assertEqual(game.find(WHITE_CASE).getGUID(), case.getGUID())
        self.pages(white=BOOKS)
        for key, number in marks.items():
            page = game.find(READER + key)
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
            self.assertEqual(game.find(READER + key).data.CustomPDF.PDFPage, number)
            self.assertEqual(game.find("dz:reader:2" + key[1:]).data.CustomPDF.PDFPage, 0)
        self.assertNotIn(INDEX, self.requests)

    def test_publication_can_finish_after_the_table_is_saved(self):
        self.fixtures[INDEX] = {"books": []}
        self.play()
        menu = self.game.find(WHITE_CASE).menu
        menu[TOGGLE_BOOKS]("White")
        self.game.flush()
        self.pages(white=2)
        menu[TOGGLE_BOOKS]("White")
        self.game.flush()
        self.pages()
        self.load(self.game.onSave())
        self.fixtures[INDEX] = {"books": [GUIDE]}
        self.books()
        self.pages(white=[GUIDE])
        self.packed([GUIDE])

    def test_returning_to_the_only_rulebook_keeps_the_page(self):
        self.fixtures[INDEX] = {"books": [GUIDE]}
        self.play()
        game = self.game
        self.guide()
        self.books()
        self.pages(white=[GUIDE])
        page = game.find(WHITE_READER)
        page.data.CustomPDF.PDFPage = 7
        self.books()
        self.pages()
        self.books()
        self.pages(white=[GUIDE])
        self.assertEqual(game.find(WHITE_READER).data.CustomPDF.PDFPage, 7)

    def test_reload_discards_legacy_trade_lamp_and_caption(self):
        self.draft()
        self.swap()
        game = self.game
        for tag in ("dz:rulebook:public", "dz:swap:guide"):
            data = {"Name": "Custom_Model", "GMNotes": tag, "Transform": {}}
            game.spawnObjectData(self.lua.table_from({"data": data}, recursive=True))
        self.load(game.onSave())
        self.assertEqual(self.state()["stage"], "swap")
        self.no_lamps()
        self.pages()

    def test_reload_discards_obsolete_private_lamps_and_keeps_open_readers(self):
        self.draft()
        game = self.game
        self.swap()
        self.start()
        self.guide()
        self.books(2, "Red")
        for seat in (1, 2):
            data = {"Name": "Custom_Model", "GMNotes": f"dz:rulebook:{seat}", "Transform": {}}
            game.spawnObjectData(self.lua.table_from({"data": data}, recursive=True))
        for _ in range(2):
            self.load(game.onSave())
            self.no_lamps()
            self.pages(white=2, red=PAIR)
        self.guide()
        self.books(2, "Red")
        self.pages()

    def test_old_single_volume_save_keeps_its_page_beside_the_other_books(self):
        self.play()
        game = self.game
        self.books()
        # Older saves used the same tag for whichever volume the player had selected.
        data = game.find(WHITE_SECOND_BOOK).getData()
        self.books()
        data.GMNotes = WHITE_READER
        data.CustomPDF.PDFPage = 5
        page = game.spawnObjectData(self.lua.table(data=data))
        old = game.spawnObjectData(self.lua.table_from(
            {"data": {
                "Name": "Custom_Model",
                "GMNotes": "dz:rulebook:1",
                "CustomMesh": {"MeshURL": "https://dune.zone/obj/books/book.obj"},
            }}, recursive=True
        ))
        binding = game.spawnObjectData(self.lua.table_from(
            {"data": {"Name": "Custom_Model", "GMNotes": "dz:binding:1"}}, recursive=True
        ))
        self.load(game.onSave())
        self.no_lamps()
        self.pages(white=PAIR)
        self.assertTrue(old.isDestroyed())
        self.assertTrue(binding.isDestroyed())
        self.assertEqual(page.getGUID(), game.find(WHITE_SECOND_BOOK).getGUID())
        self.assertEqual(page.data.CustomPDF.PDFPage, 5)

    def test_removing_a_volume_closes_only_its_readers_books_and_titles(self):
        self.play()
        game = self.game
        self.books()
        self.books(2, "Red")
        self.pages(white=PAIR, red=PAIR)
        game.find(WHITE_SECOND_BOOK).destruct()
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
        game.dropOn(crest, game.find(WHITE_CASE))
        self.pages()
        self.assertEqual(purse.getQuantity(), balance)
        self.assertEqual(sum((o.memo or "").startswith("dz:payment:2:")
                             for o in game.getObjects().values()), 1)
