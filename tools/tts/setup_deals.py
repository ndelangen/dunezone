"""Opening instructions, hand sizes and packing the unclaimed cards."""

import json

from setup_fixtures import SETUP_COIN, SEATS, setup_data
from test import to_python


TRAITOR_DECK = "dz:traitors"
DECK_CASE = "More decks and tokens"
FIRST_BRIEFING = "Briefing b"
ADVANCE = "dz:opening:advance"
GUIDE = "dz:opening:guide"
FATE_DECK = "dz:supply:fate"
FATE_DEAL = "dz:opening:fate"


class OpeningDeals:
    def hand_sizes(self):
        return [len(self.game.hands[color]) for color in SEATS]

    def check_packed(self, remaining, role=TRAITOR_DECK):
        bag = self.game.find(DECK_CASE)
        piles = [data for data in bag.data.ContainedObjects.values()
                 if any(c.GMNotes == role for c in (data.ContainedObjects or {}).values())]
        pile, = piles
        self.assertEqual(pile.Name, "Deck")
        self.assertEqual([c.GMNotes for c in pile.ContainedObjects.values()],
                         [role] * remaining + ["dz:double-back"])
        self.assertEqual(len(pile.DeckIDs), remaining + 1)
        cover = next(iter(pile.ContainedObjects[remaining + 1].CustomDeck.values()))
        last = next(iter(pile.ContainedObjects[remaining].CustomDeck.values()))
        self.assertEqual(cover.FaceURL, cover.BackURL)
        self.assertEqual(cover.BackURL, last.BackURL)
        return pile

    def test_setup_track_orders_faction_instructions_even_without_a_traitor_deck(self):
        g = self.game
        fixtures = setup_data()
        for prefix, priority in (("a", 9), ("b", 1)):
            faction = fixtures["factions/" + prefix * 32]
            faction["data"]["leaders"] = []
            faction["leaders"], faction["traitors"] = [], []
            faction["data"]["extraPhases"] = [
                {"id": "briefing", "before": "traitors", "priority": priority, "label": "Briefing " + prefix,
                     "symbol": "/vector/icon/traitor.svg", "instructions": "Read your briefing."},
                {"id": "scout", "before": "forces", "priority": 0, "label": "Scout " + prefix,
                     "symbol": "/vector/icon/traitor.svg", "instructions": "Check your starting position."}
            ]
        g.fetch = lambda key: json.dumps(fixtures.pop(key))
        g.flush(2000)
        opening = json.loads(g.onSave())["opening"]
        steps = opening["steps"]
        self.assertTrue(opening["ordered"])
        self.assertEqual(opening["traitors"], 0)
        self.assertEqual([step["title"] for step in steps[:2]], [FIRST_BRIEFING, "Briefing a"])
        self.assertEqual(steps[2]["kind"], "treachery")
        self.assertCountEqual([step["title"] for step in steps[3:5]], ["Scout a", "Scout b"])
        self.assertEqual(steps[5]["kind"], "forces")
        self.assertNotIn("emptyTraitors", [step["kind"] for step in steps])
        self.assertIn(FIRST_BRIEFING, g.find(SETUP_COIN).data.Nickname)
        self.assertEqual(g.find("dz:phase:1").data.Nickname, FIRST_BRIEFING)
        self.assertEqual(g.find("dz:phase:2").data.Nickname, "Briefing a")
        self.assertEqual(g.find(f"dz:phase:{len(steps)}").data.Nickname, "Place the storm")
        g.Player.Red.seated = True
        tile = g.find(SETUP_COIN)
        g.turn(tile, 15, "Red")
        g.rotate(tile, 0, True, "Red")
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 3)

    def test_active_medallion_shares_the_track_style_and_keeps_the_deal_controls(self):
        self.check_deal()
        g = self.game
        tile = g.find(SETUP_COIN)
        title = g.find("dz:phase:title").data.Text
        phase = g.find("dz:phase:1")
        self.assertEqual(tile.data.Name, "backgammon_piece_white")
        self.assertEqual(tile.data.Name, phase.data.Name)
        self.assertEqual(to_python(tile.getScale()), to_python(phase.getScale()))
        self.assertEqual(len(tile.getVectorLines()), len(phase.getVectorLines()))
        self.assertEqual(tile.data.ColorDiffuse.r, title.colorstate.r)
        self.assertEqual(tile.data.ColorDiffuse.g, title.colorstate.g)
        self.assertEqual(tile.data.ColorDiffuse.b, title.colorstate.b)
        self.assertEqual(tile.getAttachments()[1].gm_notes, "/obj/icon/traitor.obj")
        self.assertFalse(tile.getLock())
        self.assertIn("Deal 4 traitors", title.Text)
        self.assertIn("Flip (F) or rotate right (E)", tile.data.Description)
        self.assertIn("number", tile.data.Description)
        controls = [o.getGMNotes() for o in g.getObjects().values() if o.getGMNotes().startswith("dz:opening:")]
        self.assertFalse(any(key in tag for key in ("collect", "delete", "proceed") for tag in controls))
        self.assertIn("dz:opening:reset", controls)
        self.assertIsNotNone(tile.menu["Reset traitor deck"])
        self.assertFalse(any(piece.getGMNotes() in ("dz:setup:title", "dz:setup:hint")
                             for piece in g.getObjects().values()))
        g.onObjectNumberTyped(tile, "Red", 1)
        self.assertIn("Deal 4 traitors", title.Text)
        g.Player.Red.seated = True
        g.onObjectNumberTyped(tile, "Red", 1)
        g.flush()
        self.assertIn("Deal 1 traitor", title.Text)
        self.assertIn("Deal 1 traitor", tile.data.Nickname)
        advance = tile.menu["Turn to continue"]
        advance("Green")
        g.flush()
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 1)
        advance("Red")
        g.flush()
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)
        self.assertEqual(tile.getAttachments()[1].gm_notes, "/obj/icon/treachery.obj")
        self.check_packed(6)
        advance("White")
        g.flush()
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)

    def test_deal_button_deals_once_then_flip_packs_returned_and_undealt_traitors(self):
        self.check_deal()
        g = self.game
        tile = g.find(SETUP_COIN)
        original = to_python(g.find(TRAITOR_DECK).data.DeckIDs)
        g.dealHands()
        g.onObjectNumberTyped(tile, "White", 2)
        self.deal("deal", "Red")
        self.assertEqual(g.calls, 2)
        self.assertEqual(self.hand_sizes(), [2, 2])
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 1)
        self.deal("deal")
        self.assertEqual(g.calls, 2)
        self.execute("""
            for _, hand in pairs(hands) do
                local returned = table.remove(hand)
                returned.setPosition({1,1,1})
                returned.setRotation({0,180,180})
            end
        """)
        g.flip(tile)
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)
        self.assertEqual(self.hand_sizes(), [1, 1])
        packed = self.check_packed(4)
        kept = [g.hands[color][1].data.CardID for color in SEATS]
        self.assertCountEqual(to_python(packed.DeckIDs)[:-1] + kept, original)

    def test_one_unclaimed_traitor_loses_only_its_cover_when_drawn_from_the_case(self):
        self.check_deal()
        g = self.game
        g.dealHands()
        g.onObjectNumberTyped(g.find(SETUP_COIN), "White", 2)
        self.deal("deal")
        self.execute("""
            for _, pile in ipairs(getObjects()) do
                if pile.type == "Deck" and pile.getGMNotes() == "dz:traitors" then
                    shielded = pile.takeObject({guid=pile.getObjects()[1].guid})
                    remaining = pile.remainder
                    shielded.zones[1] = find("dz:private")
                    break
                end
            end
        """)
        last_id = g.remaining.data.CardID
        g.turn(g.find(SETUP_COIN), 15)
        self.assertFalse(g.shielded.isDestroyed())
        self.assertEqual(self.check_packed(1).DeckIDs[1], last_id)
        bag = g.find(DECK_CASE)
        retrieved = bag.takeObject()
        g.onObjectLeaveContainer(bag, retrieved)
        g.flush()
        self.assertTrue(retrieved.isDestroyed())
        self.assertEqual(retrieved.remainder.data.CardID, last_id)
        self.assertTrue(retrieved.remainder.is_face_down)
        self.assertFalse(any(o.getGMNotes() == "dz:double-back" for o in g.getObjects().values()))

    def test_a_held_pile_delays_advancement_and_retry_packs_it_once(self):
        self.check_deal()
        g = self.game
        deck = g.find(TRAITOR_DECK)
        deck.held_by_color = "Red"
        g.flip(g.find(SETUP_COIN))
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 1)
        self.assertFalse(deck.isDestroyed())
        self.assertEqual(g.find(DECK_CASE).getQuantity(), 0)
        deck.held_by_color = None
        g.flip(g.find(SETUP_COIN))
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)
        self.check_packed(6)

    def test_skills_beside_traitors_deal_two_per_seat_and_pack_separately(self):
        fixtures = setup_data()
        asset = {"type": "deck", "id": "skills", "name": "Skills", "slug": "skills"}
        fixtures["rulesets/r"]["slots"].append({"slot": "custom", "asset": asset})
        fixtures["assets/deck/skills"] = {
            "asset": asset, "back": "/published/decks/skills/cardback.jpg",
            "members": [{"count": 1, "asset": {"type": "card-leaderability", "id": str(i)},
                          "front": f"/published/leader-skill-cards/{i}/card.jpg"} for i in range(6)],
        }
        self.new_table(fixtures)
        self.check_deal(with_skills=True)
        g = self.game
        skills = g.find("dz:supply:leaderSkills")
        self.assertEqual((skills.getPosition().x, skills.getPosition().z), (1.38, 4))
        g.dealHands()
        self.deal("skills", x=4.55)
        self.assertEqual(self.hand_sizes(), [2, 2])
        g.onObjectNumberTyped(g.find(SETUP_COIN), "White", 1)
        self.deal("deal", x=-4.55)
        self.assertEqual(self.hand_sizes(), [3, 3])
        g.flip(g.find(SETUP_COIN))
        self.assertEqual(g.find(DECK_CASE).getQuantity(), 2)
        self.check_packed(4)
        self.check_packed(2, "dz:supply:leaderSkills")

    def prepare_fate(self):
        fixtures = setup_data()
        asset = {"type": "deck", "id": "fate", "name": "Indicators", "slug": "signs"}
        # A legacy duplicate link must not create another copy.
        for slot in ("fate", "custom"):
            fixtures["rulesets/r"]["slots"].append({"slot": slot, "asset": asset})
        fixtures["assets/deck/signs"] = {
            "asset": asset, "back": "/published/decks/signs/cardback.jpg",
            "members": [{"count": 1, "asset": {"type": "card-custom", "id": str(i)},
                          "front": f"/published/custom-cards/{i}/card.jpg"} for i in range(4)],
        }
        self.new_table(fixtures)

    def test_fate_is_optional_and_independent_of_the_starting_hand(self):
        self.prepare_fate()
        self.check_deal()
        g = self.game
        self.assertEqual(g.find(DECK_CASE).getQuantity(), 1)
        self.assertFalse(any(o.getGMNotes() == FATE_DEAL for o in g.getObjects().values()))
        g.turn(g.find(SETUP_COIN), 15)
        self.assertFalse(any(o.getGMNotes().startswith("dz:bay:") for o in g.getObjects().values()))
        for key, x in (("treachery", -1.38), ("fate", 1.38)):
            deck = g.find("dz:supply:" + key)
            self.assertEqual((deck.getPosition().x, deck.getPosition().z), (x, 4))
            self.assertTrue(deck.is_face_down)
            self.assertFalse(deck.getLock())
        self.assertEqual(g.find(FATE_DEAL).data.Nickname, "Deal 1 Fate each")
        g.dealHands()
        self.deal("fate", "Red", x=4.55)
        self.assertEqual(g.calls, 2)
        self.assertEqual(self.hand_sizes(), [1, 1])
        self.check_fate_pile()

        saved = g.onSave()
        g.interrupt()
        self.load(saved)
        g.flush()
        self.deal("fate", x=4.55)
        self.deal("treachery", x=-4.55)
        self.assertEqual(self.hand_sizes(), [2, 1])
        self.assertEqual(g.calls, 3)
        g.turn(g.find(SETUP_COIN), 15)
        self.assertFalse(any(o.getGMNotes() == FATE_DEAL for o in g.getObjects().values()))
        self.check_packed(2, FATE_DECK)
        for color in SEATS:
            self.assertEqual(g.hands[color][1].getGMNotes(), FATE_DECK)
            self.assertFalse(g.hands[color][1].isDestroyed())

    def check_fate_pile(self):
        g = self.game
        self.assertEqual([o.getQuantity() for o in g.getObjects().values()
                          if o.type == "Deck" and o.getGMNotes() == FATE_DECK], [2])

    def test_dealing_stays_on_treachery_and_readiness_starts_at_forces(self):
        self.check_deal()
        g = self.game
        tile = g.find(SETUP_COIN)
        guide = self.check_traitor_step(tile)
        self.check_treachery_step(tile, guide)
        self.check_forces_step(tile)

    def check_traitor_step(self, tile):
        g = self.game
        start = tile.getPosition()
        steps = json.loads(g.onSave())["opening"]["steps"]
        self.assertEqual([step["kind"] for step in steps], ["traitors", "treachery", "prediction", "forces", "storm"])
        advance = g.find(ADVANCE)
        self.assertIn("flip (F) or rotate right (E)", advance.data.Text.Text)
        guide = g.find(GUIDE)
        self.assertIn("crest", guide.data.Text.Text)
        traitor_piles = [o for o in g.getObjects().values() if o.getGMNotes() == TRAITOR_DECK]
        self.assertTrue(traitor_piles)
        self.assertFalse(any(o.getGMNotes().startswith("dz:alliance:") for o in g.getObjects().values()))
        for key in ("dz:troop:1:1", "dz:terrain:1", "dz:tanks:rim"):
            self.assert_parked(g.find(key))
        g.turn(tile, 15, "Red")
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 1)
        g.Player.Red.seated = True
        g.turn(tile, 15, "Red")
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)
        self.assertNotEqual(tile.getPosition().x, start.x)
        self.assertEqual(tile.getRotation().y, 0)
        self.assertTrue(all(pile.isDestroyed() for pile in traitor_piles))
        self.assertIn("flip (F) or rotate right (E)", advance.data.Text.Text)
        self.check_packed(6)
        self.assertNotIn("turns", json.loads(g.onSave()))
        return guide

    def check_treachery_step(self, tile, guide):
        g = self.game
        g.dealHands()
        self.deal("treachery", "Red")
        self.assertEqual(self.hand_sizes(), [1, 0])
        self.assertIn("secret", guide.data.Text.Text)
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)
        self.deal("treachery")
        self.assertEqual(g.calls, 1)
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)
        g.rotate(tile, 0, True, "Red")
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 3)

    def check_forces_step(self, tile):
        g = self.game
        guide = g.find(GUIDE)
        advance = g.find(ADVANCE)
        self.assertIn("in private", guide.data.Text.Text)
        self.assertIn("prediction", advance.data.Text.Text)
        g.turn(tile, 15, "Red")
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 4)
        self.assertTrue(advance.isDestroyed())
        self.assertTrue(guide.isDestroyed())
        self.assertFalse(any(o.getGMNotes() == GUIDE for o in g.getObjects().values()))
        self.assertIn("0 of 2 ready", g.find("dz:phase:title").data.Text.Text)
        reserve = g.find("dz:troop:1:1")
        self.assertFalse(reserve.getLock())
        self.assertFalse(list(reserve.hidden.values()))
        g.rotate(tile, 0, True, "Red")
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 4)
        g.flip(g.find("dz:order:1"))
        g.rotate(g.find("dz:order:2"), 0, True, "Red")
        self.assertFalse(any(o.getGMNotes() == GUIDE for o in g.getObjects().values()))
        self.assertEqual(len(json.loads(g.onSave())["turns"]["done"]), 2)
        g.rotate(tile, 0, True, "Red")
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 5)
        self.assertIn("moves the storm", g.find(GUIDE).data.Text.Text)

    def test_replacing_the_setup_coin_keeps_the_deal_and_advances_once(self):
        self.check_deal()
        g = self.game
        g.dealHands()
        g.onObjectNumberTyped(g.find(SETUP_COIN), "White", 2)
        self.deal("deal")
        opening = json.loads(g.onSave())["opening"]
        g.find(SETUP_COIN).destruct()
        g.flush()
        coin, = [o for o in g.getObjects().values() if o.getGMNotes() == SETUP_COIN]
        self.assertEqual(json.loads(g.onSave())["opening"], opening)
        self.assertEqual(g.calls, 2)
        self.assertIn("Deal 2 traitors", coin.data.Nickname)
        g.flip(coin)
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)
