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
