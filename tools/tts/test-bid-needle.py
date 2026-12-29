"""Exercise the moving bidder and its live click targets on the compiled table."""

import math
import unittest
from importlib import import_module
from xml.etree import ElementTree


award = import_module("test-award")


def degrees(point):
    return math.degrees(math.atan2(point[1], point[3])) % 360


class BidNeedleTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        award.AwardTest.setUpClass()

    def setUp(self):
        self.table = award.AwardTest()
        self.table.new_table()
        self.game = self.table.game
        self.table.execute("""
            Time = {delta_time = 1/32}
            Player.White.showInputDialog = function(_, _, callback) respond = callback end
        """)

    def layer(self, key):
        return self.game.find("dz:auction:" + key)

    def button(self, text):
        root = ElementTree.fromstring(f"<root>{self.layer('face').xml}</root>")
        button = next(node for node in root.findall(".//Text") if node.text == text)
        self.assertEqual(button.get("onClick"), "Global/bidChoice")
        return button.get("id")

    def click(self, text, color="White"):
        self.game.bidChoice(self.game.Player[color], "-1", self.button(text))
        self.game.flush()

    def test_sweep_moves_every_frame_and_flashes_five_times_without_clock_digits(self):
        face, clock, tip = self.layer("face"), self.layer("clock"), self.layer("tip")
        original = face.xml
        self.assertNotIn("bidClock", original)
        self.assertNotRegex(original, r">(?:\d+:)?\d+s?<")
        flashes = []
        flashing = False
        # A binary fraction lands exactly on each half-second boundary.
        for frame in range(30 * 32):
            left = 30 - frame / 32
            with self.subTest(left=left):
                self.assertEqual(face.xml, original)
                self.assertAlmostEqual(tip.getRotation().y, 360 - left * 12)
                points = tip.lines[1].points
                span = degrees(points[len(points)])
                self.assertAlmostEqual(span, min(6, left * 12))
                if left > 0.5:
                    stationary = clock.lines[1].points
                    start = 360 - (math.ceil(left * 2) - 1) * 6
                    self.assertAlmostEqual(degrees(stationary[1]), start)
                    self.assertGreaterEqual(tip.getRotation().y + span + 1e-8, start)
                else:
                    self.assertFalse(len(clock.lines))
                    self.assertAlmostEqual(tip.getRotation().y + span, 360)
                if len(clock.lines) == 2:
                    if not flashing:
                        flashes.append(left)
                    self.assertLess(clock.lines[2].color.g, 0.5)
                flashing = len(clock.lines) == 2
                self.assertEqual(flashing, left <= 5 and math.ceil(left * 2) % 2 == 0)
            self.game.onUpdate()
        self.assertEqual(flashes, [5, 4, 3, 2, 1])
        self.assertEqual(self.game.play.bidder.turn, 2)
        self.assertEqual(tip.getRotation().y, 0)
        self.assertEqual(len(clock.lines), 1)

    def test_disabling_mid_warning_clears_both_clock_layers_until_reenabled(self):
        self.table.install_bidding_menu()
        self.game.Decks.tick(self.game.play, 25)
        self.assertEqual(len(self.layer("clock").lines), 2)
        self.game.menu["Turn off bid timer"]("White")
        self.game.Decks.tick(self.game.play, 90)
        self.assertEqual(self.game.play.bidder.turn, 1)
        self.assertIn("No timer", self.layer("face").xml)
        for key in ("clock", "tip"):
            self.assertEqual(len(self.layer(key).lines), 0)
        self.game.menu["Use 30s bid timer"]("White")
        self.assertNotIn("No timer", self.layer("face").xml)
        self.assertEqual(self.game.play.bidder.seconds, 30)
        self.assertEqual(self.layer("tip").getRotation().y, 0)
        self.assertEqual(len(self.layer("clock").lines), 1)

    def test_long_hand_tracks_the_turn_and_short_hand_keeps_the_leading_crest(self):
        self.table.execute("play.ring = {17, 8} Ring.start(play) flush()")
        self.click("+1")
        hand, high = self.layer("hand"), self.layer("high")

        def tip(pointer):
            points = (p for line in pointer.lines.values() for p in line.points.values())
            return pointer.positionToWorld(max(points, key=lambda p: p[3]))

        # The two crests have moved to opposite sectors across the zero boundary.
        self.assertAlmostEqual(degrees(tip(hand)), 80)
        self.assertAlmostEqual(degrees(tip(high)), 80)
        self.assertGreater(tip(hand)[1], tip(high)[1])
        self.click("Confirm")
        self.assertAlmostEqual(degrees(tip(hand)), 260)
        self.assertAlmostEqual(degrees(tip(high)), 80)
        self.click("Pass", "Red")
        self.assertFalse(len(hand.lines))
        self.assertAlmostEqual(degrees(tip(high)), 80)
        self.assertIn("Take", self.layer("face").xml)

    def test_queued_clicks_and_old_dialog_cannot_edit_the_next_turn(self):
        self.click("Bid", "Red")
        self.assertIsNone(self.game.respond)
        self.click("Bid")
        self.game.respond("8", "Red")
        self.assertEqual(self.game.play.bidder.amount, 0)
        white, red = self.game.Player.White, self.game.Player.Red
        self.game.bidChoice(white, "-1", self.button("Pass"))
        self.game.bidChoice(red, "-1", self.button("+1"))
        self.game.bidChoice(white, "-1", self.button("Pass"))
        self.game.flush()
        self.game.respond("8", "White")
        bid = self.game.play.bidder
        self.assertEqual((bid.turn, bid.amount), (2, 0))
        self.assertEqual(len(self.game.play.auction.history[1].events), 1)
        self.click("+1", "Red")
        self.assertEqual(bid.amount, 1)

    def test_highest_bid_is_999_from_the_dialog_hammer_or_increment(self):
        bid = self.game.play.bidder
        hammer = self.game.find("dz:bidder:coin")
        self.game.Decks.number(hammer, "White", 1000, self.game.play)
        self.assertEqual(bid.amount, 0)
        self.click("Bid")
        self.game.respond("1000", "White")
        self.assertEqual(bid.amount, 0)
        self.click("Bid")
        self.game.respond("999", "White")
        self.assertEqual(bid.amount, 999)
        self.click("+1")
        self.assertEqual(bid.amount, 999)
        self.click("Confirm")
        self.game.Decks.number(hammer, "Red", 1000, self.game.play)
        self.assertEqual((bid.turn, bid.high, bid.amount), (2, 1, 999))

    def test_take_preserves_the_face_and_invalidates_clicks_across_the_transfer(self):
        self.table.execute("waiting = pair() win('White')")
        face = self.layer("face")
        old_take = self.button("Take")
        for _ in range(2):
            self.game.bidChoice(self.game.Player.White, "-1", old_take)
        self.game.flush(1)
        self.assertEqual(len(self.game.calls), 1)
        self.assertFalse(face.isDestroyed())
        self.game.flush()
        self.assertEqual(self.game.play.bidder.lot, self.game.second.getGUID())
        self.assertEqual(self.layer("face").getGUID(), face.getGUID())
        self.assertFalse(face.isDestroyed())
        self.assertIn("Blue to bid", face.xml)
        self.game.bidChoice(self.game.Player.White, "-1", old_take)
        self.game.flush()
        self.assertEqual(len(self.game.calls), 1)
        self.assertEqual(self.game.play.bidder.turn, 2)


if __name__ == "__main__":
    unittest.main()
