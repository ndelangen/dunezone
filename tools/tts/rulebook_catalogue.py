"""Check catalogue previews, draft books and failed requests for published editions."""

from rulebook_fixtures import BOOKS, GUIDE, INDEX, NOTES, PAIR, WELCOME, volumes
from test import click_control, to_python

SCOPE = "dz:welcome:scope"
NEXT_PAGE = "dz:welcome:coin:1"
SECOND_COVER = "dz:welcome:book:2"
OTHER_INDEX = "rulebooks/other"
PUBLIC_READER = "dz:reader:public"


class RulebookCatalogue:
    def cover_indices(self):
        return {int(piece.getGMNotes().split(":")[-1]) for piece in self.game.getObjects().values()
                if piece.getGMNotes().startswith("dz:welcome:book:")}

    def toggle_rulesets(self, color="White"):
        scope = self.game.find(SCOPE)
        click_control(self.game, SCOPE, color)
        return scope

    def test_default_filter_limits_pages_and_pasted_links_to_playable_rulesets(self):
        rules = self.fixtures["catalogue"]["rulesets"]
        for i in range(1, 21):
            rules.append({"id": str(i), "slug": f"set-{i}", "name": f"Set {i}", "ready": i % 2 == 0})
        rules.append({"id": "old", "slug": "old", "name": "Older catalogue"})
        self.load("")

        self.assertEqual(self.cover_indices(), set(range(1, 16, 2)))
        self.game.flip(self.game.find(NEXT_PAGE))
        self.assertEqual(self.cover_indices(), {17, 19, 21})
        self.game.onChat("https://dune.zone/rulesets/set-1", self.game.Player.White)
        self.game.flush()
        self.assertNotIn("rulesets/1", self.requests)
        self.assertEqual(self.state()["stage"], "welcome")
        self.game.flip(self.game.find("dz:welcome:coin:-1"))
        self.assertIn(1, self.cover_indices())

    def test_reload_keeps_the_ruleset_page_until_the_catalogue_arrives(self):
        rules = self.fixtures["catalogue"]["rulesets"]
        for i in range(1, 12):
            rules.append({"id": str(i), "slug": f"set-{i}", "name": f"Set {i}", "ready": i > 1})
        self.load("")
        self.toggle_rulesets()
        self.game.flip(self.game.find(NEXT_PAGE))
        saved = self.game.onSave()
        self.load(saved)
        self.assertEqual(self.state()["page"], 2)
        self.assertEqual(self.cover_indices(), {9, 10, 11, 12})
        del rules[6:]
        self.load(saved)
        self.assertEqual(self.state()["page"], 1)
        self.assertEqual(self.cover_indices(), set(range(1, 7)))

    def test_changing_the_ruleset_filter_returns_to_page_one_and_ignores_old_clicks(self):
        rules = self.fixtures["catalogue"]["rulesets"]
        rules.append({"id": "old", "slug": "old", "name": "Older catalogue"})
        for i in range(1, 10):
            rules.append({"id": str(i), "slug": f"set-{i}", "name": f"Set {i}", "ready": True})
        self.load("")
        game = self.game
        ready = {1, 3, 4, 5, 6, 7, 8, 9}
        self.assertEqual(self.cover_indices(), ready)
        scope = game.find(SCOPE)
        original = to_python(scope.getPosition())
        game.dropOn(scope, game.find(WELCOME))
        self.assertEqual(to_python(scope.getPosition()), original)
        scope.destruct()
        game.flush()
        self.assertEqual(to_python(game.find(SCOPE).getPosition()), original)
        game.flip(game.find(NEXT_PAGE))
        self.assertEqual(self.cover_indices(), {10, 11})
        old = self.toggle_rulesets("Red")
        first = set(range(1, 9))
        self.assertEqual(self.cover_indices(), first)
        game.press(old, "Red")
        game.flush()
        self.assertEqual(self.cover_indices(), first)
        self.toggle_rulesets()
        self.assertEqual(self.cover_indices(), ready)

    def test_show_all_opens_an_incomplete_ruleset_by_cover_or_link_when_none_are_ready(self):
        other = {"id": "s", "slug": "other", "name": "Other", "ready": False}
        self.fixtures["catalogue"]["rulesets"] = [other]
        self.fixtures["rulesets/s"] = {**self.fixtures["rulesets/r"], "ruleset": other, "slots": []}
        self.fixtures[OTHER_INDEX] = {"books": [NOTES]}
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
        self.fixtures["catalogue"]["rulesets"].append({"id": "s", "slug": "other", "name": "Other", "ready": False})
        self.fixtures[OTHER_INDEX] = {"books": [NOTES]}
        self.load("")
        pending = self.hold_index()
        game = self.game
        game.turn(game.find(WELCOME), 15)
        self.toggle_rulesets()
        game.turn(game.find(SECOND_COVER), 15)
        self.pages(public=[NOTES])
        self.respond(pending)
        self.pages(public=[NOTES])
        self.toggle_rulesets()
        self.pages()
        self.assertEqual(self.cover_indices(), {1})

    def test_turn_previews_all_books_and_either_player_can_flip_to_select(self):
        self.fixtures[INDEX] = {"books": BOOKS}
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
        self.no_lamps()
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
        self.fixtures[INDEX] = {"books": books}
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
        self.fixtures[INDEX] = {"books": [GUIDE]}
        self.draft()
        self.pages(public=[GUIDE])

    def test_trade_stage_cancels_the_remaining_draft_batches(self):
        books = volumes(13)
        self.fixtures[INDEX] = {"books": books}
        pending = self.hold_index()
        self.draft()
        self.respond(pending, frames=1)
        self.pages(public=books[:4])
        self.swap()
        self.pages()
        self.no_lamps()
        self.start()
        self.packed(books)

    def test_deleting_a_draft_volume_restores_only_that_book_on_the_next_frame(self):
        self.draft()
        game = self.game
        first = game.find(PUBLIC_READER)
        second = game.find("dz:reader:public:2")
        second.data.CustomPDF.PDFPage = 7
        second.destruct()
        game.flush(1)
        self.pages(public=PAIR)
        self.assertEqual(game.find(PUBLIC_READER).getGUID(), first.getGUID())
        self.assertEqual(game.find("dz:reader:public:2").data.CustomPDF.PDFPage, 7)
        self.assertEqual(self.requests.count(INDEX), 1)

    def test_trading_cancels_a_pending_draft_volume_replacement(self):
        self.draft()
        self.game.find(PUBLIC_READER).destruct()
        self.swap()
        self.pages()
        self.no_lamps()

    def test_another_cover_replaces_the_pending_preview(self):
        self.fixtures["catalogue"]["rulesets"].append({"id": "s", "slug": "other", "name": "Other", "ready": True})
        self.fixtures[OTHER_INDEX] = {"books": [NOTES]}
        self.load("")
        pending = self.hold_index()
        game = self.game
        game.turn(game.find(WELCOME), 15)
        game.turn(game.find(SECOND_COVER), 15)
        self.pages(public=[NOTES])
        self.respond(pending)
        self.pages(public=[NOTES])
        game.turn(game.find(WELCOME), -15)
        self.pages(public=PAIR)
        self.assertFalse(pending)

    def test_late_books_from_an_old_draft_cannot_replace_the_new_selection(self):
        other = {"id": "s", "slug": "other", "name": "Other", "ready": True}
        self.fixtures["catalogue"]["rulesets"].append(other)
        self.fixtures["rulesets/s"] = {**self.fixtures["rulesets/r"], "ruleset": other}
        self.fixtures[OTHER_INDEX] = {"books": [NOTES]}
        self.load("")
        pending = self.hold_index()
        self.draft()
        game = self.game
        game.flip(game.find("dz:draft:rule"))
        game.flip(game.find(SECOND_COVER))
        self.assertEqual(self.state()["rule"], "other")
        self.assertFalse(any(row["enabled"] for row in self.state()["draft"]))
        self.pages(public=[NOTES])
        self.respond(pending)
        self.pages(public=[NOTES])

    def test_draft_opens_the_books_on_the_right_then_packs_them_after_trades(self):
        self.fixtures[INDEX] = {"books": BOOKS}
        game = self.game
        self.draft()
        self.no_lamps()
        tags = {o.getGMNotes() for o in game.getObjects().values()}
        self.assertNotIn("dz:draft:settings", tags)
        self.pages(public=BOOKS)
        start = game.find("dz:draft:start")
        right_edge = start.getPosition().x + 2.544 * start.getScale().x / 2
        for page in game.getObjects().values():
            if page.getGMNotes().startswith(PUBLIC_READER):
                self.assertGreater(page.getPosition().x - 2 * page.getScale().x, right_edge)
        self.fixtures[INDEX] = {"books": [{**GUIDE, "edition": 99}]}
        self.swap()
        self.pages()
        self.no_lamps()
        self.start()
        self.packed(BOOKS)
        self.books()
        self.pages(white=BOOKS)
        self.assertEqual(self.requests.count(INDEX), 1)

    def test_redraft_reopens_the_cached_books(self):
        self.draft()
        self.swap()
        self.pages()
        for _ in range(2):
            click_control(self.game, "dz:swap:redraft")
        self.assertEqual(self.state()["stage"], "draft")
        self.no_lamps()
        self.pages(public=PAIR)
        self.assertEqual(self.requests.count(INDEX), 1)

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
        self.fixtures[INDEX] = {"books": []}
        game = self.game
        messages = []
        game.printToColor = lambda text, *_: messages.append(text)
        game.turn(game.find(WELCOME), 15)
        self.pages()
        self.assertIn("https://dune.zone/rulesets/kiss", next(reversed(messages), ""))
        self.draft()
        self.no_lamps()
        self.pages()

        self.swap()
        self.no_lamps()
        self.pages()
        self.start()
        messages.clear()
        self.books()
        self.pages(white=2)
        self.assertIn("https://dune.zone/rulesets/kiss", next(reversed(messages), ""))
        self.books()
        self.pages()

    def test_invalid_ids_and_editions_cannot_supply_a_pdf(self):
        self.fixtures[INDEX] = {"books": [
            "bad", {}, {**GUIDE, "id": False}, {**GUIDE, "edition": False},
            {**GUIDE, "id": "../bad"}, {**GUIDE, "edition": 0}, {**GUIDE, "edition": 1.5},
            {**GUIDE, "edition": "../../bad"}, {**GUIDE, "id": "https://invalid.example/book.pdf"},
        ]}
        self.game.turn(self.game.find(WELCOME), 15)
        self.pages()
        self.play()

    def test_pdf_url_is_built_from_validated_id_and_edition(self):
        self.fixtures[INDEX] = {"books": [{**GUIDE, "href": "https://invalid.example/book.pdf"}]}
        self.game.turn(self.game.find(WELCOME), 15)
        self.pages(public=[GUIDE])

    def test_draft_uses_the_pending_welcome_request_and_keeps_its_editions_for_play(self):
        pending = self.hold_index()
        self.game.turn(self.game.find(WELCOME), 15)
        self.draft()
        self.pages()
        self.respond(pending)
        self.no_lamps()
        self.pages(public=PAIR)
        self.swap()
        self.start()
        self.books()
        self.pages(white=PAIR)
        self.assertFalse(pending)

    def test_failed_draft_request_does_not_block_dealing_or_packing_books(self):
        pending = self.hold_index()
        self.draft()
        self.respond(pending, 503)
        self.pages()
        self.swap()
        self.respond(pending)
        self.pages()
        self.start()
        self.packed(PAIR)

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
        self.fixtures[INDEX] = {"books": []}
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
        self.no_lamps()
        self.pages()
        self.start()
        self.packed(PAIR)
        self.assertFalse(pending)

    def test_pending_public_page_cannot_reappear_during_play(self):
        pending = self.hold_index()
        self.draft()
        self.swap()
        self.start()
        self.respond(pending)
        self.no_lamps()
        self.pages()
