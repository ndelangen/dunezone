"""Click the deal controls and move cards between hands, shields and the table."""

import unittest
from importlib import import_module

from test import check_control, click_control, to_python

cards = import_module("test-opening-cards")


class OpeningRailTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cards.OpeningCardsTest.setUpClass()
        cls.script = cards.OpeningCardsTest.script + """
            railModule, cardModule = OpeningRail, OpeningCards
            function rail()
                play.order = {
                    {seat=1, name="West", token="/published/cards/one/face.jpg", color="#882233"},
                    {seat=2, name="East", token="/published/cards/two/face.jpg", color="#332288"}
                }
                Player.Red.seated = true
                OpeningRail.show(play, play.opening.steps[play.opening.index])
            end
            function medallion()
                for i=3,#play.order do game.session.seats[i] = "Guest" .. i end
                play.count, play.phaseStep, play.storm = #play.order, 0, 5
                play.phases = {{id="storm",label="Storm",symbol="/vector/icon/storrm_standalone.svg"}}
                play.auction = {limits={White=4,Red=4}}
                play.roster = {}
                for i, row in ipairs(play.order) do play.roster[i] = row.name end
                play.opening.cardsFirst = true
                for i, step in ipairs(play.opening.steps) do
                    step.title, step.text = step.kind, step.kind
                    step.symbol = "/vector/icon/traitor.svg"
                end
                play.opening.steps[3] = {kind="forces",title="Place troops",text="Place troops",
                    symbol="/vector/icon/shipment_disc.svg",ready=true}
                Opening.start(play)
                flush()
            end
            function gesture(flip, color)
                Opening.rotate(find("dz:setup:coin"), flip, false, play, color or "White", flip and 0 or 15, 0)
            end
        """

    def setUp(self):
        self.start_table()

    def start_table(self, treachery=3, fate=None):
        cards.OpeningCardsTest.setUp(self)
        self.g.begin(8, treachery, fate)
        self.g.rail()

    def press(self, key, color="White", alt=False):
        tag = "dz:opening:" + key
        piece = self.g.find(tag)
        if key.startswith("seat"):
            self.g.openingAction(piece, color, alt)
        elif piece.interactable:
            return click_control(self.g, tag, color)
        else:
            self.g.press(piece, color)
        self.g.flush()

    def label(self, seat):
        piece = self.g.find(f"dz:opening:seat{seat}:count")
        owner = {1: "White", 2: "Red"}[seat]
        hidden = set(piece.hidden.values())
        self.assertNotIn(owner, hidden)
        self.assertLessEqual({"Grey", "Black", "Red", "White", "Green"} - {owner}, hidden)
        return piece.data.Text.Text

    def assert_no_old_controls(self):
        present = {piece.getGMNotes() for piece in self.g.getObjects().values()}
        for key in ("collect", "delete", "proceed"):
            self.assertNotIn("dz:opening:" + key, present)
            self.assertNotIn("dz:opening:" + key + ":label", present)

    def assert_missing(self, key):
        present = {piece.getGMNotes() for piece in self.g.getObjects().values()}
        self.assertNotIn("dz:opening:" + key, present)

    def reset_traitors(self, color="White"):
        self.g.find("dz:setup:coin").menu["Reset traitor deck"](color)
        self.g.flush()

    def assert_redo_tile(self, title="Redo traitors"):
        tile = self.g.find("dz:opening:reset")
        self.assertEqual(tile.getName(), title)
        self.assert_tile(tile, 6.4)
        self.assertEqual(tile.getPosition().x, 0)
        guide = self.g.find("dz:opening:guide")
        self.assertLess(tile.getPosition().z + .6, guide.getPosition().z)

    def test_two_rows_keep_the_center_stack_clear_of_crests_and_instructions(self):
        self.execute("""
            for i=3,16 do
                play.opening.players[i]={seat=i, count=1}
                play.order[i]={seat=i, name="Guest" .. i, token=play.order[1].token, color="#332288"}
            end
        """)
        self.g.medallion()
        self.reset_traitors()
        pile = self.g.find("dz:traitors")
        top = self.g.find("dz:opening:seat4").getPosition().z
        self.assertGreater(pile.getPosition().z - 1.6, top + 1.13)
        self.assertLess(pile.getPosition().z + 1.6, self.g.find("dz:opening:advance").getPosition().z - 1.65)
        self.assertEqual(self.g.find("dz:opening:seat16").getPosition().z, -top)
        control = self.g.find("dz:opening:deal")
        self.assertEqual((control.getPosition().x, control.getPosition().z), (0, -5.95))
        self.assert_redo_tile()
        self.assert_no_old_controls()

    def test_another_player_can_finish_the_deal_without_redealing_the_first_crest(self):
        g = self.g
        g.medallion()
        pile = g.find("dz:traitors")
        self.press("seat2", "Red", alt=True)
        self.assertEqual(len(g.calls), 0)
        self.press("reset", "Green")
        self.assertTrue(pile.isDestroyed())
        replacement = g.find("dz:traitors")
        self.reset_traitors("Green")
        self.assertTrue(replacement.isDestroyed())
        self.press("seat1", "Green")
        self.assertEqual((len(g.hands.Red), len(g.hands.White)), (0, 2))
        self.assertEqual(self.label(1), "0 returned\n2 kept")
        self.press("seat1", "Red")
        self.press("deal", "Red")
        self.assertEqual(self.label(2), "0 returned\n2 kept")
        self.press("deal")
        self.assertEqual(len(g.calls), 2)
        self.assertEqual((len(g.hands.Red), len(g.hands.White)), (2, 2))
        self.assertEqual(self.label(1), "0 returned\n2 kept")
        self.assertFalse(g.find("dz:opening:seat1").interactable)
        self.assertTrue(g.find("dz:opening:seat1").getLock())

    def test_redo_clears_traitor_counts_and_leaves_skills_and_treachery_alone(self):
        g = self.g
        self.execute("""
            play.opening.skillBeside = true
            pile("dz:supply:leaderSkills", 5, 15)
            rail()
        """)
        self.press("skills")
        skills = [card for hand in (g.hands.White, g.hands.Red) for card in hand.values()]
        self.assertEqual(len(skills), 4)
        self.press("deal")
        self.execute('onObjectDrop("White", table.remove(hands.White)); flush()')
        self.assertEqual(self.label(1), "1 returned\n1 kept")
        self.assertEqual(self.label(2), "0 returned\n2 kept")
        self.assert_redo_tile()
        shuffles = g.shuffles
        self.press("reset", "Red")
        self.assertEqual(g.shuffles, shuffles + 1)
        self.assert_missing("seat1:count")
        self.assert_missing("seat2:count")
        self.assertTrue(g.find("dz:opening:seat1").interactable)
        self.assertTrue(g.find("dz:opening:seat2").interactable)
        self.assertEqual(g.traits(), (8, 1))
        deck = g.find("dz:traitors")
        self.assertTrue(deck.is_face_down)
        self.assertTrue(all(not card.isDestroyed() for card in skills))
        self.assertEqual(g.find("dz:opening:skills").data.Text.Text, "Leader skills dealt")
        self.assertFalse(g.supply.isDestroyed())
        self.assertEqual(g.supply.getQuantity(), 3)
        self.assert_tile(g.find("dz:opening:deal"), 8)
        self.press("deal", "Red")
        self.assertEqual(deck.getQuantity(), 4)
        self.assertEqual(self.label(1), "0 returned\n2 kept")
        self.assertEqual(self.label(2), "0 returned\n2 kept")

    def test_deck_in_hidden_area_and_hand_is_counted_once(self):
        self.press("deal")
        self.execute("""
            one = table.remove(hands.White)
            two = table.remove(hands.White)
            deck = group({one,two})[1]
            shield(deck)
            deck.zones[1].data.FogColor = "White"
            table.insert(hands.White, deck)
            onObjectEnterZone(deck.zones[1], deck)
            flush()
        """)
        self.assertEqual(self.label(1), "0 returned\n2 kept")
        self.execute("table.remove(hands.White); onObjectLeaveZone(deck.zones[1], deck); flush()")
        self.assertEqual(self.label(1), "0 returned\n2 kept")
        self.execute("local z=table.remove(deck.zones); onObjectLeaveZone(z, deck); flush()")
        self.assertEqual(self.label(1), "2 returned\n0 kept")
        self.assertEqual(self.label(2), "0 returned\n2 kept")
        self.assert_no_old_controls()

    def test_drop_updates_totals_without_replacing_the_crest(self):
        self.press("deal")
        crest = self.g.find("dz:opening:seat1")
        self.execute("""
            kept = table.remove(hands.White)
            shield(kept)
            kept.zones[1].data.FogColor = "White"
            returned = table.remove(hands.White)
            onObjectEnterZone(kept.zones[1], kept)
            onObjectDrop("White", returned)
            flush()
        """)
        self.assertEqual(self.label(1), "1 returned\n1 kept")
        self.assertEqual(crest.getGUID(), self.g.find("dz:opening:seat1").getGUID())
        self.g.rail()
        self.assertEqual(self.label(1), "1 returned\n1 kept")

    def test_another_players_withdrawal_does_not_block_the_count(self):
        self.press("deal")
        self.execute("""
            play.ring = {1, 10}
            local card = hands.White[1]
            card.held_by_color = "White"
            onObjectPickUp("White", card)
            table.remove(hands.White, 1)
            onObjectDrop("Red", table.remove(hands.Red))
            flush()
        """)
        self.assertEqual(self.label(1), "0 returned\n2 kept")
        self.assertEqual(self.label(2), "1 returned\n1 kept")

    def test_reload_hides_old_public_totals_before_restoring_private_reports(self):
        self.press("deal")
        report = self.g.find("dz:opening:seat1:count")
        self.execute('find("dz:opening:seat1:count").setInvisibleTo({}); railModule.restore()')
        self.assertEqual(report.data.Text.Text, "")
        self.assertIn("White", report.hidden.values())
        self.assertTrue(report.isDestroyed())
        self.g.rail()
        self.assertEqual(self.label(1), "0 returned\n2 kept")
        self.assertEqual(self.label(2), "0 returned\n2 kept")

    def test_deferred_hand_event_cannot_restore_counts_during_treachery(self):
        self.press("deal")
        self.execute("""
            onObjectLeaveZone(left.zones[1], table.remove(hands.White))
            play.opening.index=2
            rail()
            flush()
        """)
        self.assert_missing("seat1:count")
        self.assert_missing("seat2:count")
        self.assertEqual(self.g.find("dz:opening:seat1").data.Nickname, "Deal to West")
        self.assertEqual(self.g.find("dz:opening:seat2").data.Nickname, "Deal to East")
        self.press("treachery")
        self.assert_missing("seat1:count")
        self.assert_missing("seat2:count")

    def test_short_deck_warns_only_the_person_dealing_without_counts(self):
        self.execute("""
            Player.White.seated = true
            printToAll = function(text) public = text end
            printToColor = function(text, color) warning, recipient = text, color end
            play.opening.count = 5
        """)
        self.press("deal")
        self.assertIsNone(self.g.public)
        self.assertEqual(self.g.recipient, "White")
        self.assertIn("too few cards", self.g.warning)
        self.assertNotRegex(self.g.warning, r"\d")

    def test_short_public_deck_suggests_a_traitor_count_that_works(self):
        g = self.g
        g.medallion()
        tile = g.find("dz:setup:coin")
        g.onObjectNumberTyped(tile, "White", 5)
        self.execute("""
            printToAll = function(text) public = text end
            printToColor = function(text, color) warning, recipient = text, color end
        """)
        self.press("deal", "Red")
        self.assertIsNone(g.public)
        self.assertEqual(g.recipient, "Red")
        self.assertIn("8 cards", g.warning)
        self.assertIn("Type 4 over the gold phase icon", g.warning)
        self.assertEqual(g.play.opening.count, 5)
        self.assertEqual(len(g.calls), 0)
        g.onObjectNumberTyped(tile, "Red", 4)
        self.press("deal", "Red")
        self.assertEqual((len(g.hands.White), len(g.hands.Red)), (4, 4))

    def test_short_deck_after_a_single_deal_keeps_counts_private(self):
        g = self.g
        g.medallion()
        g.onObjectNumberTyped(g.find("dz:setup:coin"), "White", 5)
        self.press("seat1")
        self.execute("printToColor = function(text) warning = text end")
        self.press("deal", "Red")
        self.assertIn("finish by hand", g.warning)
        self.assertNotRegex(g.warning, r"\d")
        self.assertEqual((len(g.hands.White), len(g.hands.Red)), (5, 0))

    def test_an_unused_hand_cannot_change_the_short_deck_warning(self):
        g = self.g
        g.medallion()
        g.onObjectNumberTyped(g.find("dz:setup:coin"), "White", 5)
        self.execute("printToColor = function(text) warning = text end")
        self.press("deal")
        warning = g.warning
        self.execute('warning = nil; hands.Green[1] = pile("dz:traitors", 1, 100)')
        self.press("deal")
        self.assertEqual(g.warning, warning)

    def test_deal_controls_share_the_lower_slot_and_restore_removes_old_controls(self):
        deal = self.g.find("dz:opening:deal")
        self.assertEqual((deal.getPosition().x, deal.getPosition().z), (0, -4.8))
        self.assertEqual(deal.data.Nickname, "Deal 2 traitors each")
        self.assert_tile(deal)
        label = self.g.find("dz:opening:deal:label")
        reset = self.g.find("dz:opening:reset")
        self.assertLess(reset.data.ColorDiffuse.r, deal.data.ColorDiffuse.r)
        self.execute("""
            for _, key in ipairs({"reset","collect","delete","proceed","deal"}) do
                for _, suffix in ipairs({"",":label"}) do
                    spawnObjectData({data={Name="BlockSquare",GMNotes="dz:opening:" .. key .. suffix}})
                end
            end
            railModule.restore()
            rail()
        """)
        self.assertTrue(deal.isDestroyed())
        self.assertTrue(label.isDestroyed())
        self.assertTrue(reset.isDestroyed())
        self.assert_redo_tile()
        self.assert_tile(self.g.find("dz:opening:deal"))
        self.g.openingAction(deal, "Red", False)
        self.g.flush()
        self.assertEqual(len(self.g.calls), 0)
        self.assert_no_old_controls()
        self.execute("play.opening.index=2; rail()")
        self.assert_missing("deal")
        self.assert_missing("deal:label")
        self.assert_redo_tile("Redo treachery")
        control = self.g.find("dz:opening:treachery")
        self.assertEqual((control.getPosition().x, control.getPosition().z), (0, -4.8))
        self.assert_tile(control)
        reset = self.g.find("dz:opening:reset")
        self.assertLess(reset.data.ColorDiffuse.r, control.data.ColorDiffuse.r)
        self.assert_no_old_controls()

    def assert_tile(self, piece, width=10.8):
        label = self.g.find(piece.getGMNotes() + ":label")
        check_control(piece, label, piece.getName())
        self.assertAlmostEqual(piece.getPosition().y, .53)
        self.assertAlmostEqual(piece.getScale().x * 2.544, width)
        self.assertAlmostEqual(piece.getScale().z * .768, 1.2)
        self.assertFalse(piece.lines and len(piece.lines))

    def test_selecting_a_group_does_not_deal_or_reset(self):
        deal = self.g.find("dz:opening:deal")
        reset = self.g.find("dz:opening:reset")
        crest = self.g.find("dz:opening:seat1")
        for first, last in ((deal, crest), (crest, deal), (reset, crest), (crest, reset)):
            self.assertFalse(self.g.press(first, "Red", last))
            self.g.flush()
            self.assertEqual(len(self.g.calls), 0)
            self.assertFalse(self.g.left.isDestroyed() or self.g.right.isDestroyed())

    def test_forced_drags_return_the_control_to_its_caption_without_acting(self):
        for key in ("reset", "deal"):
            tile = self.g.find("dz:opening:" + key)
            original = to_python(tile.getPosition())
            self.g.dropOn(tile, self.g.find("dz:opening:seat1"))
            self.assertEqual(to_python(tile.getPosition()), original)
            self.assertFalse(self.g.left.isDestroyed() or self.g.right.isDestroyed())
            self.assertEqual(len(self.g.calls), 0)

    def test_treachery_tile_deals_each_factions_starting_hand_once(self):
        self.execute("play.opening.index=2; rail()")
        for _ in range(2):
            self.press("treachery", "Red")
            self.assertEqual((len(self.g.hands.White), len(self.g.hands.Red)), (2, 1))
            self.assertEqual(len(self.g.calls), 2)
        self.assert_missing("treachery:label")
        done = self.g.find("dz:opening:treachery")
        self.assertFalse(done.interactable)
        self.assertEqual(done.data.Text.Text, "Starting hands dealt")

    def test_redo_treachery_restores_the_deal_tile_after_the_last_card(self):
        g = self.g
        self.execute("showTreachery(); rail()")
        self.press("treachery", "Green")
        self.assert_missing("treachery:label")
        self.assert_redo_tile("Redo treachery")
        self.press("reset", "Green")
        self.assertEqual(g.play.opening.index, 2)
        self.assertEqual(g.traits(), (8, 2))
        deck = g.find("dz:supply:treachery")
        self.assertTrue(deck.is_face_down)
        self.assertEqual(deck.getQuantity(), 3)
        self.assert_tile(g.find("dz:opening:treachery"))
        self.assertTrue(g.find("dz:opening:seat1").interactable)
        self.assertTrue(g.find("dz:opening:seat2").interactable)
        self.press("seat1", "Green", alt=True)
        self.assertEqual(len(g.calls), 2)
        self.press("seat1", "Green")
        self.assertEqual(len(g.calls), 3)
        self.press("treachery", "Red")
        self.assertEqual(to_python(g.calls), [[2, "White"], [1, "Red"]] * 2)

    def test_redo_treachery_reopens_both_deals_when_fate_is_present(self):
        self.start_table(treachery=5, fate=4)
        g = self.g
        self.execute("showTreachery(); rail()")
        self.press("fate", "Green")
        self.press("treachery")
        self.assert_missing("treachery:label")
        self.assert_missing("fate:label")
        self.assert_redo_tile("Redo both decks")
        hint = g.find("dz:opening:reset").data.Description
        self.assertIn("Treachery", hint)
        self.assertIn("Fate", hint)
        self.press("reset", "Red")
        for key, size in (("treachery", 5), ("fate", 4)):
            deck = g.find("dz:supply:" + key)
            self.assertTrue(deck.is_face_down)
            self.assertEqual(deck.getQuantity(), size)
            self.assert_tile(g.find("dz:opening:" + key), 8)
        self.press("fate", "Red")
        self.press("treachery", "Red")
        self.assertEqual(to_python(g.calls), [[1, "White"], [1, "Red"], [2, "White"], [1, "Red"]] * 2)

    def test_finished_deal_replaces_the_tile_with_plain_text(self):
        deal = self.g.find("dz:opening:deal")
        guide = self.g.find("dz:opening:guide").data.Text
        advance = self.g.find("dz:opening:advance").data.Text
        self.assertEqual((guide.fontSize, advance.fontSize), (38, 38))
        self.assertEqual(to_python(guide.colorstate), to_python(advance.colorstate))
        self.assertEqual(self.g.find("dz:opening:deal:label").data.Text.fontSize, 42)
        self.press("deal", "Green")
        self.assertTrue(deal.isDestroyed())
        self.assert_missing("deal:label")
        done = self.g.find("dz:opening:deal")
        self.assertFalse(done.interactable)
        self.assertIsNone(done.button)
        self.assertFalse(done.lines and len(done.lines))
        self.assertEqual(done.data.Text.Text, "Traitors dealt")
        self.assertEqual(done.data.Text.fontSize, 34)
        instructions = self.g.find("dz:opening:guide").data.Text.Text
        self.assertIn("in your hand (F)", instructions)
        self.assertIn("drag them to the centre", instructions)
        self.press("deal", "Red")
        self.assertEqual(len(self.g.calls), 2)

    def test_no_redo_when_a_manual_setup_has_no_deck_to_reprint(self):
        self.execute("play.opening.manualTraitors=true; play.opening.traitors=0; play.opening.traitorSource={}; rail()")
        self.assert_missing("reset")
        self.assert_missing("reset:label")

    def test_instructions_match_manual_deals_fate_and_extra_steps(self):
        def guide():
            return self.g.find("dz:opening:guide").data.Text.Text

        self.execute("play.opening.manualTraitors=true; rail()")
        self.assert_missing("deal")
        self.assertIn("by hand", guide())
        self.assert_redo_tile()
        self.press("reset", "Red")
        self.assertEqual(self.g.traits(), (8, 1))
        self.assertEqual(self.g.shuffles, 1)
        self.assert_missing("deal")
        self.assertIn("by hand", guide())
        self.start_table(treachery=0, fate=4)
        self.execute("showTreachery(); rail()")
        self.assert_missing("treachery")
        self.assert_redo_tile("Redo Fate")
        self.assert_tile(self.g.find("dz:opening:fate"))
        self.assertIn("Fate", guide())
        self.press("fate")
        self.press("reset", "Green")
        self.assertEqual(self.g.find("dz:supply:fate").getQuantity(), 4)
        self.assert_tile(self.g.find("dz:opening:fate"))
        self.execute('play.opening.steps[2]={kind="instruction",text="Choose a leader.",ready=true}; rail()')
        self.assert_missing("fate:label")
        self.assert_missing("reset")
        self.assert_missing("reset:label")
        self.assertEqual(guide(), "Choose a leader.")
        self.assertIn("when ready", self.g.find("dz:opening:advance").data.Text.Text)
        self.execute("railModule.show(play, nil)")
        self.assert_missing("advance")
        self.assert_missing("guide")

    def test_guests_can_deal_leader_skills_beside_traitors(self):
        self.execute("""
            play.opening.skillBeside = true
            pile("dz:supply:leaderSkills", 5, 15)
            rail()
        """)
        deal, skills = self.g.find("dz:opening:deal"), self.g.find("dz:opening:skills")
        self.assertEqual((deal.getPosition().x, skills.getPosition().x), (-4.55, 4.55))
        self.assertEqual((deal.getPosition().z, skills.getPosition().z), (-4.8, -4.8))
        self.assertEqual(skills.data.Nickname, "Deal 2 skills each")
        self.assert_tile(deal, 8)
        self.assert_tile(skills, 8)
        self.assertLess(deal.getPosition().x + 4, skills.getPosition().x - 4)
        guide = self.g.find("dz:opening:guide")
        for action in (deal, skills):
            self.assertGreater(action.getPosition().z - .6, guide.getPosition().z)
        self.press("skills", "Green")
        self.assertEqual(to_python(self.g.calls), [[2, "White"], [2, "Red"]])
        self.execute("play.opening.index=2; rail()")
        self.assert_missing("skills")
        self.assert_missing("skills:label")

    def test_flip_waits_for_packing_and_turn_retries_after_a_failure(self):
        self.g.medallion()
        self.execute("""
            cardModule.pack = function(game, done)
                packCalls = (packCalls or 0) + 1
                packDone = done
            end
        """)
        medal = self.g.find("dz:setup:coin")
        self.assertEqual(set(medal.menu), {"Flip to continue", "Turn to continue", "Reset traitor deck"})
        self.assertNotIn("Flip to deal", medal.data.Description)
        self.g.gesture(True, "Green")
        self.g.flush()
        self.assertIsNone(self.g.packCalls)
        self.g.gesture(True, "Red")
        self.g.flush()
        self.assertEqual(self.g.play.opening.index, 1)
        self.assertEqual(self.g.packCalls, 1)
        self.g.gesture(False)
        self.press("deal")
        pile = self.g.find("dz:traitors")
        self.press("reset")
        self.reset_traitors()
        self.assertFalse(pile.isDestroyed())
        self.assertEqual(self.g.packCalls, 1)
        self.assertEqual(len(self.g.calls), 0)
        self.g.packDone("Set the cards down first.")
        self.g.flush()
        self.assertEqual(self.g.play.opening.index, 1)
        self.g.gesture(False, "Red")
        self.g.flush()
        self.assertEqual(self.g.packCalls, 2)
        self.g.packDone()
        self.g.packDone()
        self.g.flush()
        self.assertEqual(self.g.play.opening.index, 2)
        self.assertEqual(len(self.g.calls), 0)
        self.assertEqual(set(medal.menu), {"Flip to continue", "Turn to continue"})
        self.g.gesture(True)
        self.g.flush()
        self.assertEqual(self.g.play.opening.index, 3)

    def test_turn_waits_for_packing_and_treachery_turn_continues(self):
        self.g.medallion()
        self.execute("cardModule.pack = function(game, done) packDone = done end")
        self.g.gesture(False)
        self.g.flush()
        self.assertEqual(self.g.play.opening.index, 1)
        self.g.packDone()
        self.g.flush()
        self.assertEqual(self.g.play.opening.index, 2)
        self.g.gesture(False)
        self.g.flush()
        self.assertEqual(self.g.play.opening.index, 3)


if __name__ == "__main__":
    unittest.main()
