"""Exercise the moving bidder and its live click targets on the compiled table."""

import math
import unittest
from importlib import import_module
from xml.etree import ElementTree

from compiled_table import static_url


award = import_module("test-award")


timer_layers = [f"timer{i}" for i in range(1, 9)] + ["tip"]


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
            Player.Red.showInputDialog = function(_, _, callback) redRespond = callback end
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

    def assert_clock(self, left, bearing=None, hidden=None):
        # Reconstruct the visible union, including the sliding overlap.
        if bearing is None:
            bearing = self.layer("hand").getRotation().y
        pivot = self.layer("clock").getPosition().y
        covered = 0
        previous_height = math.inf
        for key in reversed(timer_layers):
            if key == hidden:
                continue
            part = self.layer(key)
            if part.getPosition().y != pivot:
                self.assertLess(part.getPosition().y + 10, 0)
                continue
            child = part.getData().ChildObjects[1]
            self.assertLess(child.Transform.posY, previous_height)
            previous_height = child.Transform.posY
            mesh = child.CustomMesh
            self.assertTrue(mesh.CastShadows)
            self.assertEqual(len(part.lines), 0)
            model = key if key != "tip" else "timer8"
            self.assertEqual(mesh.MeshURL, static_url(f"/obj/bidder/{model}.obj"))
            half = math.radians(180 / (2 ** int(model[-1])))
            scale = part.getScale()
            x, z = scale.x * math.sin(half), scale.z * math.cos(half)
            self.assertAlmostEqual(math.hypot(x, z), 1)
            width = 2 * math.degrees(math.atan2(x, z))
            start = (bearing - part.getRotation().y - width/2) % 360
            if math.isclose(start, 360):
                start = 0
            self.assertLessEqual(start, covered + 1e-7)
            covered = max(covered, start + width)
        self.assertAlmostEqual(covered, left * 12)

    def test_sweep_moves_every_frame_and_flashes_the_bezel_five_times(self):
        face, clock, warning = self.layer("face"), self.layer("clock"), self.layer("warning")
        original = face.xml
        self.assertNotIn("bidClock", original)
        self.assertNotRegex(original, r">(?:\d+:)?\d+s?<")
        self.assertEqual(warning.getData().ChildObjects[1].CustomMesh.MeshURL, static_url("/obj/bidder/warning.obj"))
        self.assertEqual(len(clock.lines), 0)
        flashes = []
        flashing = False
        # A binary fraction lands exactly on each half-second boundary.
        for frame in range(30 * 32):
            left = 30 - frame / 32
            with self.subTest(left=left):
                self.assertEqual(face.xml, original)
                self.assert_clock(left)
                lit = warning.getPosition().y == clock.getPosition().y
                if lit and not flashing:
                    flashes.append(left)
                flashing = lit
                self.assertEqual(flashing, left <= 5 and math.ceil(left * 2) % 2 == 0)
            self.game.onUpdate()
        self.assertEqual(flashes, [5, 4, 3, 2, 1])
        self.assertEqual(self.game.play.bidder.turn, 2)
        reset = self.layer("reset")
        self.assertEqual(reset.getPosition().y, clock.getPosition().y)
        self.game.flush()
        # A long host frame must not uncover the ring in the same frame
        # as the first repaint for the next bidder.
        self.game.Decks.tick(self.game.play, .30)
        self.assertEqual(reset.getPosition().y, clock.getPosition().y)
        self.game.Decks.tick(self.game.play, .13)
        self.assertLess(reset.getPosition().y + 10, 0)
        self.assert_clock(29.57)

    def test_guest_receiving_each_hide_100ms_before_smaller_arcs_sees_no_hole(self):
        for i, key in enumerate(timer_layers[:-1]):
            cutoff = 30 / 2**(i+1)
            # Freeze the smaller pieces 50 ms before the join, then apply
            # just the hide from 50 ms after it. They must already cover it.
            self.game.Decks.tick(self.game.play, self.game.play.bidder.seconds - (cutoff + .05))
            self.assert_clock(cutoff + .05)
            self.assert_clock(cutoff, hidden=key)
            self.game.Decks.tick(self.game.play, .10)
            self.assertLess(self.layer(key).getPosition().y + 10, 0)
            self.assert_clock(cutoff - .05)

    def test_only_one_arc_moves_and_each_retires_once_without_reappearing(self):
        def poses():
            return {key: (part.getRotation().y, part.getScale().x, part.getScale().z)
                    for key in timer_layers if (part := self.layer(key)).getPosition().y > -10}

        before = poses()
        self.assertEqual(len(before), len(timer_layers))
        for frame in range(1, 1800):
            self.game.Decks.tick(self.game.play, 1/60)
            after = poses()
            self.assertLessEqual(after.keys(), before.keys())
            self.assertLessEqual(sum(before[k] != after[k] for k in after), 1)
            if self.game.play.bidder.seconds * 12 >= 360/256:
                self.assertTrue(all(pose[1:] == (1, 1) for pose in after.values()))
            before = after
        self.assertEqual(list(before), ["tip"])

    def test_reset_covers_both_sides_of_the_handoff_and_cancels_with_the_clock(self):
        reset, clock = self.layer("reset"), self.layer("clock")
        halves = reset.getData().ChildObjects
        self.assertEqual([half.Transform.rotY for half in halves.values()], [0, 180])
        for half in halves.values():
            self.assertEqual(half.CustomMesh.MeshURL, static_url("/obj/bidder/timer1.obj"))
            self.assertTrue(half.CustomMesh.CastShadows)
        self.game.Decks.tick(self.game.play, 3)
        self.assert_clock(27)
        self.click("Pass")
        self.game.Decks.tick(self.game.play, .10)
        self.assertEqual(reset.getPosition().y, clock.getPosition().y)
        self.assertAlmostEqual(self.game.play.bidder.seconds, 29.90)
        self.game.Decks.tick(self.game.play, .05)
        self.assertEqual(reset.getPosition().y, clock.getPosition().y)
        self.assert_clock(29.85)
        self.assertTrue(self.game.bidOption("Unlimited", "Red"))
        self.assertLess(reset.getPosition().y + 10, 0)
        self.assert_clock(0)

    def test_quick_counterbid_extends_the_cover_but_a_win_clears_it_immediately(self):
        reset, clock = self.layer("reset"), self.layer("clock")
        self.click("+")
        self.click("Confirm")
        self.game.Decks.tick(self.game.play, .20)
        self.assertEqual(reset.getPosition().y, clock.getPosition().y)
        self.click("+", "Red")
        self.click("Confirm", "Red")
        self.game.Decks.tick(self.game.play, .15)
        self.assertEqual(reset.getPosition().y, clock.getPosition().y)
        self.assert_clock(29.85)
        self.click("Pass")
        self.assertIn("Take", self.layer("face").xml)
        self.assertLess(reset.getPosition().y + 10, 0)
        self.assert_clock(0)

    def test_ring_stays_at_the_next_crest_while_the_hand_travels(self):
        self.table.execute("play.ring = {17, 8} Ring.start(play) flush() enableClock()")
        self.click("+")
        self.game.bidChoice(self.game.Player.White, "-1", self.button("Confirm"))
        self.game.flush(1)
        self.game.Decks.tick(self.game.play, 3.25)
        angles = []
        for _ in range(60):
            self.game.flush(1)
            angles.append(self.layer("hand").getRotation().y)
            self.assert_clock(26.75, 260)
            self.assertAlmostEqual(self.layer("clock").getRotation().y, 0)
            self.assertAlmostEqual(self.layer("high").getRotation().y, 80)
        # A guest sampling a half turn at 100 ms intervals used to
        # see more than 60 degrees of travel in one update.
        self.assertGreater(len(set(angles)), 10)
        steps = [abs(math.remainder(b-a, 360)) for a, b in zip(angles, angles[6:])]
        self.assertLess(max(steps), 30)
        self.assertAlmostEqual(self.layer("hand").getRotation().y, 260)
        self.table.reload()
        self.table.execute("Ring.start(play) Decks.phase(play) flush()")
        self.assert_clock(26.75)
        self.assertAlmostEqual(self.layer("hand").getRotation().y, 260)

    def test_disabling_mid_warning_clears_the_arc_and_bezel_until_reenabled(self):
        self.game.Decks.tick(self.game.play, 25)
        warning, clock = self.layer("warning"), self.layer("clock")
        self.assertEqual(warning.getPosition().y, clock.getPosition().y)
        self.assertTrue(self.game.bidOption("Unlimited", "White"))
        self.game.Decks.tick(self.game.play, 90)
        self.assertEqual(self.game.play.bidder.turn, 1)
        self.assertNotIn("No timer", self.layer("face").xml)
        self.assertLess(warning.getPosition().y, clock.getPosition().y)
        self.assert_clock(0)
        self.assertTrue(self.game.bidOption("30 seconds", "White"))
        self.assertNotIn("No timer", self.layer("face").xml)
        self.assertEqual(self.game.play.bidder.seconds, 30)
        self.assert_clock(30)

    def test_face_follows_the_bidder_and_then_the_winner_even_after_crests_move(self):
        self.table.execute("play.ring = {17, 8} Ring.start(play) flush()")
        face = self.layer("face")
        self.click("+")
        self.assertAlmostEqual(face.getRotation().y % 360, 0)
        self.click("Confirm")
        self.assertAlmostEqual(face.getRotation().y % 360, 180)
        self.click("Pass", "Red")
        self.assertIn("Take", face.xml)
        self.assertAlmostEqual(face.getRotation().y % 360, 0)

    def test_face_eases_across_zero_and_turns_back_from_its_current_angle(self):
        # Two adjacent bidders on an eight-seat table are 45 degrees apart.
        self.table.execute("play.count = 8 enableClock()")
        face = self.layer("face")

        def distance():
            return (180 - face.getRotation().y) % 360 - 180

        self.click("+")
        self.game.bidChoice(self.game.Player.White, "-1", self.button("Confirm"))
        self.game.flush(1)
        self.assertAlmostEqual(distance(), 0)
        self.game.flush(5)
        first = distance()
        self.game.flush(5)
        second = distance()
        self.assertGreater(first, 0)
        self.assertGreater(second - first, first)
        self.assertLess(second, 45)

        # Red passes before the dial finishes. The earlier turn must stop.
        self.game.bidChoice(self.game.Player.Red, "-1", self.button("Pass"))
        self.game.flush(1)
        previous = distance()
        self.assertGreaterEqual(previous, second)
        self.assertLess(previous, 45)
        for _ in range(60):
            self.game.flush(1)
            current = distance()
            self.assertLessEqual(current, previous + 1e-6)
            self.assertGreaterEqual(current, -1e-6)
            previous = current
        self.assertAlmostEqual(previous, 0)
        self.assertIn("Take", face.xml)

    def test_tts_turns_follow_the_opening_bidder_challenger_and_winner(self):
        self.table.execute("""
            Turns.enable, Turns.turn_color = true, "Red"
            play.auction.prepared = play.phaseStep
            Decks.phase(play)
            assert(Turns.turn_color == "Red")
            assert(bidClick("Start bidding", "White"))
            assert(Turns.turn_color == "White")
        """)
        self.click("+")
        self.click("Confirm")
        self.assertEqual(self.game.Turns.turn_color, "Red")
        self.click("Pass", "Red")
        self.assertEqual(self.game.Turns.turn_color, "White")

    def test_disabled_turns_and_empty_seats_do_not_force_a_handoff(self):
        self.table.execute('Turns.turn_color = "White"')
        self.click("Pass")
        self.assertEqual(self.game.Turns.turn_color, "White")
        self.table.execute("""
            Player.White.seated = false
            Turns.enable, Turns.turn_color = true, "Red"
            assert(bidClick("+", "Red"))
            assert(bidClick("Confirm", "Red"))
            assert(play.bidder.turn == 1 and Turns.turn_color == "Red")
        """)

    def test_hotseat_players_can_flip_any_crest_and_the_next_bidder_inherits_control(self):
        self.table.execute("""
            spiceCases(9)
            Turns.enable, Turns.turn_color = true, "Red"
            Decks.phase(play)
            local white, red = find("dz:faction:1"), find("dz:faction:2")
            assert(Turns.turn_color == "White" and play.bidder.turn == 1)
            rotate(red, 0, true, Turns.turn_color)
            assert(red.is_face_down and play.bidder.turn == 1)
            rotate(red, 0, true, Turns.turn_color)
            assert(not red.is_face_down and play.bidder.turn == 1)
            rotate(white, 0, true, Turns.turn_color)
            assert(white.is_face_down and play.bidder.turn == 2 and Turns.turn_color == "Red")
            rotate(white, 0, true, Turns.turn_color)
            assert(not white.is_face_down and Turns.turn_color == "Red")
            rotate(red, 0, true, Turns.turn_color)
            assert(red.is_face_down and play.bidder.turn == 1 and Turns.turn_color == "White")
        """)

    def test_ignored_native_handoff_retries_without_stealing_a_later_turn(self):
        self.table.execute("""
            local native, calls = "Red", 0
            Turns = setmetatable({enable=true}, {
                __index=function() return native end,
                __newindex=function(_, key, value)
                    assert(key == "turn_color")
                    calls = calls + 1
                    if calls > 1 then native = value end
                end
            })
            Decks.phase(play)
            assert(native == "Red" and calls == 1)
            Decks.tick(play, .5)
            assert(native == "White" and calls == 2)
            calls = 0
            assert(bidClick("+", "White", 0))
            assert(bidClick("Confirm", "White", 0))
            assert(native == "White" and calls == 1)
            assert(bidClick("Pass", "Red"))
            Decks.tick(play, 1)
            assert(native == "White" and calls == 1)
        """)

    def test_host_can_cover_an_empty_seat_until_the_bidder_joins(self):
        self.table.execute("""
            Turns.enable, Turns.turn_color = true, "Red"
            play.auction.untimed = true
            Player.Red.seated = false
            assert(bidClick("Pass", "White"))
            assert(play.bidder.turn == 2 and Turns.turn_color == "White")
            for i = 1, 10 do Decks.tick(play, .5) end
            Player.Red.seated = true
            Decks.tick(play, .5)
            assert(Turns.turn_color == "Red")
            Turns.turn_color = "White"
            Decks.phase(play)
            assert(Turns.turn_color == "Red")
        """)

    def test_long_hand_tracks_the_turn_and_short_hand_keeps_the_leading_crest(self):
        self.table.execute("play.ring = {17, 8} Ring.start(play) flush()")
        self.click("+")
        hand, high = self.layer("hand"), self.layer("high")

        def heading(pointer, model):
            child = pointer.getData().ChildObjects[1]
            self.assertEqual(child.CustomMesh.MeshURL, static_url(f"/obj/bidder/{model}.obj"))
            self.assertEqual(child.CustomMesh.DiffuseURL, static_url("/obj/bidder/metal.png"))
            self.assertEqual(child.CustomMesh.ColliderURL, static_url("/obj/bidder/collider.obj"))
            self.assertFalse(child.CustomMesh.CastShadows)
            self.assertLess(pointer.getPosition().y, 0)
            return pointer.getRotation().y % 360

        # The two crests have moved to opposite sectors across the zero boundary.
        self.assertAlmostEqual(heading(hand, "hand"), 80)
        self.assertAlmostEqual(heading(high, "high"), 80)
        self.assertEqual(hand.getPosition().y, high.getPosition().y)
        self.click("Confirm")
        self.assertAlmostEqual(heading(hand, "hand"), 260)
        self.assertAlmostEqual(heading(high, "high"), 80)
        self.click("Pass", "Red")
        self.assertLess(hand.getPosition().y, high.getPosition().y)
        self.assertAlmostEqual(heading(high, "high"), 80)
        self.assertIn("Take", self.layer("face").xml)

    def test_short_hand_pulses_for_ten_seconds_and_redraws_do_not_repeat_it(self):
        self.table.execute("enableClock()")
        self.click("+")
        self.click("Confirm")
        high = self.layer("high")
        self.game.bidChoice(self.game.Player.Red, "-1", self.button("Pass"))

        def pulses(frames):
            count, lit = 0, False
            for _ in range(frames):
                self.game.flush(1)
                on = bool(high.lines and len(high.lines))
                if on and not lit:
                    count += 1
                lit = on
            self.assertFalse(lit)
            return count

        self.assertEqual(pulses(601), 10)
        self.game.bidChoice(self.game.Player.White, "-1", self.button("Pay"))
        self.assertEqual(pulses(90), 0)
        self.assertLess(self.layer("hand").getPosition().y, high.getPosition().y)

    def test_a_new_bid_cancels_the_winning_pulse_immediately(self):
        self.table.execute("""
            assert(bidOption("Manual"))
            assert(clickOpener("Amber"))
            assert(bidClick("+") and bidClick("Confirm"))
            enableClock()
            assert(bidClick("Pass", "Red", 28))
            local high = find("dz:auction:high")
            assert(#high.lines > 0)
            assert(clickOpener("Blue"))
            assert(#high.lines == 0 and play.bidder.turn == 2)
        """)

    def test_dial_clears_a_full_stack_and_tracks_a_taller_stack_without_reviving_the_long_hand(self):
        self.table.execute("""
            local spawn = spawnObjectData
            function spawnObjectData(params)
                local piece = spawn(params)
                piece.solid = true
                piece.getComponentsInChildren = function(kind)
                    assert(kind == "Collider" or kind == "MeshCollider")
                    return {{set=function(prop, value) assert(prop == "enabled") piece.solid = value end}}
                end
                return piece
            end
        """)
        self.table.execute("enableClock()")
        self.table.reload()
        self.game.win("White")
        clock = self.layer("clock")
        offset = clock.getData().ChildObjects[1].Transform.posY
        self.assertGreater(clock.getPosition().y + offset - .32, .68 + 2)
        self.table.execute("""
            local troop = spawnObjectData({data={Name="Custom_Tile_Stack", GMNotes="dz:troop:1:1",
                Transform={posX=0,posY=1,posZ=1}}})
            troop.getBounds = function() return {size={y=3.4}} end
            onObjectSpawn(troop)
            flush()
        """)
        for key in ("face", "clock", "high", "hand", "warning", "reset", *timer_layers):
            layer = self.layer(key)
            self.assertFalse(layer.solid)
            self.assertFalse(layer.use_gravity)
            if key in ("face", "clock", "high"):
                self.assertAlmostEqual(layer.getPosition().y, clock.getPosition().y)
                self.assertGreater(layer.getPosition().y + offset - .32, .68 + 3.4)
            else:
                self.assertLess(layer.getPosition().y + offset, 0)

    def test_queued_clicks_and_old_dialog_cannot_edit_the_next_turn(self):
        self.click("Bid", "Red")
        self.assertIsNone(self.game.respond)
        self.game.Player.Red.steam_id = "replacement"
        self.game.redRespond("8", "Red")
        self.assertEqual(self.game.play.bidder.amount, 0)
        self.click("Bid")
        self.game.respond("8", "Red")
        self.assertEqual(self.game.play.bidder.amount, 0)
        white, red = self.game.Player.White, self.game.Player.Red
        self.game.bidChoice(white, "-1", self.button("Pass"))
        self.game.bidChoice(red, "-1", self.button("+"))
        self.game.bidChoice(white, "-1", self.button("Pass"))
        self.game.flush()
        self.game.respond("8", "White")
        bid = self.game.play.bidder
        self.assertEqual((bid.turn, bid.amount), (2, 0))
        self.assertEqual(len(self.game.play.auction.history[1].events), 1)
        self.click("+", "Red")
        self.assertEqual(bid.amount, 1)

    def test_highest_bid_is_999_from_the_dialog_or_increment(self):
        bid = self.game.play.bidder
        self.assertEqual(bid.amount, 0)
        self.click("Bid")
        self.game.respond("1000", "White")
        self.assertEqual(bid.amount, 0)
        self.click("Bid")
        self.game.respond("999", "White")
        self.assertEqual(bid.amount, 999)
        self.click("+")
        self.assertEqual(bid.amount, 999)
        self.click("Confirm")
        self.game.setBid("Red", 1000)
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
