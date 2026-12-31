"""Search the catalogue and switch between variants of a family."""

import re

from draft_catalogue import (
    DRAFT_PREFIX, HOUSE_04_DAWN, HOUSE_60_DAWN, HOUSE_71_DAWN, HOUSE_71_DRIFT_MOON, NEXT_ARROW,
    SEARCH_FIELD, catalogue,
)
from test import start_draft

ACCENTED_NAME = "Élysée "
DRIFT_MOON = "Drift Moon"
GESTURE_HINT = "dz:draft:gesture"
HOUSE_71 = "House 71"
HOUSE_PREFIX = "House 7"


class DraftVariants:
    def test_search_includes_unselected_variants_without_choosing_them(self):
        game = self.game
        self.load_draft(draft=self.linked_picks())
        start = self.state()
        self.search("silver_thread")
        self.assertEqual(list(self.positions()), [HOUSE_71_DAWN])
        self.assertIn("Turn for Drift Moon", game.find(GESTURE_HINT).data.Text.Text)
        self.check_pool(11)
        self.assertEqual(self.draft_rows(), start["draft"])
        self.search("absent")
        self.assertFalse(self.pieces())
        self.assertFalse(any(c.getPosition().y > 0 and c.data.Text.Text for c in self.captions()))
        self.assertIn("No matches", game.find("dz:draft:page").data.Text.Text)
        self.check_pool(12)
        self.assertIs(game.onChat("!find   House 04  ", game.Player.White), False)
        game.flush()
        self.assertEqual(list(self.positions()), [HOUSE_04_DAWN])
        self.assertEqual(game.find(SEARCH_FIELD).input.value, "House 04")
        self.assertIs(game.onChat("!find", game.Player.White), False)
        game.flush()
        self.assertEqual(self.state(), start)

    def test_accented_search_and_multibyte_title_boundary(self):
        self.rows[0].update(name=ACCENTED_NAME + "界" * 16, slug="elysee")
        self.rows[1].update(name=ACCENTED_NAME + "界" * 17, slug="elysee-long")
        self.load_draft()
        for query in ("élysée", "ELYSEE"):
            self.search(query)
            self.assertEqual(len(self.pieces()), 2)
        self.search(self.rows[0]["name"] + " Dawn")
        self.assertEqual(self.game.find("dz:draft:title").data.Text.Text, self.rows[0]["name"])
        self.search("elysee-long")
        self.assertEqual(self.game.find("dz:draft:title").data.Text.Text, ACCENTED_NAME + "界" * 15 + "…")
        self.search("界" * 65)
        self.assertEqual(self.state()["search"], "界" * 64)

    def test_search_matching_every_family_toggles_captions_and_hides_the_heading(self):
        self.rows[:] = self.rows[:3]
        self.load_all()
        tiles = self.token_guids()
        heading = self.game.find("dz:draft:ruleHeading")
        for text, count in (("House", 3), ("House 00", 0), ("House", 3), ("", 0)):
            self.search(text, editing=True)
            self.assertEqual(len(self.captions()), count)
            self.assertEqual(self.token_guids(), tiles)
            if text == "House 00":
                self.assertLess(heading.getPosition().y, -4)
                self.assertTrue(len(heading.hidden))
            else:
                self.assertAlmostEqual(heading.getPosition().y, -0.59)

    def test_exact_edition_hint_and_first_turn_leave_subsequent_turns_free(self):
        game = self.game
        self.rows[71]["variantName"] = "Dawn 2.0"
        self.rows.append({**self.rows[71], "id": "b" * 32, "slug": "sunrise", "variantName": "Dawn", "linked": False})
        self.load_draft()
        game.flip(game.find("House 71 / Dawn 2.0"))
        start, requests = self.draft_rows(), list(self.requests)
        for text in ("House 71 Dawn", "sunrise", "House 71 Dawn"):
            self.search(text, editing=True)
            self.assertIn("Turn for Dawn", game.find(GESTURE_HINT).data.Text.Text)
            self.assertIn("State 3", game.find(GESTURE_HINT).data.Text.Text)
            self.assertEqual(self.draft_rows(), start)
        self.assertEqual(self.requests, requests)
        game.turn(self.pieces()[0], 15)
        self.assertEqual(self.pieces()[0].getStateId(), 3)
        self.assertIn({"id": "b" * 32, "enabled": True}, self.draft_rows())
        self.assertNotIn("Turn for Dawn", game.find(GESTURE_HINT).data.Text.Text)
        game.turn(self.pieces()[0], -15)
        self.assertEqual(self.pieces()[0].getStateId(), 2)
        game.turn(self.pieces()[0], -15)
        self.assertEqual(self.pieces()[0].getStateId(), 1)
        self.search(DRIFT_MOON)
        self.pieces()[0].setState(3)
        game.flush()
        self.assertEqual(self.pieces()[0].getStateId(), 3)
        self.search("Drift")
        game.turn(game.find(NEXT_ARROW), 15)
        self.assertEqual(self.pieces()[0].getStateId(), 2)

    def test_exact_slug_beats_a_matching_label_in_the_same_family(self):
        self.rows[71].update(slug="old-print", variantName="Gold")
        self.rows[-1].update(slug="house-71-gold", variantName="Gold")
        self.rows.append({**self.rows[-1], "id": "b" * 32, "slug": "copper", "variantName": "Copper"})
        self.load_draft()
        before = self.draft_rows()
        self.search("house-71-gold")
        self.assertEqual(self.draft_rows(), before)
        self.assertIn("State 3", self.game.find(GESTURE_HINT).data.Text.Text)
        self.game.turn(self.pieces()[0], 15)
        self.assertIn("factions/house-71-gold", self.pieces()[0].data.Description)

    def test_filter_changes_the_hint_even_when_the_same_tokens_stay_on_the_table(self):
        self.rows.append({**self.rows[70], "id": "c" * 32, "slug": "silver-second",
                          "linked": False, "variantName": "Drift Fog"})
        self.load_draft()
        self.search(HOUSE_PREFIX)
        self.assertEqual(len(self.pieces()), 2)
        initial = [o.getGUID() for o in self.pieces()]
        self.search("Drift", editing=True)
        self.assertEqual([o.getGUID() for o in self.pieces()], initial)
        self.assertCountEqual([c.data.Text.Text for c in self.captions()],
                              ["House 70\nTurn for Drift Fog", "House 71\nTurn for Drift Moon"])
        self.search(HOUSE_PREFIX, editing=True)
        self.assertTrue(all(c.data.Text.Text.endswith("Dawn") for c in self.captions()))

    def test_only_seated_players_or_the_host_can_turn_a_page(self):
        self.load_all()
        game = self.game
        game.turn(game.find(NEXT_ARROW), 15, "Red")
        self.assertEqual(self.state()["page"], 1)
        game.Player.Red.seated = True
        game.turn(game.find(NEXT_ARROW), 15, "Red")
        self.assertEqual(self.state()["page"], 2)

    def test_turns_follow_the_key_and_flips_follow_the_arrow_for_pages_and_variants(self):
        # Two choices would hide a reversed direction because either turn wraps to the other.
        self.rows[:] = catalogue(125)
        self.rows.append({**self.rows[71], "id": "b" * 32, "slug": "sunrise",
                          "variantName": "Sunrise", "linked": False})
        self.load_all()
        for search in ("", HOUSE_71):
            self.search(search)
            for key, spin, expected in (("prev", -15, 3), ("prev", 15, 1), ("next", -15, 3),
                                        ("next", 15, 1), ("prev", 0, 3), ("next", 0, 1)):
                with self.subTest(search=search, key=key, spin=spin):
                    arrow = self.game.find(DRAFT_PREFIX + key)
                    self.game.rotate(arrow, spin, spin == 0, "White")
                    actual = self.pieces()[0].getStateId() if search else self.state()["page"]
                    self.assertEqual(actual, expected)
        self.search(DRIFT_MOON)
        self.game.flip(self.game.find("dz:draft:prev"))
        self.assertEqual(self.pieces()[0].getStateId(), 3)

    def check_live_results(self, text, count):
        for tile in self.pieces():
            self.assertGreater(tile.getPosition().y, 0)
            self.assertTrue(tile.interactable)
            self.assertFalse(tile.getLock())
        if count == 1:
            self.assertEqual(self.pieces()[0].data.Nickname, f"House {text[-2:]} / Dawn")
        if count == 2:
            captions = [c.data.Text.Text for c in self.captions() if c.getPosition().y > 0]
            self.assertCountEqual(captions, ["House 70\nDawn", "House 71\nDawn"])

    def test_live_search_only_spawns_new_matches_then_reuses_them_before_the_next_frame(self):
        self.load_all()
        game = self.game
        loaded = self.token_guids()
        self.assertEqual(len(loaded), 52)
        self.execute("""
            local spawn, get, head = spawnObjectData, WebRequest.get, WebRequest.head
            local field = find("dz:draft:search")
            local edit = field.editInput
            models, requests, edits = 0, 0, 0
            function spawnObjectData(p)
                if p.data.Name ~= "3DText" then models = models + 1 end
                return spawn(p)
            end
            function WebRequest.get(...) requests = requests + 1; return get(...) end
            function WebRequest.head(...) requests = requests + 1; return head(...) end
            function field.editInput(p) edits = edits + 1; edit(p) end
        """)
        # Type, backspace and clear without advancing the simulated clock.
        for text, count in (("fleet-", 52), ("fleet-5", 10), ("fleet-51", 1), ("fleet-5", 10),
                            (HOUSE_PREFIX, 2), (HOUSE_71, 1), ("absent", 0), ("", 52)):
            self.search(text, editing=True)
            self.assertEqual(self.state()["search"], text)
            self.assertEqual(len(self.pieces()), count)
            for tile in self.pieces():
                loaded.setdefault(tile.data.CustomImage.ImageURL, tile.getGUID())
            self.assertEqual(self.token_guids(), loaded)
            self.check_live_results(text, count)
        self.assertEqual(game.edits, 0, "Typing must not move the cursor by rewriting the field")
        game.flush()
        self.assertEqual((game.models, game.requests), (len(loaded) - 52, 0))
        self.assertEqual(self.token_guids(), loaded)

    def test_hidden_pool_variant_returns_to_the_selected_row(self):
        game = self.game
        self.load_draft(draft=self.linked_picks())
        initial = self.positions()
        old = game.find(HOUSE_60_DAWN)
        choices = self.draft_rows()
        pool = "dz:draft:pool:" + f"{71:032d}"
        self.search("House 04")
        self.search("House 6")
        self.check_pool(2)
        self.assertEqual(old.getGUID(), game.find(HOUSE_60_DAWN).getGUID())
        self.assertEqual(self.draft_rows(), choices)
        parked = self.parked()[0]
        game.onObjectRotate(parked, 0, 180, "White", 0, 0)
        self.assertEqual(self.draft_rows(), choices)
        game.turn(game.find(pool), 15)
        self.assertTrue(game.find(pool).data.Nickname.endswith(DRIFT_MOON))
        self.assertEqual(len(self.pieces()), 10)
        choices = self.draft_rows()
        game.dropOn(game.find(pool), game.find("dz:draft:start"))
        self.check_pool(0)
        self.assertEqual(self.state()["search"], "")
        self.assertEqual(self.draft_rows(), choices)
        self.assertTrue(game.find(HOUSE_71_DRIFT_MOON).highlighted)
        initial[HOUSE_71_DRIFT_MOON] = initial.pop(HOUSE_71_DAWN)
        self.assertEqual(self.positions(), initial)

    def test_reload_restores_the_filtered_page_and_all_choices(self):
        self.load_all(draft=self.linked_picks())
        game = self.game
        game.turn(game.find(HOUSE_71_DAWN), 15)
        self.search("fleet")
        game.flip(game.find(NEXT_ARROW))
        game.flip(game.find("House 42 / Dawn"))
        before, positions = self.state(), self.positions()
        self.assertEqual(before["page"], 2)
        self.load(before)
        self.check_pool(12)
        self.assertEqual(len(self.pieces()), 20)
        self.assertEqual(len(self.token_guids()), 32)
        self.assertFalse(self.parked())
        self.assertEqual(self.state(), before)
        self.assertEqual(self.positions(), positions)
        self.assertEqual(game.find(SEARCH_FIELD).input.value, "fleet")
        self.search("")
        self.assertEqual(self.draft_rows(), before["draft"])
        self.assertTrue(game.find(HOUSE_71_DRIFT_MOON))
        self.check_pool(1)
        self.assertTrue(game.find("dz:draft:pool:" + f"{42:032d}"))

    def test_large_pool_follows_the_page_without_dropping_choices(self):
        game = self.game
        self.rows[:] = catalogue(160)
        choices = [{"id": row["id"], "enabled": True} for row in self.rows[:160]]
        self.load_all(draft=choices)
        for size in (52, 52, 52, 4):
            self.assertEqual(len(self.pieces()), size)
            self.check_pool(64)
            game.flip(game.find(NEXT_ARROW))
        off_page = self.pieces("pool")[0]
        family = re.search(r"House \d+", off_page.data.Nickname)[0]
        game.dropOn(off_page, game.find("dz:draft:start"))
        visible = game.find(f"{family} / Dawn")
        self.assertEqual(off_page.getGUID(), visible.getGUID())
        self.assertTrue(visible.highlighted)
        self.check_pool(64)
        self.assertCountEqual(self.draft_rows(), choices)

    def check_family_variants(self, query, rows):
        expected = {row["id"] for row in rows}
        reached = set()
        self.search(query)
        for _ in rows:
            self.assertEqual(len(self.pieces()), 1)
            self.assertEqual(len(self.pieces("pool")), 2)
            active = self.selected_ids()
            self.assertEqual(len(expected & active), 1)
            reached.update(expected & active)
            self.game.turn(self.pieces()[0], 15)
        self.assertEqual(reached, expected)

    def test_aliases_share_a_crest_but_matching_artwork_keeps_distinct_factions(self):
        game = self.game
        variants = [
            ("Atreides", "Classic", "atreides-classic", "atreides"),
            ("Atreides", "Silver", "atreides-silver", "atreides"),
            ("House Atreides", "Original", "house-atreides-original", "atreides"),
            ("Ixians", "Classic", "ixians-classic", "ixian"),
            ("Ixians (In Progress)", "Original", "ixians-in-progress", "ixian"),
            ("Thaydean-Ixians", "Original", "thaydean-ixians", "ixian"),
            ("Amber", "Original", "amber", "ixian"),
        ]
        self.rows[:] = [
            {**self.rows[i], "name": name, "variantName": variant, "slug": slug, "linked": True,
             "emblemObj": f"/obj/emblem/{emblem}.obj"}
            for i, (name, variant, slug, emblem) in enumerate(variants)
        ]
        # Older saves can have one enabled choice for every separate ID.
        legacy = [{"id": row["id"], "enabled": True} for row in self.rows]
        self.load_draft(count=3, draft=legacy)
        self.assertEqual(len(self.pieces()), 3)
        self.assertFalse(self.pieces("pool"))
        for query, rows in (("Atreides", self.rows[:3]), ("Ixians", self.rows[3:6]), ("Amber", self.rows[6:])):
            self.check_family_variants(query, rows)
        self.search("thaydean")
        self.assertEqual(len(self.pieces()), 1)
        saved = self.state()
        self.load(saved)
        self.assertEqual(self.state(), saved)
        self.assertEqual(len(self.pieces()), 1)
        self.assertEqual(len(self.pieces("pool")), 2)
        self.search("")
        self.assertEqual(len(self.pieces()), 3)
        self.assertFalse(self.pieces("pool"))
        start_draft(game)
        self.assertCountEqual([row["id"] for row in self.state()["picks"]], [row["id"] for row in saved["draft"]])

    def test_old_swap_with_two_copies_returns_to_a_single_enabled_pick(self):
        first, second = self.rows[:2]
        first.update(name="Atreides", variantName="Classic", linked=True)
        second.update(name="Atreides", variantName="Silver")
        self.rows[:] = [first, second]
        choices = [{"id": first["id"], "enabled": False}, {"id": second["id"], "enabled": True}]
        picks = [{"id": row["id"], "seat": i, "ready": True} for i, row in enumerate(self.rows, 1)]
        self.load({"stage": "swap", "count": 2, "rule": "kiss", "draft": choices, "picks": picks})
        self.assertEqual(self.state()["stage"], "draft")
        self.assertEqual(self.draft_rows(), [choices[1]])
        self.assertEqual(list(self.positions()), ["Atreides / Silver"])
        self.assertFalse(self.pieces("pool"))

    def test_faction_link_can_select_a_hidden_variant(self):
        game = self.game
        self.search("absent")
        game.onChat("https://dune.zone/factions/silver-thread", game.Player.White)
        self.assertEqual(game.find(SEARCH_FIELD).input.value, "")
        self.assertTrue(game.find(HOUSE_71_DRIFT_MOON).highlighted)
        self.assertIn({"id": "a" * 32, "enabled": True}, self.draft_rows())
