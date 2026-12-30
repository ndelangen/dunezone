"""Audit native bidding peeks without exposing a card face or guessing a deck member."""

import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime


class BidPeekTest(unittest.TestCase):
    def setUp(self):
        self.lua = LuaRuntime()
        self.module = self.lua.execute(Path(__file__).with_name("bidpeeks.lua").read_text())
        self.chat = []
        self.lua.globals().printToAll = self.chat.append
        self.lua.globals().seats = self.lua.table("White", "Red")
        self.play = self.lua.table(phaseStep=3, auction=self.lua.table())
        self.slots = self.lua.table(conflicts=self.lua.table())
        self.card = self.lua.table(type="Card", is_face_down=True, getGUID=lambda: "abc123")
        self.deck = self.lua.table(type="Deck", is_face_down=True)

    def visit(self, obj, action="peek", color="White"):
        return self.module.observe(self.play, color, action, self.lua.table(obj), self.slots)

    def names(self):
        return list(self.module.names(self.play, "abc123").values())

    def test_loose_card_keeps_readers_when_offered_and_held(self):
        self.slots.treachery = self.card
        self.assertTrue(self.visit(self.card))
        self.slots.treachery = None
        self.play.auction.current = "abc123"
        self.card.held_by_color = "Red"
        self.assertTrue(self.visit(self.card, color="Red"))
        self.assertTrue(self.visit(self.card, color="White"))
        self.assertEqual(self.names(), [1, 2])
        self.assertNotIn("abc123", " ".join(self.chat))
        self.assertIn("current lot", self.chat[-1])
        self.play.phaseStep += 1
        self.assertEqual(self.names(), [])

    def test_deck_search_and_underside_are_pile_events(self):
        self.slots.waiting = self.deck
        self.assertTrue(self.visit(self.deck, "search"))
        self.assertTrue(self.visit(self.deck))
        self.assertEqual(self.chat, ["White searched the waiting pile.", "White peeked under the waiting pile."])
        self.assertIsNone(self.play.auction.peeks.events[1].card)
        self.assertEqual(self.names(), [])

    def test_held_piles_keep_their_roles_away_from_their_wells(self):
        order = self.lua.table(step=3, waiting=self.lua.table(guid="df101a"), treachery=self.lua.table(guid="df101b"))
        self.play.auction.order = order
        self.deck.held_by_color = "White"
        self.deck.getGUID = lambda: "df101a"
        self.assertTrue(self.visit(self.deck))
        self.deck.getGUID = lambda: "df101b"
        self.assertTrue(self.visit(self.deck))
        self.assertTrue(self.visit(self.deck, "search"))
        self.assertEqual(self.chat, [
            "White peeked under the waiting pile.",
            "White peeked under the treachery draw pile.",
            "White searched the treachery draw pile.",
        ])
        self.deck.held_by_color = ""
        self.assertFalse(self.visit(self.deck))
        self.deck.held_by_color = "White"
        self.play.phaseStep += 1
        self.assertFalse(self.visit(self.deck))

    def test_only_the_number_assigned_to_this_lot_in_this_phase_is_announced(self):
        self.slots.current = self.card
        auction = self.play.auction
        auction.lotStep, auction.lotGuid, auction.number = 3, "abc123", 4
        self.assertTrue(self.visit(self.card))
        self.assertEqual(self.chat[-1], "White peeked at lot 4.")
        self.assertEqual(auction.peeks.events[1].number, 4)
        auction.lotGuid, auction.number = "other", 5
        self.assertTrue(self.visit(self.card))
        self.assertEqual(self.chat[-1], "White peeked at the current lot.")
        auction.lotGuid = "abc123"
        self.play.phaseStep += 1
        self.assertTrue(self.visit(self.card))
        self.assertIsNone(auction.peeks.events[1].number)

    def test_ignore_unrelated_ambiguous_and_face_up_targets(self):
        self.assertFalse(self.visit(self.card))
        self.slots.current = self.card
        self.slots.conflicts.current = True
        self.assertFalse(self.visit(self.card))
        self.slots.conflicts.current = None
        self.card.is_face_down = False
        self.assertFalse(self.visit(self.card))
        self.assertFalse(self.chat)


if __name__ == "__main__":
    unittest.main()
