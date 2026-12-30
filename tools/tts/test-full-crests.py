"""Full hands turn over their physical crest without losing manual opt-outs."""

from importlib import import_module
import unittest

award = import_module("test-award")


class FullCrestsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        award.AwardTest.setUpClass()

    def setUp(self):
        self.table = award.AwardTest()
        self.table.new_table()
        self.game = self.table.game
        self.execute = self.table.execute
        self.game.spiceCases(9)
        self.table.reload()
        self.white = self.game.find("dz:faction:1")
        self.execute("""
            play.ring = {1, 10}
            function fill()
                receive(card(30), "White")
                receive(card(30), "White")
                flush()
            end
            function remove()
                Decks.handChange({type="Hand"}, table.remove(hands.White), play, true)
                flush()
            end
            function leave()
                play.phases[1].id = "revival"
                Decks.phase(play)
                flush()
            end
        """)

    def test_fill_rejoin_after_reload(self):
        spot, yaw = self.game.Ring.snap(1)
        self.game.fill()
        self.assertTrue(self.white.is_face_down)
        self.assertAlmostEqual(self.white.getPosition().y, spot[2] + self.game.Ring.depth)
        self.assertEqual(self.white.getRotation().y, yaw)
        self.assertEqual(self.game.play.bidder.turn, 2)
        self.table.reload()
        self.game.remove()
        self.assertFalse(self.white.is_face_down)
        self.assertAlmostEqual(self.white.getPosition().y, spot[2])

    def test_leave_while_full(self):
        self.game.fill()
        self.game.flip(self.white)
        self.assertTrue(self.white.is_face_down)
        self.game.leave()
        self.assertFalse(self.white.is_face_down)

    def test_preserve_manual_flip(self):
        self.game.flip(self.white)
        self.game.fill()
        self.table.reload()
        self.game.remove()
        self.game.leave()
        self.assertTrue(self.white.is_face_down)

    def test_held_crest_waits_for_drop(self):
        self.white.held_by_color = "White"
        self.game.fill()
        self.assertFalse(self.white.is_face_down)
        self.assertEqual(self.game.play.bidder.turn, 2)
        self.white.held_by_color = None
        self.game.Decks.drop(self.white, self.game.play, "White")
        self.game.flush()
        self.assertTrue(self.white.is_face_down)

    def test_room_opens_during_flip(self):
        self.execute("""
            enableClock()
            local moving = true
            find("dz:faction:1").isSmoothMoving = function() return moving end
            receive(card(30), "White")
            receive(card(30), "White")
            flush(5)
            Decks.handChange({type="Hand"}, table.remove(hands.White), play, true)
            flush(5)
            moving = false
            flush()
        """)
        self.assertFalse(self.white.is_face_down)
        self.assertIsNone(self.game.play.auction.fullCrests)


if __name__ == "__main__":
    unittest.main()
