"""Deal and recover the Treachery and Fate decks during setup."""

from test import to_python


FATE_DECK = "dz:supply:fate"


class OpeningTreachery:
    def destroy_red_card(self):
        self.execute("table.remove(hands.Red).destruct()")

    def test_starting_treachery_uses_each_seats_count_including_the_last_single(self):
        self.g.begin(6)
        self.act("treachery", 1)
        self.reload()
        self.act("treachery")
        self.act("treachery", 2)
        self.assertEqual(to_python(self.g.calls), [[2, "White"], [1, "Red"]])
        self.assertEqual(self.g.traits(), (6, 2))
        self.assertIsNone(self.g.shuffles)

    def check_restored_deck(self, role, faces, x):
        tag = "dz:supply:" + role
        piles = [p for p in self.g.getObjects().values() if p.getGMNotes() == tag]
        self.assertEqual(len(piles), 1)
        deck = piles[0]
        self.assertTrue(deck.is_face_down)
        self.assertEqual(deck.shuffles, 1)
        self.assertEqual((deck.getPosition().x, deck.getPosition().z), (x, 4))
        prints = []
        for card in deck.data.ContainedObjects.values():
            self.assertEqual(card.GMNotes, tag)
            self.assertIsNone(card.Nickname)
            sheet = next(iter(card.CustomDeck.values()))
            self.assertEqual(sheet.BackURL, "https://dune.zone/api/tts/v1/images/cards/a/back.jpg?v=one")
            face = int(sheet.FaceURL.split("/")[-2])
            self.assertEqual(card.Memo, {201: "dz:battle:1", 202: "dz:battle:2"}.get(face))
            prints.append(face)
        self.assertCountEqual(prints, faces)

    def test_treachery_redo_restores_both_decks_without_redealing_or_changing_traitors(self):
        g = self.g
        g.begin(6, 5, 4)
        self.act("deal")
        self.assertIsNone(g.pack())
        g.showTreachery()
        self.act("treachery")
        self.act("fate")
        calls = to_python(g.calls)
        self.execute("""
            table.remove(hands.White).destruct()
            table.remove(hands.White).destruct()
            shield(table.remove(hands.Red))
            factionCard = pile("dz:treachery", 1)
            table.insert(hands.Red, factionCard)
        """)
        kept = g.hands.White[1]
        stored = to_python(g.find("More decks and tokens").data.ContainedObjects)
        self.reload()
        self.act("reset")
        self.check_restored_deck("treachery", range(201, 206), -1.38)
        self.check_restored_deck("fate", range(301, 305), 1.38)
        self.assertFalse(kept.isDestroyed())
        self.assertFalse(g.factionCard.isDestroyed())
        self.assertEqual(g.traits(), (4, 4))
        self.assertEqual(to_python(g.find("More decks and tokens").data.ContainedObjects), stored)
        self.reload()
        self.assertEqual(g.play.opening.index, 2)
        self.assertEqual(to_python(g.play.opening.dealt), {
            "traitors": {"1": 2, "2": 2}, "skills": {}, "treachery": {}, "fate": {},
        })
        self.assertEqual(to_python(g.calls), calls)
        for _ in range(2):
            self.act("treachery")
            self.act("fate")
        self.assertEqual(to_python(g.calls), calls + [[2, "White"], [1, "Red"], [1, "White"], [1, "Red"]])

    def test_treachery_redo_with_only_the_treachery_deck(self):
        self.g.begin(0)
        self.g.showTreachery()
        self.act("treachery", 1)
        self.act("reset")
        self.check_restored_deck("treachery", range(201, 204), 0)
        self.assertEqual(to_python(self.g.calls), [[2, "White"]])
        self.assertEqual(to_python(self.g.play.opening.dealt.treachery), {})

    def test_treachery_redo_with_only_the_fate_deck(self):
        self.g.begin(0, 0, 2)
        self.g.showTreachery()
        self.act("fate")
        self.act("reset")
        self.check_restored_deck("fate", [301, 302], 0)
        self.assertEqual(to_python(self.g.calls), [[1, "White"], [1, "Red"]])
        self.assertEqual(to_python(self.g.play.opening.dealt.fate), {})

    def test_reload_recovers_both_decks_across_hands_and_piles_when_counts_match(self):
        g = self.g
        g.begin(0, 5, 4)
        g.showTreachery()
        self.act("treachery", 1)
        self.act("fate")
        g.play.opening.treacherySource = None
        g.play.opening.fateSource = None
        self.reload()
        self.act("reset")
        self.check_restored_deck("treachery", range(201, 206), -1.38)
        self.check_restored_deck("fate", range(301, 305), 1.38)
        deck = g.find("dz:supply:treachery")
        fate = g.find(FATE_DECK)
        g.play.opening.treacherySource = None
        self.execute('table.remove(find("dz:supply:treachery").data.ContainedObjects)')
        self.reload()
        self.act("reset", error="original")
        self.assertFalse(deck.isDestroyed() or fate.isDestroyed())
        self.assertEqual(deck.getQuantity(), 4)

    def test_legacy_save_recovers_the_unopened_fate_deck_without_its_case_cover(self):
        g = self.g
        g.begin(0, 5, 4)
        g.play.opening.fateSource = None
        g.play.opening.fateCount = None
        self.reload()
        g.showTreachery()
        self.act("fate")
        self.destroy_red_card()
        self.act("reset")
        self.check_restored_deck("fate", range(301, 305), 1.38)

    def test_legacy_save_with_unknown_dealt_fate_count_leaves_both_decks_alone(self):
        g = self.g
        g.begin(0, 5, 4)
        g.showTreachery()
        self.act("fate")
        self.destroy_red_card()
        g.play.opening.fateSource = None
        g.play.opening.fateCount = None
        self.reload()
        before = {p.getGUID() for p in g.getObjects().values()}
        self.act("reset", error="original")
        self.assertEqual({p.getGUID() for p in g.getObjects().values()}, before)
        self.assertEqual(to_python(g.play.opening.dealt.fate), {"1": 1, "2": 1})

    def test_manual_fate_draw_without_a_ledger_cannot_redefine_the_original_count(self):
        g = self.g
        g.begin(0, 5, 4)
        g.showTreachery()
        g.find(FATE_DECK).deal(1, "Red")
        self.destroy_red_card()
        g.play.opening.fateSource = None
        g.play.opening.fateCount = None
        self.reload()
        self.act("reset", error="original")
        self.assertIsNone(g.play.opening.fateSource)
        self.assertEqual(g.find(FATE_DECK).getQuantity(), 3)

    def test_unsafe_fate_pile_prevents_redo_before_either_deck_changes(self):
        g = self.g
        g.begin(0, 5, 4)
        g.showTreachery()
        self.act("treachery", 1)
        g.remaining = g.find(FATE_DECK)
        self.act("fate")
        g.shield(g.remaining)
        ledger, shuffles = to_python(g.play.opening.dealt), g.shuffles
        for problem, setup in [
            ("mixed", 'remaining.data.ContainedObjects[1].GMNotes = "unrelated"'),
            ("down", 'remaining.data.ContainedObjects[1].GMNotes = "dz:supply:fate"; remaining.held_by_color = "White"'),
            ("bag", 'remaining.held_by_color = nil; caseModule.ensure().putObject(remaining)'),
        ]:
            with self.subTest(problem=problem):
                self.execute(setup)
                before = {p.getGUID() for p in g.getObjects().values()}
                self.act("reset", error=problem)
                self.assertEqual({p.getGUID() for p in g.getObjects().values()}, before)
                self.assertEqual(to_python(g.play.opening.dealt), ledger)
                self.assertEqual(g.shuffles, shuffles)

    def test_second_deck_spawn_failure_leaves_the_original_deal_intact(self):
        g = self.g
        g.begin(0, 5, 4)
        g.showTreachery()
        self.act("treachery", 1)
        self.act("fate")
        before = {p.getGUID() for p in g.getObjects().values()}
        ledger = to_python(g.play.opening.dealt)
        self.execute("""
            local spawn = spawnObjectData
            spawnObjectData = function(params)
                if params.data.GMNotes == "dz:supply:fate" then error("Failed to spawn Fate") end
                return spawn(params)
            end
        """)
        self.act("reset", error="original")
        self.assertEqual({p.getGUID() for p in g.getObjects().values()}, before)
        self.assertEqual(to_python(g.play.opening.dealt), ledger)

    def test_native_fate_deal_waits_for_the_last_card_to_spawn(self):
        self.g.begin(0)
        self.execute("""
            play.opening.fate = true
            local deck = pile("dz:supply:fate", 2)
            local deal = deck.deal
            deck.deal = function(n, color)
                deal(n, color)
                local last = deck.remainder
                deck.remainder = nil
                last.setLock(true)
                Wait.frames(function() last.setLock(false) end, 6)
            end
        """)
        self.act("fate")
        self.assertEqual(to_python(self.g.calls), [[1, "White"], [1, "Red"]])
        self.act("fate")
        self.assertEqual(len(self.g.calls), 2)
