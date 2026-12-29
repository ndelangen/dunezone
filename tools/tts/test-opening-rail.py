"""Click the deal controls and move cards between hands, shields and the table."""

import unittest
from importlib import import_module

from test import check_control, click_control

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
                for i=3,#play.order do seats[i] = "Guest" .. i end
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
        cards.OpeningCardsTest.setUp(self)
        self.g.begin(8)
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
        self.assertTrue({"Grey", "Black", "Red", "White", "Green"} - {owner} <= hidden)
        return piece.data.Text.Text

    def assert_no_old_controls(self):
        present = {piece.getGMNotes() for piece in self.g.getObjects().values()}
        for key in ("reset", "collect", "delete", "proceed"):
            self.assertNotIn("dz:opening:" + key, present)
            self.assertNotIn("dz:opening:" + key + ":label", present)

    def assert_missing(self, key):
        present = {piece.getGMNotes() for piece in self.g.getObjects().values()}
        self.assertNotIn("dz:opening:" + key, present)

    def reset_traitors(self, color="White"):
        self.g.find("dz:setup:coin").menu["Reset traitor deck"](color)
        self.g.flush()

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
        self.assert_no_old_controls()

    def test_guest_can_deal_to_another_crest_then_everyone_without_redealing(self):
        g = self.g
        g.medallion()
        pile = g.find("dz:traitors")
        self.press("seat1", "Green")
        self.press("deal", "Green")
        self.reset_traitors("Green")
        self.press("seat2", "Red", True)
        self.assertFalse(pile.isDestroyed())
        self.assertEqual(len(g.calls), 0)
        self.press("seat1", "Red")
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

    def test_deal_controls_share_the_lower_slot_and_restore_removes_old_controls(self):
        deal = self.g.find("dz:opening:deal")
        self.assertEqual((deal.getPosition().x, deal.getPosition().z), (0, -4.8))
        self.assertEqual(deal.data.Nickname, "Deal 2 traitors each")
        self.assert_tile(deal)
        label = self.g.find("dz:opening:deal:label")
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
        self.assert_tile(self.g.find("dz:opening:deal"))
        self.g.openingAction(deal, "Red", False)
        self.g.flush()
        self.assertEqual(len(self.g.calls), 0)
        self.assert_no_old_controls()
        self.execute("play.opening.index=2; rail()")
        self.assert_missing("deal")
        self.assert_missing("deal:label")
        control = self.g.find("dz:opening:treachery")
        self.assertEqual((control.getPosition().x, control.getPosition().z), (0, -4.8))
        self.assert_tile(control)
        self.assert_no_old_controls()

    def assert_tile(self, piece, width=10.8):
        label = self.g.find(piece.getGMNotes() + ":label")
        check_control(piece, label, piece.getName())
        self.assertAlmostEqual(piece.getPosition().y, .53)
        self.assertAlmostEqual(piece.getScale().x * 2.544, width)
        self.assertAlmostEqual(piece.getScale().z * .768, 1.2)
        self.assertFalse(piece.lines and len(piece.lines))

    def test_selecting_a_group_does_not_deal(self):
        deal = self.g.find("dz:opening:deal")
        crest = self.g.find("dz:opening:seat1")
        for first, last in ((deal, crest), (crest, deal)):
            self.assertFalse(self.g.press(first, "Red", last))
            self.g.flush()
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

    def test_finished_deal_replaces_the_tile_with_plain_text(self):
        deal = self.g.find("dz:opening:deal")
        self.press("deal", "Red")
        self.assertTrue(deal.isDestroyed())
        self.assert_missing("deal:label")
        done = self.g.find("dz:opening:deal")
        self.assertFalse(done.interactable)
        self.assertIsNone(done.button)
        self.assertFalse(done.lines and len(done.lines))
        self.assertEqual(done.data.Text.Text, "Traitors dealt")
        self.assertIn("face down", self.g.find("dz:opening:guide").data.Text.Text)
        self.press("deal", "Red")
        self.assertEqual(len(self.g.calls), 2)

    def test_instructions_match_manual_deals_fate_and_extra_steps(self):
        def guide():
            return self.g.find("dz:opening:guide").data.Text.Text

        self.execute("play.opening.manualTraitors=true; rail()")
        self.assert_missing("deal")
        self.assertIn("by hand", guide())
        self.execute("play.opening.index=2; play.opening.treachery=0; play.opening.fate=true; rail()")
        self.assert_missing("treachery")
        self.assert_tile(self.g.find("dz:opening:fate"))
        self.assertIn("Fate", guide())
        self.execute('play.opening.steps[2]={kind="instruction",text="Choose a leader.",ready=true}; rail()')
        self.assert_missing("fate:label")
        self.assertEqual(guide(), "Choose a leader.")
        self.assertIn("when ready", self.g.find("dz:opening:advance").data.Text.Text)
        self.execute("railModule.show(play, nil)")
        self.assert_missing("advance")
        self.assert_missing("guide")

    def test_guests_can_deal_leader_skills_beside_traitors(self):
        self.execute("""
            play.opening.skillBeside = true
            rail()
            local act = cardModule.act
            cardModule.act = function(game, action, seat, done)
                if action ~= "skills" then return act(game, action, seat, done) end
                assert(seat == nil)
                skillCalls = (skillCalls or 0) + 1
                done()
            end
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
        self.assertIsNone(self.g.skillCalls)
        self.press("skills", "Red")
        self.assertEqual(self.g.skillCalls, 1)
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
        self.reset_traitors()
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
