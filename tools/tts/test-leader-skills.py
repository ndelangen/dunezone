"""Use the published deck member types to place leader skills during Traitors."""

import json
import math
import unittest
from importlib import import_module

from compiled_table import fixture_script
from test import to_python

supplies = import_module("test-supplies")
setup = import_module("test-setup")

PROBE = """
isSkill, sharedCase, findCase = Extras.isSkill, SharedCase.shared, SharedCase.find
function legacyCase(case)
    case.setPosition({0, 0.516, 9})
    case.setScale({1, 1, 1})
end
function takeAt(case, index) return case.takeObject({index=index}) end
function hideIn(piece, zone)
    piece.zones[1] = spawnObjectData({data={Name=zone, FogColor="White"}})
end
function fireWithdrawalEvents(case)
    local take = case.takeObject
    case.takeObject = function(params)
        local piece = take(params)
        onObjectLeaveContainer(case, piece)
        return piece
    end
end
function revealFor(count)
    local opening = {players={}, steps={{kind="traitors"}}, index=1}
    for seat=1,count do opening.players[seat]={seat=seat} end
    Extras.reveal({opening=opening})
    return opening
end
"""


class LeaderSkillTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        supplies.SuppliesTest.setUpClass()

    def setUp(self):
        self.table = supplies.SuppliesTest()
        self.table.setUp()
        self.table.save = dict(self.table.save)
        self.table.save["LuaScript"] = fixture_script(self.table.save) + PROBE
        self.table.data.update({path: item for path, item in setup.setup_data().items()
                                if path.startswith("factions/")})

    def deck(self, slug="mentats", count=3, *, mixed=False, identity=None):
        asset = dict(type="deck", id=identity or slug, name=slug.title(), slug=slug)
        members = [dict(
            asset=dict(type="card-leaderability", id=slug + str(i), name="A private skill"),
            front=f"/published/leader-skill-cards/{slug}{i}/card.jpg?v=two", count=1,
        ) for i in range(count)]
        if mixed:
            members[-1]["asset"]["type"] = "card-treachery"
            members[-1]["front"] = "/published/custom-cards/special/card.jpg"
        self.table.slots.append(dict(slot="custom", asset=asset))
        self.table.data["assets/deck/" + slug] = dict(
            asset=asset, members=members, membersTruncated=False, backMode="authored-cardback",
            back=f"/published/decks/{slug}/cardback.jpg?v=first",
        )

    def begin(self, before=False):
        if before:
            data = self.table.data["factions/" + "a" * 32]["data"]
            data["extraPhases"] = [dict(id="read", before="traitors", label="Briefing",
                                        symbol="/vector/icon/traitor.svg", instructions="Read your briefing.")]
        self.table.begin()
        self.game = self.table.game
        self.case = self.game.find("More decks and tokens")

    def skills(self):
        return [o for o in self.game.getObjects().values() if o.getGMNotes() == "dz:supply:leaderSkills"]

    def take(self, index=0):
        stored = self.game.takeAt(self.case, index)
        self.game.onObjectLeaveContainer(self.case, stored)
        self.game.flush()
        return stored.remainder or stored

    def test_shared_case_follows_the_map_and_keeps_its_contents(self):
        self.deck("first")
        self.deck("mixed", mixed=True)
        self.begin()
        case, g = self.case, self.game
        self.assertEqual(case.getPosition().x, 0)
        self.assertAlmostEqual(case.getPosition().z, -18.795 * (14.58 / 19.59))
        self.assertAlmostEqual(case.getScale().x * 19.59, 14.58)
        self.assertEqual(case.getScale().z, case.getScale().x)
        self.assertEqual(case.getScale().y, 1)
        g.legacyCase(case)
        g.onLoad(g.onSave())
        g.flush()
        self.assertAlmostEqual(case.getPosition().z, -18.795 * (14.58 / 19.59))
        self.assertAlmostEqual(case.getScale().x * 19.59, 14.58)
        self.assertEqual(case.getQuantity(), 1)
        tile = g.find("dz:setup:coin")
        g.turn(tile, 15)
        self.assertEqual(case.getPosition().x, 0)
        g.turn(tile, 15)
        g.turn(tile, 15)  # Forecast precedes placement in this ruleset.
        medal = g.find("dz:revival:coin")
        self.assertEqual(case.getGUID(), g.find("More decks and tokens").getGUID())
        p, q = case.getPosition(), medal.getPosition()
        self.assertGreater(p.x, -q.x)
        self.assertAlmostEqual(math.hypot(p.x, p.z) - .795, math.hypot(q.x, q.z) - 1.65)
        self.assertAlmostEqual(case.getPosition().y, medal.getPosition().y)
        self.assertAlmostEqual(case.getRotation().y, -math.degrees(math.atan2(p.x, -p.z)))
        self.assertTrue(case.getLock() and medal.getLock())
        self.assertTrue(case.interactable)
        self.assertFalse(medal.interactable)
        self.assertEqual(self.take().data.Nickname, "Mixed")

    def test_reload_before_the_old_deck_case_has_spawned(self):
        self.deck("mixed", mixed=True)
        self.begin(before=True)
        g = self.game
        g.legacyCase(self.case)
        saved = json.loads(g.onSave())
        saved["queue"] = [to_python(self.case.getData())]
        self.case.destruct()
        g.onLoad(json.dumps(saved))
        g.flush()

        case = g.findCase()
        self.assertAlmostEqual(case.getPosition().z, -18.795 * (14.58 / 19.59))
        self.assertAlmostEqual(case.getScale().x * 19.59, 14.58)
        self.assertEqual(case.getQuantity(), 1)

    def test_only_the_complete_skill_deck_leaves_the_case_on_entering_traitors(self):
        self.deck("first", identity="one")
        self.deck("mixed", mixed=True)
        self.deck("alias", identity="one")
        self.begin(before=True)
        self.assertEqual(self.case.getQuantity(), 2)
        self.assertFalse(self.skills())
        self.game.turn(self.game.find("dz:setup:coin"), 15)
        pack, = self.skills()
        self.assertEqual(pack.data.Nickname, "First")
        self.assertTrue(pack.is_face_down)
        self.assertFalse(pack.getLock())
        self.assertEqual(pack.getQuantity(), 3)
        self.assertEqual((pack.getPosition().x, pack.getPosition().z, pack.getRotation().y), (1.38, 4, 180))
        traitors = self.game.find("dz:traitors")
        self.assertEqual((traitors.getPosition().x, traitors.getPosition().z), (-1.38, 4))
        self.assertTrue(json.loads(self.game.onSave())["opening"]["skillBeside"])
        self.assertTrue(all(card.Nickname is None for card in pack.data.ContainedObjects.values()))
        self.assertTrue(all(card.GMNotes == "dz:supply:leaderSkills" for card in pack.data.ContainedObjects.values()))
        self.assertEqual([o.Nickname for o in self.case.data.ContainedObjects.values()], ["Mixed"])
        self.assertEqual(self.table.requests.count("assets/deck/first"), 1)

    def test_no_traitor_step_keeps_the_deck_available_in_search(self):
        for prefix in ("a", "b"):
            faction = self.table.data["factions/" + prefix * 32]
            faction["data"]["leaders"] = []
            faction["leaders"], faction["traitors"] = [], []
        self.deck()
        self.begin()
        self.assertFalse(self.skills())
        self.assertFalse(json.loads(self.game.onSave())["opening"].get("skillBeside"))
        self.assertEqual(self.take().data.Nickname, "Mentats")

    def test_reentering_setup_never_redeals_a_returned_card_from_an_old_save(self):
        self.deck(count=1)
        self.begin()
        card, = self.skills()
        self.assertEqual(card.type, "Card")
        self.assertTrue(card.is_face_down)
        self.case.putObject(card)
        self.game.onObjectNumberTyped(self.game.find("dz:setup:coin"), "White", 2)
        self.game.onLoad(self.game.onSave())
        self.game.flush()
        self.assertFalse(self.skills())
        restored = self.game.findCase()
        self.assertEqual(restored.getQuantity(), 1)
        self.assertEqual(restored.data.ContainedObjects[1].ContainedObjects[2].GMNotes, "dz:double-back")

    def test_early_manual_draw_stays_where_the_player_put_it(self):
        self.deck()
        self.begin(before=True)
        early = self.take()
        early.setPosition({1: -13.1, 2: 0.6, 3: -15.1})
        self.game.turn(self.game.find("dz:setup:coin"), 15)
        pack, = self.skills()
        self.assertEqual(pack.getGUID(), early.getGUID())
        self.assertEqual((pack.getPosition().x, pack.getPosition().z), (-13.1, -15.1))
        self.assertEqual(self.case.getQuantity(), 0)

    def test_setup_leaves_skill_cards_in_hands_and_decks_in_hidden_zones(self):
        self.deck("single", count=1)
        self.deck("private")
        self.deck("shared")
        self.deck("extra", count=2)
        self.begin(before=True)
        game = self.game
        single = self.take()
        deck = self.take()
        self.assertEqual((single.type, deck.type), ("Card", "Deck"))
        for piece, kind in ((single, "HandTrigger"), (deck, "FogOfWarTrigger")):
            game.hideIn(piece, kind)
            self.assertFalse(game.tryObjectEnterContainer(self.case, piece))
            game.flush()
            self.assertFalse(piece.isDestroyed())
        tile = game.find("dz:setup:coin")
        game.turn(tile, 15)
        self.assertEqual(sorted(o.getQuantity() for o in self.skills()), [-1, 3, 5])
        game.turn(tile, 15)
        self.assertFalse(single.isDestroyed() or deck.isDestroyed())
        self.assertEqual(deck.getQuantity(), 3)
        self.assertEqual(len(self.skills()), 2)

    def test_an_untagged_skill_can_use_either_print_format(self):
        self.deck(count=1)
        self.begin()
        card, = self.skills()
        card.data.GMNotes = None
        sheet, = card.data.CustomDeck.values()
        self.assertTrue(sheet.FaceURL.endswith("/mentats0/card.jpg?v=two"))
        self.assertTrue(self.game.isSkill(card.data))
        sheet.FaceURL = sheet.FaceURL.replace("card.jpg", "card.png")
        self.assertTrue(self.game.isSkill(card.data))
        sheet.FaceURL = sheet.FaceURL.replace("card.png", "card.png.old")
        self.assertFalse(self.game.isSkill(card.data))

    def test_legacy_save_recognises_split_cards_and_refuses_mixed_stacks(self):
        self.deck()
        self.deck("mixed", mixed=True)
        self.begin(before=True)
        for pack in self.case.data.ContainedObjects.values():
            pack.GMNotes = "dz:supply:custom"
            n = len(pack.ContainedObjects)
            if pack.ContainedObjects[n].GMNotes == "dz:double-back":
                pack.ContainedObjects[n], pack.DeckIDs[n] = None, None
            for card in pack.ContainedObjects.values():
                card.GMNotes = None
        self.game.turn(self.game.find("dz:setup:coin"), 15)
        pack = self.game.find("Mentats")
        self.assertTrue(self.game.isSkill(pack.data))
        self.assertTrue(self.game.isSkill(pack.takeObject().data))
        self.assertEqual(self.case.getQuantity(), 1)
        mixed = self.take().data
        self.assertEqual(mixed.Nickname, "Mixed")
        mixed.GMNotes = "dz:supply:leaderSkills"
        for card in mixed.ContainedObjects.values():
            card.CustomDeck = None
        self.assertFalse(self.game.isSkill(mixed))

    def test_homebrew_packs_and_singletons_form_one_shuffled_deck(self):
        self.deck("one", count=1)
        self.deck("mixed", mixed=True)
        self.deck("two", count=2)
        self.deck("three", count=3)
        self.begin(before=True)
        contents = list(self.case.data.ContainedObjects.values())
        self.assertEqual(sorted(len(o.ContainedObjects) for o in contents), [2, 3, 4, 4])
        for data in contents:
            guard = data.ContainedObjects[len(data.ContainedObjects)]
            self.assertEqual(guard.GMNotes, "dz:double-back")
            sheet, = guard.CustomDeck.values()
            self.assertEqual(sheet.FaceURL, sheet.BackURL)
            self.assertFalse(self.game.isSkill(data))
        self.game.turn(self.game.find("dz:setup:coin"), 15)
        pack, = self.skills()
        self.assertEqual(pack.getQuantity(), 6)
        self.assertEqual(pack.shuffles, 1)
        self.assertTrue(self.game.isSkill(pack.data))
        self.assertTrue(pack.is_face_down)
        self.assertEqual((pack.getPosition().x, pack.getPosition().z, pack.getRotation().y), (1.38, 4, 180))
        self.assertEqual(self.case.getQuantity(), 1)
        cards = sorted(member.CardID for member in pack.data.ContainedObjects.values())
        self.game.turn(self.game.find("dz:setup:coin"), 15)
        entries = list(self.case.data.ContainedObjects.values())
        self.assertEqual(sorted(o.Nickname for o in entries), ["Leader Skills", "Mixed", "Traitors"])
        index = next(o.index for o in self.case.getObjects().values() if o.gm_notes == "dz:supply:leaderSkills")
        stored = self.take(index)
        self.assertTrue(self.game.isSkill(stored.data))
        self.assertEqual(sorted(member.CardID for member in stored.data.ContainedObjects.values()), cards)

    def test_reload_during_grouping_releases_only_the_pending_packs(self):
        self.deck("first", count=1)
        self.deck("second")
        self.begin(before=True)
        game = self.game
        game.fireWithdrawalEvents(self.case)
        condition = game.Wait.condition

        def delay(callback, ready, *args):
            if not any(o.memo == "dz:joining-skills" for o in self.skills()):
                return condition(callback, ready, *args)

        game.Wait.condition = delay
        game.turn(game.find("dz:setup:coin"), 15)
        self.assertEqual(len(self.skills()), 2)
        self.assertTrue(all(o.getLock() and not o.interactable for o in self.skills()))
        self.assertEqual(sorted(o.getQuantity() for o in self.skills()), [2, 4])
        snapshot = game.onSave()
        self.assertTrue(json.loads(snapshot)["opening"]["skillsJoining"])
        game.Wait.condition = condition
        game.onLoad(snapshot)
        game.flush()
        deck, = self.skills()
        self.assertEqual(deck.getQuantity(), 4)
        self.assertFalse(deck.getLock())
        self.assertFalse(json.loads(game.onSave())["opening"].get("skillsJoining"))

    def test_shared_case_excludes_faction_extras_and_tall_layout_clears_two_rows(self):
        self.deck()
        self.begin(before=True)
        personal = self.game.find("dz:items:1")
        self.assertIsNotNone(personal)
        self.assertFalse(self.game.sharedCase(personal))
        self.assertTrue(self.game.sharedCase(self.case))
        self.assertEqual(self.game.findCase().getGUID(), self.case.getGUID())
        self.assertTrue(self.game.revealFor(9).skillBeside)
        self.game.flush()
        pack, = self.skills()
        self.assertEqual((pack.getPosition().x, pack.getPosition().z, pack.getRotation().y), (1.38, 5.25, 180))


if __name__ == "__main__":
    unittest.main()
