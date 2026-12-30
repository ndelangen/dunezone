"""Follow setup and play from the table guide, including on older saves."""

import json
import re

from rulebook_fixtures import INDEX, PAIR, VOTE, WHITE_READER
from test import PHASES


class RulebookGuide:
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

    def test_guide_opens_the_current_chapter_without_advancing(self):
        self.play(opening=False)
        self.requests.clear()
        saved = self.state()
        self.guide()
        self.pages(white=2)
        self.assertIn(VOTE, self.game.find(WHITE_READER).data.Description)
        self.guide()
        self.pages()
        for i, phase in enumerate(PHASES, 1):
            with self.subTest(phase=phase):
                self.load(json.dumps({**saved, "phaseStep": i}))
                before = self.state()
                self.guide()
                self.pages(white=i + 4)
                self.assertNotIn("lamp", self.game.find(WHITE_READER).data.Description)
                after = self.state()
                for key in ("phaseStep", "opening", "turns", "storm"):
                    self.assertEqual(before.get(key), after.get(key))
                self.guide()
                self.pages()
        self.assertNotIn(INDEX, self.requests)

    def test_guide_includes_each_setup_instruction_including_storm_placement(self):
        faction = self.fixtures["factions/" + "a" * 32]
        faction["data"]["rules"]["treacheryCount"] = 1
        faction["data"]["leaders"] = [{"memberId": "One", "name": "One"}]
        faction["cardbacks"] = {"traitor": "/published/cards/test/back.jpg"}
        for kind in ("leaders", "traitors"):
            faction[kind] = [{"memberId": "One", "front": f"/published/{kind}/a/One.jpg"}]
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
                self.assertIn(step["text"], self.game.find(WHITE_READER).data.Description)
                self.assertEqual(self.state()["opening"]["index"], i)
                self.guide()
                self.pages()

    def test_guide_tracks_homebrew_phases_across_pages(self):
        extra = self.fixtures["factions/" + "a" * 32]["data"]["extraPhases"]
        for i in range(3):
            extra.append({
                "id": f"council-{i}", "type": "instruction", "before": "mentat-pause", "priority": i,
                "label": "Council", "symbol": "/vector/icon/balance.svg", "instructions": f"Count vote {i}.",
            })
        self.play(opening=False)
        game = self.game
        self.advance_to(11)
        self.guide()
        self.pages(white=2)
        self.assertIn("Count vote 2.", game.find(WHITE_READER).data.Description)
        self.guide()
        game.find("dz:phase:1").menu["Previous phase"]("White")
        game.flush(30)
        self.assertEqual(self.state()["phaseStep"], 10)
        self.assertFalse(game.find("dz:phase:11").getLock())
        self.guide()
        self.assertIn("Count vote 1.", game.find(WHITE_READER).data.Description)

    def test_guide_follows_active_step_and_stays_private(self):
        game = self.game
        self.play()
        self.guide()
        self.pages(white=2)
        opening = self.state()["opening"]
        step = opening["steps"][opening["index"] - 1]
        self.assertIn(step["text"], game.find(WHITE_READER).data.Description)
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
        self.assertIn(VOTE, game.find(WHITE_READER).data.Description)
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
        self.assertIn(VOTE, game.find(WHITE_READER).data.Description)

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
        instructions = self.game.find(WHITE_READER).data.Description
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
        page = game.find(WHITE_READER)
        page.data.CustomPDF.PDFPage = 9
        page.hidden = None
        self.load(game.onSave())
        self.pages(white=9)
        game.find(WHITE_READER).destruct()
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
