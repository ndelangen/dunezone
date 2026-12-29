"""Read the public bid history back from the compiled table's saved state."""

import json
import unittest
from importlib import import_module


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
            local coin = find("dz:bidder:coin")
            Decks.number(coin, "White", 8, play)
            Decks.number(coin, "White", 2, play)
            hammer("Red")
        """)
        self.assertFalse(self.history()[0]["events"])
        self.table.reload()
        self.table.execute("""
            hammer("White")
            Decks.number(find("dz:bidder:coin"), "Red", 4, play)
            Decks.tick(play, 30)
            onObjectPeek(lot, "White")
            hammer("White")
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
            hammer("White")
            Decks.number(find("dz:bidder:coin"), "Red", 3, play)
            hammer("Red")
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
            hammer("White")
            onObjectPeek(waiting, "White")
            hammer("Red")
            hammer("White")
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
            hammer("White")
            dropOn(find("dz:bidder:coin"), find("dz:faction:2"), "White")
            win("Red", 5)
        """)
        self.table.reload()
        first, second = self.history()
        self.assertEqual((first["number"], first["opener"]), (1, 1))
        self.assertTrue(first["restarted"])
        self.assertEqual(first["events"], [{"seat": 1, "kind": "pass"}])
        self.assertEqual((second["number"], second["opener"], second["winner"]), (1, 2, 2))
        self.assertNotIn("restarted", second)

    def test_a_full_challenger_skips_without_recording_a_pass(self):
        self.table.execute("""
            Decks.number(find("dz:bidder:coin"), "White", 3, play)
            for i = 1, 3 do receive(card(30), "Red") end
            flush()
        """)
        entry, = self.history()
        self.assertEqual(entry["winner"], 1)
        self.assertEqual(entry["events"], [{"seat": 1, "kind": "bid", "amount": 3}])

    def test_manual_override_interrupts_an_attempt_and_next_phase_starts_clean(self):
        self.table.install_bidding_menu()
        self.table.execute("""
            hammer("White")
            menu["Bid by hand"]("White")
        """)
        self.assertTrue(self.history()[0]["interrupted"])
        self.table.execute("""
            menu["Use Auto bidding"]("White")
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
