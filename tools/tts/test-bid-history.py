"""Read the public bid history back from the compiled table's saved state."""

import json
import unittest
from importlib import import_module
from xml.etree import ElementTree


award = import_module("test-award")


class BidHistoryTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        award.AwardTest.setUpClass()

    def setUp(self):
        self.table = award.AwardTest()
        self.table.new_table()
        self.game = self.table.game

    def history(self):
        return json.loads(self.game.onSave())["auction"].get("history", [])

    def test_only_submissions_survive_edits_reloads_and_repeated_peeks(self):
        self.table.execute("""
            lot.setName("Secret face")
            onObjectPeek(lot, "Red")
            onObjectPeek(lot, "Red")
            assert(setBid("White", 8))
            assert(setBid("White", 2))
            finishBid("Red")
        """)
        self.assertFalse(self.history()[0]["events"])
        self.table.reload()
        self.table.execute("""
            finishBid("White")
            assert(setBid("Red", 4))
            Decks.tick(play, 30)
            onObjectPeek(lot, "White")
            finishBid("White")
        """)
        self.table.reload()
        self.assertEqual(self.history(), [{
            "number": 1, "opener": 1, "peeks": [2, 1], "peekAfter": [0, 2],
            "events": [
                {"seat": 1, "kind": "bid", "amount": 2},
                {"seat": 2, "kind": "bid", "amount": 4, "timeout": True},
                {"seat": 1, "kind": "pass"},
            ],
            "winner": 2, "amount": 4,
        }])

    def test_passes_stay_in_order_after_a_raise_reopens_bidding(self):
        self.table.execute("""
            finishBid("White")
            assert(setBid("Red", 3))
            finishBid("Red")
            Decks.tick(play, 30)
        """)
        self.assertEqual(self.history()[0]["events"], [
            {"seat": 1, "kind": "pass"},
            {"seat": 2, "kind": "bid", "amount": 3},
            {"seat": 1, "kind": "pass", "timeout": True},
        ])

    def test_each_lot_keeps_its_own_peeks_opener_and_result(self):
        self.table.execute("""
            waiting = card(-21.36)
            onObjectPeek(lot, "Red")
            win("White")
            finishBid("White")
            onObjectPeek(waiting, "White")
            finishBid("Red")
            finishBid("White")
        """)
        first, second = self.history()
        self.assertEqual((first["number"], first["opener"], first["peeks"]), (1, 1, [2]))
        self.assertEqual((first["winner"], first["amount"]), (1, 3))
        self.assertEqual((second["number"], second["opener"], second["peeks"]), (2, 2, [1]))
        self.assertTrue(second["unsold"])
        self.assertNotIn("winner", second)
        self.assertEqual(second["events"], [
            {"seat": 2, "kind": "pass"}, {"seat": 1, "kind": "pass"},
        ])

    def test_host_restart_preserves_the_prior_attempt_without_advancing_the_lot(self):
        self.table.execute("""
            spiceCases(9)
            finishBid("White")
            assert(bidOption("Restart this lot"))
        """)
        face = self.game.find("dz:auction:face")
        controls = ElementTree.fromstring(f"<root>{face.xml}</root>")
        button = controls.find('.//*[@tooltip="Start bid at Blue"]')
        self.game.bidChoice(self.game.Player.White, "-1", button.get("id"))
        self.game.flush()
        self.game.win("Red", 5)
        self.table.reload()
        first, second = self.history()
        self.assertEqual((first["number"], first["opener"]), (1, 1))
        self.assertTrue(first["restarted"])
        self.assertEqual(first["events"], [{"seat": 1, "kind": "pass"}])
        self.assertEqual((second["number"], second["opener"], second["winner"]), (1, 2, 2))
        self.assertNotIn("restarted", second)

    def test_a_full_challenger_skips_without_recording_a_pass(self):
        self.table.execute("""
            assert(setBid("White", 3))
            for i = 1, 3 do receive(card(30), "Red") end
            flush()
        """)
        entry, = self.history()
        self.assertEqual(entry["winner"], 1)
        self.assertEqual(entry["events"], [{"seat": 1, "kind": "bid", "amount": 3}])

    def test_switching_to_manual_ends_the_physical_attempt_and_keeps_its_history(self):
        self.table.execute("""
            onObjectPeek(lot, "White")
            finishBid("White")
            assert(bidOption("Manual"))
        """)
        first, = self.history()
        self.assertTrue(first["interrupted"])
        self.assertEqual(first["peeks"], [1])
        self.assertEqual(first["events"], [{"seat": 1, "kind": "pass"}])
        self.table.reload()
        self.assertIsNone(self.game.play.bidder)
        self.assertEqual(self.history(), [first])
        self.table.execute("""
            assert(clickOpener("Blue"))
            assert(setBid("Red", 3))
            finishBid("Red")
            finishBid("White")
        """)
        previous, current = self.history()
        self.assertEqual(previous, first)
        self.assertEqual((current["opener"], current["winner"], current["amount"]), (2, 2, 3))
        self.assertEqual(current["events"], [
            {"seat": 2, "kind": "bid", "amount": 3},
            {"seat": 1, "kind": "pass"},
        ])
        self.table.execute("""
            assert(bidOption("Auto"))
            play.phases[1].id = "revival"
            play.phaseStep = 1
            Decks.phase(play)
        """)
        self.assertFalse(self.history())
        self.table.execute("""
            play.phases[1].id = "bidding"
            play.phaseStep = 2
            Decks.phase(play)
        """)
        entry, = self.history()
        self.assertEqual(entry["number"], 1)
        self.assertFalse(entry["events"])


if __name__ == "__main__":
    unittest.main()
