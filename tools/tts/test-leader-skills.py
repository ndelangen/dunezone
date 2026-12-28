"""Use the published deck member types to place leader skills during Traitors."""

import json
import math
import unittest
from importlib import import_module
from itertools import combinations

supplies = import_module("test-supplies")
setup = import_module("test-setup")


class LeaderSkillTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        supplies.SuppliesTest.setUpClass()

    def setUp(self):
        self.table = supplies.SuppliesTest()
        self.table.setUp()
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

    def test_shared_case_follows_the_map_and_keeps_its_contents(self):
        self.deck("first")
        self.deck("mixed", mixed=True)
        self.begin()
        case, g = self.case, self.game
        self.assertEqual((case.getPosition().x, case.getPosition().z), (0, 9))
        self.assertEqual(case.getQuantity(), 1)
        tile = g.find("dz:setup:coin")
        g.turn(tile, 15)
        self.assertEqual(case.getPosition().x, 0)
        g.turn(tile, 15)
        g.turn(tile, 15)  # Forecast precedes placement in this ruleset.
        medal = g.find("dz:revival:coin")
        self.assertEqual(case.getGUID(), g.find("More decks and tokens").getGUID())
        self.assertAlmostEqual(case.getPosition().x, -medal.getPosition().x)
        self.assertAlmostEqual(case.getPosition().z, medal.getPosition().z)
        self.assertAlmostEqual(case.getPosition().y, medal.getPosition().y)
        self.assertAlmostEqual(case.getRotation().y, -medal.getRotation().y)
        self.assertTrue(case.getLock() and medal.getLock())
        self.assertTrue(case.interactable)
        self.assertFalse(medal.interactable)
        self.assertEqual(case.takeObject().data.Nickname, "Mixed")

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
        self.assertTrue(all(card.Nickname is None for card in pack.data.ContainedObjects.values()))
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
        self.assertEqual(self.case.takeObject().data.Nickname, "Mentats")

    def test_reentering_setup_never_redeals_a_returned_card(self):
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
        self.assertEqual(self.case.getQuantity(), 1)

    def test_early_manual_draw_stays_where_the_player_put_it(self):
        self.deck()
        self.begin(before=True)
        early = self.case.takeObject()
        early.setPosition({1: -13.1, 2: 0.6, 3: -15.1})
        self.game.turn(self.game.find("dz:setup:coin"), 15)
        pack, = self.skills()
        self.assertEqual(pack.getGUID(), early.getGUID())
        self.assertEqual((pack.getPosition().x, pack.getPosition().z), (-13.1, -15.1))
        self.assertEqual(self.case.getQuantity(), 0)

    def test_legacy_save_uses_every_face_and_skips_an_occupied_spot(self):
        self.deck()
        self.deck("mixed", mixed=True)
        self.begin(before=True)
        for pack in self.case.data.ContainedObjects.values():
            pack.GMNotes = "dz:supply:custom"
        other = self.game.find("dz:troop:1:1")
        other.setPosition({1: -17.32, 2: 0.62, 3: 10})
        self.game.turn(self.game.find("dz:setup:coin"), 15)
        pack = self.game.find("Mentats")
        p = pack.getPosition()
        self.assertGreater(math.hypot(p.x + 17.32, p.z - 10), 3.36)
        self.assertEqual(self.case.getQuantity(), 1)
        self.assertEqual(self.case.takeObject().data.Nickname, "Mixed")

    def test_homebrew_decks_fit_the_outer_arc_and_overflow_stays_in_search(self):
        for i in range(7):
            self.deck("skills" + str(i))
        self.begin()
        shown = self.skills()
        self.assertEqual(len(shown), 5)
        self.assertEqual(self.case.getQuantity(), 2)
        for pack in shown:
            p = pack.getPosition()
            self.assertAlmostEqual(math.hypot(p.x, p.z), 20)
            self.assertLess(p.x, -15)
            self.assertTrue(pack.is_face_down)
        for a, b in combinations(shown, 2):
            p, q = a.getPosition(), b.getPosition()
            self.assertGreater(math.hypot(p.x - q.x, p.z - q.z), 2.4)


if __name__ == "__main__":
    unittest.main()
