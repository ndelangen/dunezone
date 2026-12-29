"""Use the compiled history controls with independent TTS seats."""

import unittest
from importlib import import_module
from xml.etree import ElementTree


award = import_module("test-award")


class BidJournalTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        award.AwardTest.setUpClass()

    def setUp(self):
        self.table = award.AwardTest()
        self.table.new_table()
        self.game = self.table.game

    def click(self, color, action="bidHistoryOpen"):
        self.game.bidHistory(self.game.Player[color], "-1", action)
        self.game.flush()

    def panels(self):
        root = ElementTree.fromstring(f"<root>{self.game.stormXml or ''}</root>")
        return {panel.get("visibility"): panel for panel in root.findall("Panel")}

    def words(self, color):
        return [label.text for label in self.panels()[color].iter("Text")]

    def test_log_tracks_live_bids_and_peeks_without_card_data(self):
        self.table.execute('play.tanks[1].name = "A&B<[]>" lot.setName("Unseen card")')
        self.click("White")
        self.assertIn("A&B", self.words("White"))
        self.table.execute("""
            onObjectPeek(lot, "Red")
            Decks.number(find("dz:bidder:coin"), "White", 3, play)
            Decks.tick(play, 30)
        """)
        words = self.words("White")
        self.assertIn("A&B leads with 3 spice    /    Blue to bid", words)
        self.assertIn("Opened", words)
        self.assertIn("Peeked", words)
        self.assertIn("Bid 3 at timeout", words)
        self.assertNotIn("Unseen card", self.game.stormXml)
        self.table.execute("Decks.tick(play, 30)")
        words = self.words("White")
        self.assertIn("Timed out", words)
        self.assertIn("Won for 3", words)

    def test_each_viewer_browses_and_closes_their_own_history(self):
        self.table.execute("""
            for i = 1, 12 do
                local color = i % 2 == 1 and "White" or "Red"
                Decks.number(find("dz:bidder:coin"), color, i, play)
                hammer(color)
            end
        """)
        self.click("White")
        self.click("Red")
        self.assertEqual(set(self.panels()), {"White", "Red"})
        self.assertNotIn("Opened", self.words("White"))
        self.click("Red", "journal_White_older")
        self.assertNotIn("Opened", self.words("White"))
        self.click("White", "journal_White_older")
        self.assertIn("Opened", self.words("White"))
        self.assertNotIn("Bid 12", self.words("White"))
        self.assertIn("Bid 12", self.words("Red"))
        self.game.hammer("White")
        self.assertIn("Opened", self.words("White"))
        self.assertIn("Passed", self.words("Red"))
        self.click("Red", "journal_White_close")
        self.assertIn("White", self.panels())
        self.click("Red", "journal_Red_close")
        self.assertEqual(set(self.panels()), {"White"})
        self.click("White", "journal_White_newer")
        self.assertIn("Bid 12", self.words("White"))
        self.click("White", "journal_White_close")
        self.assertFalse(self.panels())

    def test_color_changes_and_phase_exit_clear_windows_and_stale_controls(self):
        self.click("White")
        self.click("Red")
        self.table.execute('onPlayerDisconnect(Player.Red) flush()')
        self.assertEqual(set(self.panels()), {"White"})
        self.table.execute('play.phases[1].id = "battle" Decks.phase(play)')
        self.assertFalse(self.panels())
        self.click("White")
        self.assertFalse(self.panels())

    def test_other_prompts_survive_late_history_events(self):
        self.click("White")
        self.table.execute("""
            UI.getXml = function() return stormXml end
            play.phases[1].id = "prediction"
            UI.setXml('<Panel id="other"/>')
            Decks.phase(play)
            onPlayerTurn()
        """)
        self.click("White")
        self.assertEqual(self.game.stormXml, '<Panel id="other"/>')

    def test_late_peeks_and_host_adjustments_stay_in_order(self):
        self.table.execute("""
            hammer("White")
            onObjectPeek(lot, "Red")
            local log = play.auction.history[1].events
            table.insert(log, {kind="skip",seat=2})
            table.insert(log, {kind="back",seat=2})
        """)
        self.click("White")
        words = self.words("White")
        self.assertLess(words.index("Passed"), words.index("Peeked"))
        self.assertLess(words.index("Peeked"), words.index("Host skipped"))
        self.assertLess(words.index("Host skipped"), words.index("Turn restored"))

    def test_restart_after_a_win_keeps_the_earlier_result(self):
        self.table.execute("""
            spiceCases(9)
            win("White")
            dropOn(find("dz:bidder:coin"), find("dz:faction:2"), "White")
        """)
        self.click("White")
        words = self.words("White")
        self.assertLess(words.index("Won for 3"), words.index("Restarted"))
        self.assertEqual(words.count("Opened"), 2)


if __name__ == "__main__":
    unittest.main()
