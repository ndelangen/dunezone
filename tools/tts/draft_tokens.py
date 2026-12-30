"""Check crest placement, motion and native Tabletop Simulator states."""

import math

from draft_catalogue import (
    DRAFT_PREFIX, FLEET_01, FLEET_04, HOUSE_04_DAWN, HOUSE_60_DAWN, HOUSE_71_DAWN,
    HOUSE_71_DRIFT_MOON, HOUSE_71_QUERY, NEXT_ARROW, SEARCH_FIELD, catalogue, dawn_label,
)
from test import start_draft

LAST_CREST = "dz:draft:crest:52"


class DraftTokens:
    def check_spacing(self):
        crests = self.pieces() + self.pieces("pool")
        keys = ("prev", "next", "start", "random", "count", "skin", "rule", "eye")
        neighbours = crests + [self.game.find(DRAFT_PREFIX + key) for key in keys]
        for i, crest in enumerate(crests):
            p = crest.getPosition()
            for other in neighbours[i + 1:]:
                q = other.getPosition()
                if q.y < 0:
                    continue
                gap = math.hypot(p.x - q.x, p.z - q.z) - crest.getScale().x - other.getScale().x
                self.assertGreater(gap, 0, (crest.data.Nickname, other.data.Nickname))

    def test_full_page_clears_the_selected_row_and_controls(self):
        self.load_all()
        self.assertEqual(len(self.pieces()), 52)
        self.check_spacing()
        self.load_all(draft=self.linked_picks())
        self.check_spacing()

    def test_large_selections_use_multiple_rows_without_overlap(self):
        self.rows[:] = catalogue(116)
        choices = [{"id": row["id"], "enabled": True} for row in self.rows[:116]]
        self.load_all(count=6, draft=choices)
        self.assertEqual(len(self.pieces()), 52)
        self.check_pool(64)
        self.assertGreater(len({p.getPosition().z for p in self.pieces() + self.pieces("pool")}), 1)
        self.check_spacing()

    def test_single_variant_match_keeps_its_arrows_when_selected(self):
        self.load_all(draft=self.linked_picks())
        game = self.game
        selected = self.check_selected_row(range(60, 72))
        self.search(HOUSE_71_QUERY)
        self.assertEqual(len(self.pieces()), 1)
        self.assertEqual(self.check_selected_row(range(60, 72)), selected)
        for key in ("prev", "next"):
            self.assertTrue(game.find(DRAFT_PREFIX + key).interactable)
        game.flip(self.pieces()[0])
        focused = self.pieces()[0]
        self.assertAlmostEqual(focused.getPosition().x, 0)
        self.assertAlmostEqual(focused.getPosition().z, -4.5)
        self.assertAlmostEqual(focused.getScale().x, 3.12)
        for key, x in (("prev", -5), ("next", 5)):
            arrow = game.find(DRAFT_PREFIX + key)
            self.assertTrue(arrow.interactable)
            self.assertAlmostEqual(arrow.getPosition().x, x)
            self.assertAlmostEqual(arrow.getPosition().z, -4.5)
        self.assertEqual(game.find(NEXT_ARROW).data.Nickname, "Next variant")
        self.check_spacing()
        self.search("house 70")
        for key in ("prev", "next"):
            arrow = self.game.find(DRAFT_PREFIX + key)
            self.assertFalse(arrow.interactable)
            self.assertLess(arrow.getPosition().y, 0)
        self.search("")
        self.assertEqual(self.game.find(NEXT_ARROW).data.Nickname, "Next page")
        self.assertEqual(len(self.pieces()), 52)

    def test_dropping_an_off_page_pick_on_a_lower_result_removes_it(self):
        game = self.game
        self.load_all(count=6, draft=self.linked_picks())
        game.flip(game.find(NEXT_ARROW))
        result = game.find("House 48 / Dawn")
        small = self.pieces("pool")[0]
        chosen = small.getGMNotes().split(":")[-1]
        game.dropOn(small, small)
        self.assertEqual(self.state()["page"], 2)
        self.check_pool(12)
        game.dropOn(small, result)
        self.assertEqual(self.state()["page"], 2)
        self.check_pool(11)
        self.assertIn({"id": chosen, "enabled": False}, self.draft_rows())

    def test_resize_preserves_the_field_but_reload_invalidates_it(self):
        self.load_all()
        game = self.game
        old = game.find(SEARCH_FIELD)
        game.onObjectNumberTyped(game.find("dz:draft:count"), "White", 3)
        game.flush()
        self.assertEqual(old.getGUID(), game.find(SEARCH_FIELD).getGUID())
        self.assertEqual(self.state()["count"], 3)
        self.load(self.state())
        self.assertTrue(old.isDestroyed())
        game.searchFactions(old, "White", FLEET_01, False)
        self.assertEqual(self.state()["search"], "")
        self.assertEqual(len(self.pieces()), 52)

    def test_page_turn_retires_old_crests_in_order_and_can_reverse_mid_flight(self):
        self.load_all()
        game = self.game
        initial = self.token_guids()
        # The next page occupies the first two rows. Only the last two can fade out.
        covered = game.find("dz:draft:crest:13")
        first, last = game.find("dz:draft:crest:33"), game.find(LAST_CREST)
        r1, r2 = first.getScale().x, last.getScale().x
        game.flip(game.find(NEXT_ARROW), 10)
        self.assertLess(covered.getPosition().y, 0)
        self.assertTrue(first.getLock() and not first.interactable)
        self.assertGreater(first.getPosition().y, 0)
        self.assertLess(first.getScale().x, r1)
        self.assertEqual(last.getScale().x, r2)
        both_pages = self.token_guids()
        self.assertEqual(len(both_pages), 72)
        self.assertLessEqual(initial.items(), both_pages.items())
        game.flip(game.find("dz:draft:prev"))
        self.assertEqual(self.token_guids(), both_pages)
        self.assertEqual((first.getScale().x, last.getScale().x), (r1, r2))
        for crest in self.pieces():
            self.assertGreater(crest.getPosition().y, 0)
            self.assertTrue(crest.interactable and not crest.getLock())

    def test_selecting_the_first_arrival_repositions_the_rest_of_the_page(self):
        game = self.game
        self.toggle_scope()
        game.flip(game.find(NEXT_ARROW), 42)
        first = game.find("dz:draft:crest:1")
        self.assertTrue(first.interactable)
        self.assertFalse(game.find("dz:draft:crest:20").interactable)
        game.flip(first)
        self.assertGreater(first.getPosition().z, 2.85)
        self.assertTrue(all(o.interactable and not o.getLock() for o in self.pieces()))
        # A reload lays out the same picks without the previous page's flights.
        settled = self.positions()
        self.load(self.state())
        self.assertEqual(self.positions(), settled)

    def test_show_all_releases_a_crest_still_moving_between_rows(self):
        game = self.game
        first = game.find(HOUSE_60_DAWN)
        other = game.find("House 61 / Dawn")
        self.execute('find("House 61 / Dawn").isSmoothMoving = function() return true end')
        game.flip(first, 1)
        self.assertTrue(other.getLock() and not other.interactable)
        self.toggle_scope()
        self.assertTrue(other.interactable and not other.getLock())
        game.flip(other)
        self.assertIn({"id": self.rows[61]["id"], "enabled": True}, self.draft_rows())

    def test_narrowing_a_live_search_keeps_the_single_match_at_full_size(self):
        self.search("fleet-0", editing=True)
        self.search("fleet-00", editing=True)
        self.game.flush()
        [match] = self.pieces()
        self.assertEqual(match.data.Nickname, "House 00 / Dawn")
        self.assertAlmostEqual(match.getScale().x, 3.12)
        self.assertTrue(match.interactable and not match.getLock())

    def test_live_filter_keeps_the_match_clear_and_cancels_stale_exits(self):
        self.load_all()
        game = self.game
        initial = self.positions()
        radius = game.find(LAST_CREST).getScale().x
        self.search(FLEET_01, editing=True)
        match = self.pieces()[0]
        self.assertTrue(match.interactable)
        self.assertEqual(match.getScale().x, 3.12)
        game.flush(5)
        fading = [o for o in self.parked() if o.getPosition().y > 0]
        self.assertTrue(fading)
        for obj in fading:
            p, q = obj.getPosition(), match.getPosition()
            self.assertGreater(math.hypot(p.x - q.x, p.z - q.z), match.getScale().x + obj.getScale().x)
        self.search("", editing=True)
        last = game.find(LAST_CREST)
        self.assertTrue(last.interactable)
        self.assertLess(last.getScale().x, radius)
        game.flush()
        self.assertEqual(last.getScale().x, radius)
        self.assertEqual(self.positions(), initial)
        self.assertTrue(all(o.getPosition().y < 0 for o in self.parked()))

    def test_search_clears_displaced_crests_from_the_match_and_variant_arrows_immediately(self):
        game = self.game
        self.load_all()
        self.search(HOUSE_71_QUERY)
        targets = [game.find(DRAFT_PREFIX + key).getPosition() for key in ("prev", "crest:1", "next")]
        self.search("")
        displaced = [game.find(dawn_label(i)) for i in range(3)]
        for crest, pos in zip(displaced, targets):
            crest.setPosition({1: pos.x, 2: pos.y, 3: pos.z})
        self.search(HOUSE_71_QUERY, editing=True)
        for crest in displaced:
            self.assertLess(crest.getPosition().y, 0)
        for key in ("prev", "crest:1", "next"):
            self.assertTrue(game.find(DRAFT_PREFIX + key).interactable)

    def test_search_during_page_turn_cancels_the_old_entrance(self):
        self.load_all()
        game = self.game
        game.flip(game.find(NEXT_ARROW), 1)
        old = self.pieces()
        self.assertEqual(len(old), 20)
        self.assertTrue(all(crest.getLock() and not crest.interactable for crest in old))
        self.search(FLEET_01)
        for crest in old:
            self.assertFalse(crest.isDestroyed())
            self.assertTrue(crest.getLock() and not crest.interactable)
            self.assertTrue(crest.getGMNotes().startswith("dz:draft:parked:"))
            self.assertLess(crest.getPosition().y, 0)
            self.assertGreater(math.hypot(crest.getPosition().x, crest.getPosition().z), 49)
            self.assertFalse(crest.data.Hands)
            self.assertEqual(len(crest.hidden), 18)
        self.assertEqual(list(self.positions()), ["House 01 / Dawn"])
        crest = self.pieces()[0]
        self.assertFalse(crest.getLock())
        self.assertGreater(crest.getPosition().y, 0)

    def check_visible_crests(self):
        for o in self.pieces():
            self.assertFalse(o.getLock())
            self.assertTrue(o.interactable)
            self.assertFalse(o.hidden and len(o.hidden))

    def test_pages_search_and_selection_keep_the_same_physical_tokens(self):
        self.load_all()
        game = self.game
        initial = {o.data.Nickname: o.getGUID() for o in self.pieces()}
        for _ in range(2):
            game.flip(game.find(NEXT_ARROW))
        for term in (HOUSE_71_QUERY, "absent", FLEET_04, ""):
            self.search(term)
        after = {o.data.Nickname: o.getGUID() for o in self.pieces()}
        self.assertEqual(initial, after)
        self.check_visible_crests()
        crest = game.find(HOUSE_60_DAWN)
        for expected in [1, 0]:
            game.flip(crest)
            self.assertEqual(len(crest.lines), expected)
            self.assertEqual(crest.getGUID(), initial[HOUSE_60_DAWN])
        self.assertEqual(len(self.parked()), 20)
        self.assertNotIn("parked", game.onSave())
        self.load(self.state())
        self.assertFalse(self.parked())
        self.assertEqual(len(self.token_guids()), 52)

    def test_variant_arrows_reuse_both_faces_and_png_selection_rim(self):
        self.rows[71].pop("emblemObj")
        self.load_draft()
        self.search(HOUSE_71_QUERY)
        crest = self.pieces()[0]
        self.assertEqual(crest.data.Name, "Custom_Tile")
        self.game.flip(crest)
        self.assertEqual(len(crest.lines), 1)
        self.game.flip(crest)
        self.assertEqual(len(crest.lines), 0)
        self.game.turn(self.game.find(NEXT_ARROW), 15)
        self.assertEqual(self.pieces()[0].data.Nickname, HOUSE_71_DRIFT_MOON)
        self.game.turn(self.game.find("dz:draft:prev"), 15)
        self.assertEqual(self.pieces()[0].getGUID(), crest.getGUID())
        self.assertTrue(crest.isDestroyed())
        crest = self.pieces()[0]
        self.game.flip(crest)
        self.assertEqual(len(crest.lines), 1)
        self.assertGreater(crest.lines[1].points[1].y, 0.125)

    def test_large_catalogue_bounds_parked_models(self):
        self.rows[:] = catalogue(225)
        self.load_all()
        seen = {}
        for page in range(10):
            visible = {tile.data.CustomImage.ImageURL: tile.getGUID() for tile in self.pieces()}
            seen.update(visible)
            self.assertEqual(len(seen), min(52 * (page + 1), 225))
            self.assertEqual(self.token_guids(), seen)
            self.assertEqual(len(self.parked()), len(seen) - len(visible))
            self.game.flip(self.game.find(NEXT_ARROW))

    def test_eighty_variant_turns_keep_one_physical_token_per_family(self):
        for families in (1, 72):
            with self.subTest(families=families):
                self.check_variant_turns(families)

    def check_variant_turns(self, families):
        self.rows[:] = catalogue()[:families]
        for i in range(80):
            key = f"{i + 100:032d}"
            self.rows.append({**self.rows[0], "id": key, "slug": f"alternate-{i}", "variantName": f"Edition {i}",
                              "token": f"/published/faction-tokens/{key}/token.jpg"})
        self.load_draft(search="House 00")
        for _ in range(80):
            self.game.turn(self.pieces()[0], 15)
        self.assertEqual(len(self.pieces()[0].getStates()), 80)
        self.assertEqual(len(self.pieces()), 1)
        self.assertFalse(self.parked() or self.pieces("pool"))

    def test_state_menu_rebinds_the_same_family_through_search_and_reload(self):
        game = self.game
        game.flip(game.find(HOUSE_71_DAWN))
        self.search(HOUSE_71_QUERY)
        search = game.find(SEARCH_FIELD).getGUID()
        original = self.pieces()[0]
        self.assertEqual(original.getStateId(), 1)
        self.assertEqual(original.getStates()[1].nickname, HOUSE_71_DRIFT_MOON)
        selected = original.setState(2)
        game.flush()
        self.assertTrue(original.isDestroyed())
        self.assertEqual(self.pieces()[0].getGUID(), selected.getGUID())
        self.assertTrue(selected.interactable and not selected.getLock())
        self.assertEqual(len(selected.lines), 1)
        self.assertEqual(search, game.find(SEARCH_FIELD).getGUID())
        self.assertIn({"id": "a" * 32, "enabled": True}, self.draft_rows())
        self.search("house 02")
        small = game.find("dz:draft:pool:" + self.rows[71]["id"])
        self.assertEqual(small.getStateId(), 2)
        radius = small.getScale().x
        restored = small.setState(1)
        game.flush()
        self.assertEqual(restored.getGUID(), original.getGUID())
        self.assertAlmostEqual(restored.getScale().x, radius)
        self.assertTrue(restored.data.Nickname.endswith("Dawn"))
        self.search(HOUSE_71_QUERY)
        game.turn(self.pieces()[0], 15)
        self.load(self.state())
        self.assertEqual(self.pieces()[0].getStateId(), 2)
        self.assertEqual(len(self.pieces()[0].getStates()), 1)
        self.assertEqual(self.pieces()[0].data.Nickname, HOUSE_71_DRIFT_MOON)

    def test_native_state_is_locked_in_on_deal(self):
        game = self.game
        self.load_draft(draft=[{"id": self.rows[i]["id"], "enabled": True} for i in (60, 71)])
        game.find(HOUSE_71_DAWN).setState(2)
        game.flush()
        start_draft(game)
        for _ in range(2):
            snapshot = self.state()
            self.assertEqual(snapshot["stage"], "swap")
            self.assertEqual({pick["id"] for pick in snapshot["picks"]}, {self.rows[60]["id"], "a" * 32})
            for o in game.getObjects().values():
                self.assertEqual(o.getStateId(), -1)
            game.onChat("https://dune.zone/factions/fleet-71", game.Player.White)
            self.load(snapshot)

    def test_same_emblem_with_different_printed_tokens_reuses_each_variant_tile(self):
        self.search(HOUSE_71_QUERY)
        original = self.pieces()[0]
        self.game.turn(original, 15)
        silver = self.pieces()[0]
        self.assertNotEqual(silver.getGUID(), original.getGUID())
        self.assertEqual(silver.data.Name, "Custom_Tile")
        self.assertTrue(silver.data.CustomImage.ImageURL.endswith(f"/{'a' * 32}/token.jpg?v=silver"))
        self.assertEqual(silver.data.Nickname, HOUSE_71_DRIFT_MOON)
        self.assertIn("silver-thread", silver.data.Description)
        self.game.turn(silver, 15)
        self.assertEqual(self.pieces()[0].getGUID(), original.getGUID())
        self.assertTrue(original.data.CustomImage.ImageURL.endswith(f"/{71:032d}/token.jpg?v=dawn"))
        self.game.turn(self.pieces()[0], 15)
        self.assertEqual(self.pieces()[0].getGUID(), silver.getGUID())

    def test_crest_reclaimed_after_tts_assigns_its_guid(self):
        self.load_all()
        game = self.game
        self.execute("""
            waiting = find("House 04 / Dawn")
            assigned = waiting.getGUID
            waiting.getGUID = function() return "" end
        """)
        game.onChat("!find absent", game.Player.White)
        self.assertTrue(game.waiting.getLock())
        self.execute("waiting.getGUID = assigned")
        game.onChat("!find", game.Player.White)
        game.flush()
        self.assertEqual(game.find(HOUSE_04_DAWN).getGUID(), game.assigned())
        self.assertGreater(game.waiting.getPosition().y, 0)
        self.assertFalse(game.waiting.getLock())

    def test_only_host_or_seated_players_can_submit_with_all_crests_down(self):
        game = self.game
        self.search(FLEET_01, "Red")
        game.onChat("!find fleet-02", game.Player.Red)
        self.assertEqual(game.find(SEARCH_FIELD).input.value, "")
        game.Player.Red.seated = True
        self.search("fleet-03", "Red")
        self.assertEqual(list(self.positions()), ["House 03 / Dawn"])
        crest = self.pieces()[0]
        crest.held_by_color = "Red"
        self.search(FLEET_04)
        self.toggle_scope()
        game.onChat("!find fleet-05", game.Player.White)
        self.assertEqual(game.find(SEARCH_FIELD).input.value, "fleet-03")
        self.assertFalse(crest.isDestroyed())
        crest.held_by_color = None
        game.onChat("!find fleet-06", game.Player.Red)
        game.flush()
        self.assertEqual(list(self.positions()), ["House 06 / Dawn"])
