"""Choose factions and keep the selected row while browsing."""

from draft_catalogue import (
    FLEET_01, FLEET_04, HOUSE_04_DAWN, HOUSE_60_DAWN, HOUSE_71_QUERY, NEXT_ARROW, SCOPE_CONTROL,
    SEARCH_FIELD, catalogue, dawn_label,
)
from test import check_control, start_draft


class DraftSelection:
    def test_fresh_draft_starts_empty_and_deals_only_the_chosen_families(self):
        game = self.game
        self.load({"stage": "welcome", "count": 2})
        game.flip(game.find("KISS"))
        self.assertFalse(any(row["enabled"] for row in self.draft_rows()))
        self.assertEqual(set(self.positions()), {dawn_label(i) for i in range(60, 72)})
        self.assertEqual(len(self.token_guids()), 12)
        self.assertFalse(self.parked())
        self.check_pool(0)
        for crest in self.pieces():
            self.assertLess(crest.getPosition().z, 2.5)
            self.assertGreater(crest.getPosition().y, 0)
            self.assertEqual(len(crest.lines), 0)
        empty = game.find("dz:draft:empty")
        self.assertEqual(empty.data.Text.Text, "Your picks appear here")
        self.assertAlmostEqual(empty.getPosition().z, 7.65, delta=0.1)
        status = game.find("dz:draft:status")
        self.assertIn("0 in the draw", status.data.Text.Text)
        start_draft(game)
        self.assertEqual(self.state()["stage"], "draft")
        self.assertIn("Add random", status.data.Text.Text)
        game.dropOn(game.find("House 61 / Dawn"), empty)
        self.check_selected_row([61])
        self.assertFalse(empty.data.Text.Text)
        start_draft(game)
        self.assertEqual(self.state()["stage"], "draft")
        game.dropOn(game.find("House 70 / Dawn"), game.find("dz:draft:start"))
        self.check_selected_row([61, 70])
        self.assertIn("2 in the draw", status.data.Text.Text)
        start_draft(game)
        self.assertEqual(self.state()["stage"], "swap")
        self.assertCountEqual([row["id"] for row in self.state()["picks"]], [self.rows[i]["id"] for i in (61, 70)])

    def test_linked_families_open_first_and_toggling_preserves_the_draw(self):
        game = self.game
        game.flip(game.find(HOUSE_60_DAWN))
        initial = self.state()
        self.assertFalse(initial.get("allFactions"))
        self.assertEqual(set(self.positions()), {dawn_label(i) for i in range(60, 72)})
        field = game.find(SEARCH_FIELD)
        self.assertTrue(field.interactable and field.getLock())
        toggle = game.find("dz:draft:toggle")
        scope = game.find(SCOPE_CONTROL)
        check_control(scope, toggle, "Show all factions")
        self.assertAlmostEqual(scope.getPosition().z, field.getPosition().z)
        self.assertGreater(scope.getPosition().x, field.getPosition().x + 8)
        self.assertEqual(len(field.lines), 3)
        self.assertEqual(len(field.getButtons()), 0)
        self.assertFalse(game.find(NEXT_ARROW).interactable)
        self.toggle_scope("Red")
        self.assertEqual(self.state(), initial)
        game.Player.Red.seated = True
        self.toggle_scope("Red")
        self.assertEqual(toggle.data.Text.Text, "Show linked only")
        self.assertEqual(len(self.pieces()), 52)
        self.assertEqual(self.draft_rows(), initial["draft"])
        game.flip(game.find(NEXT_ARROW))
        before = self.state()
        self.assertTrue(before["allFactions"])
        self.assertEqual(before["page"], 2)
        self.load(before)
        self.assertEqual(self.state(), before)
        self.assertEqual(len(self.pieces()), 20)
        self.toggle_scope()
        self.assertEqual(self.state(), initial)
        self.assertEqual(len(self.pieces()), 12)

    def test_search_reaches_every_family_and_returns_to_the_prior_scope(self):
        game = self.game
        for all_factions, size in ((False, 12), (True, 52)):
            self.search(FLEET_04)
            self.assertEqual(list(self.positions()), [HOUSE_04_DAWN])
            self.load(self.state())
            self.assertEqual(list(self.positions()), [HOUSE_04_DAWN])
            self.search("")
            self.assertEqual(len(self.pieces()), size)
            self.assertEqual(bool(self.state().get("allFactions")), all_factions)
            self.search(FLEET_04)
            self.toggle_scope()
            self.assertTrue(self.state()["allFactions"])
            self.assertEqual(self.state()["search"], "")
            self.assertEqual(game.find(SEARCH_FIELD).input.value, "")
            self.assertEqual(len(self.pieces()), 52)

    def test_no_linked_factions_still_allows_search_and_browsing(self):
        self.rows[:] = self.rows[:3]
        self.load_draft()
        self.assertFalse(self.pieces())
        self.assertIn("No linked factions", self.game.find("dz:draft:page").data.Text.Text)
        self.search(FLEET_01)
        self.assertEqual(list(self.positions()), ["House 01 / Dawn"])
        self.search("")
        self.assertFalse(self.pieces())
        self.toggle_scope()
        self.assertEqual(len(self.pieces()), 3)
        self.assertFalse(any(row["enabled"] for row in self.draft_rows()))

    def test_clearing_search_returns_to_the_catalogue_page_even_after_reload(self):
        self.rows[:] = catalogue(125)
        self.load_all(page=3)
        initial = self.state()
        self.search("fleet", editing=True)
        self.game.flip(self.game.find(NEXT_ARROW))
        results = self.state()
        self.assertEqual(results["page"], 2)
        self.load(results)
        self.assertEqual(self.state(), results)
        self.search(FLEET_01, editing=True)
        self.assertEqual(self.state()["page"], 1)
        self.search("")
        self.assertEqual(self.state(), initial)
        self.search("absent")
        self.toggle_scope()
        self.assertEqual(self.state(), initial)

    def test_revealing_a_pick_replaces_the_page_to_return_to(self):
        self.load_all(page=2)
        game = self.game
        self.search("absent")
        game.onChat("https://dune.zone/factions/fleet-01", game.Player.White)
        game.flush()
        self.assertEqual(self.state()["page"], 1)
        self.search("fleet-48")
        game.onChat("!find", game.Player.White)
        game.flush()
        self.assertEqual(self.state()["page"], 1)
        self.assertTrue(game.find("House 01 / Dawn"))

    def test_unlinked_pick_on_shelf_opens_its_catalogue_page(self):
        game = self.game
        self.search("fleet-48")
        crest = self.pieces()[0]
        game.flip(crest)
        draw = self.draft_rows()
        self.search("")
        self.assertEqual(len(self.pieces()), 12)
        self.check_pool(1)
        small = self.pieces("pool")[0]
        self.assertEqual(small.getGUID(), crest.getGUID())
        game.dropOn(small, game.find("dz:draft:start"))
        self.assertTrue(self.state()["allFactions"])
        self.assertEqual(self.state()["page"], 2)
        self.assertEqual(self.draft_rows(), draw)
        self.assertTrue(game.find("House 48 / Dawn").highlighted)

    def test_add_random_prefers_the_linked_factions_in_the_default_view(self):
        for _ in range(3):
            self.add_random()
        picks = [row for row in self.draft_rows() if row["enabled"]]
        self.assertEqual(len(picks), 3)
        self.assertTrue(all(row in self.linked_picks() for row in picks))
        self.assertFalse(self.state().get("allFactions"))

    def test_random_draw_on_a_full_pool_keeps_the_current_picks(self):
        picks = [{"id": row["id"], "enabled": True} for row in self.draft_rows()]
        self.load_all(draft=picks)
        before = self.selected_ids()
        self.assertEqual(len(before), 72)
        self.add_random()
        self.assertEqual(self.selected_ids(), before)
        self.assertEqual(self.game.find("dz:draft:status").data.Text.Text, "Every faction is in the pool.")

    def test_random_faction_opens_the_page_with_the_new_pick(self):
        g = self.game
        self.load_draft(draft=self.linked_picks())
        before = self.selected_ids()
        self.add_random()
        after = self.selected_ids()
        added, = after - before
        self.assertLessEqual(before, after)
        self.assertTrue(self.state()["allFactions"])
        row = next(row for row in self.rows if row["id"] == added)
        self.assertTrue(g.find(f"{row['name']} / {row['variantName']}").highlighted)

    def test_pasted_faction_link_opens_the_page_with_an_unlinked_pick(self):
        game = self.game
        self.search("absent")
        game.onChat("https://dune.zone/factions/fleet-48", game.Player.White)
        game.flush()
        self.assertEqual(self.state()["search"], "")
        self.assertTrue(self.state()["allFactions"])
        self.assertEqual(self.state()["page"], 2)
        self.assertTrue(game.find("House 48 / Dawn").highlighted)
        self.assertIn({"id": self.rows[48]["id"], "enabled": True}, self.draft_rows())

    def test_selected_row_keeps_its_order_and_position_across_pages_and_search(self):
        self.load_all(draft=self.linked_picks())
        selected = self.check_selected_row(range(60, 72))
        seen = []
        for count, small in ((52, 0), (20, 12)):
            self.assertEqual(len(self.pieces()), count)
            self.check_pool(small)
            self.assertEqual(self.check_selected_row(range(60, 72)), selected)
            seen.extend(self.positions())
            self.game.flip(self.game.find(NEXT_ARROW))
        self.assertCountEqual(seen, [dawn_label(i) for i in range(72)])
        self.assertEqual(self.state()["page"], 1)
        self.check_pool(0)
        for term, small in ((FLEET_04, 12), (HOUSE_71_QUERY, 11), ("absent", 12), ("", 0)):
            self.search(term)
            self.check_pool(small)
            self.assertEqual(self.check_selected_row(range(60, 72)), selected)

    def test_six_linked_families_leave_room_for_forty_other_results(self):
        for row in self.rows[:66]:
            row["linked"] = False
        self.load_all(draft=self.linked_picks())
        self.assertEqual(len(self.pieces()), 46)
        selected = self.check_selected_row(range(66, 72))
        self.game.flip(self.game.find(NEXT_ARROW))
        self.assertEqual(len(self.pieces()), 26)
        self.check_pool(6)
        self.assertEqual(self.check_selected_row(range(66, 72)), selected)
        self.assertTrue(self.game.find("House 42 / Dawn"))

    def test_dragging_between_the_row_and_results_adds_and_removes_a_pick(self):
        self.load_all()
        game = self.game
        game.flip(game.find(HOUSE_60_DAWN))
        initial = self.draft_rows()
        crest = game.find(HOUSE_04_DAWN)
        self.assertLess(crest.getPosition().z, 2.5)
        game.dropOn(crest, game.find(HOUSE_60_DAWN))
        self.assertIn({"id": self.rows[4]["id"], "enabled": True}, self.draft_rows())
        self.assertAlmostEqual(crest.getPosition().z, 7.65, delta=0.1)
        game.dropOn(crest, game.find("House 05 / Dawn"))
        self.assertEqual(self.draft_rows(), initial)
        self.assertLess(crest.getPosition().z, 2.5)
