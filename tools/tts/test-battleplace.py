"""Fit the public battle wheels around pieces already on the board."""

import math
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


class BattlePlaceTest(unittest.TestCase):
    def setUp(self):
        self.lua = LuaRuntime()
        self.lua.execute(TABLE)
        self.place = self.lua.execute(Path(__file__).with_name("battleplace.lua").read_text())

    def choose(self, x, z, above=None):
        point = self.lua.table(x=x, z=z)
        self.play = self.lua.table(battle=self.lua.table(point=point, above=above))
        return self.place.choose(self.play, point, above)

    def piece(self, tag, position, size=(1, 1), **attributes):
        x, y, z = position
        data = dict(Name="Custom_Tile", GMNotes=tag, Locked=False, Transform=dict(posX=x, posY=y, posZ=z))
        data.update(attributes)
        piece = self.lua.globals().spawnObjectData(self.lua.table_from({"data": data}, recursive=True))
        size = self.lua.table(x=size[0], z=size[1])
        piece.getBounds = lambda: self.lua.table(center=piece.getPosition(), size=size)
        return piece

    def test_clear_panel_aligns_with_the_pin_and_crosses_the_midline(self):
        for z, target in ((-8, 0.024), (8, -0.024), (-2.5, 3.5), (1, -5.53), (0, 6)):
            for x in (-2, 2):
                center = self.choose(x, z)
                self.assertEqual((center.x, center.y), (x, 0.93))
                self.assertAlmostEqual(center.z, target)
                self.assertTrue(self.place.clear(self.play, center))

    def test_tueks_sietch_and_reflections_allow_more_reach_to_reduce_the_angle(self):
        for x in (-10.6614, 10.6614):
            for z, edge, max_angle in ((-5.5093, 3.576, 41), (5.5093, 2.688, 30)):
                with self.subTest(x=x, z=z):
                    center = self.choose(x, z)
                    self.assertTrue(self.place.clear(self.play, center))
                    self.assertGreater(center.x * math.copysign(1, x), 7)
                    self.assertLess(center.z * z, 0)
                    run = abs(center.z - z) - edge
                    drift = abs(center.x - x)
                    self.assertLess(math.degrees(math.atan2(drift, run)), max_angle)
                    self.assertLess(math.hypot(drift, run), 6)

    def test_center_pin_reserves_the_revealed_card_row_before_anyone_claims(self):
        below = self.choose(0, 0, False)
        self.assertAlmostEqual(below.z + 5.45, -1.08)
        self.assertFalse(self.place.clear(self.play, self.lua.table(x=0, z=-6)))
        self.assertEqual(self.choose(0, 0, True).z, 6)

    def test_explicit_side_keeps_the_pointer_on_the_selected_edge(self):
        for z, above in ((1, True), (-1, False), (-12, True), (12, False)):
            center = self.choose(1.5, z, above)
            self.assertEqual(center.x, 1.5)
            if above:
                self.assertGreaterEqual(center.z - 3.576, z + 1)
            else:
                self.assertLessEqual(center.z + 5.45, z - 1)
            self.assertTrue(self.place.clear(self.play, center))
            self.play.battle.above = not above
            self.assertFalse(self.place.clear(self.play, center))

    def test_chosen_side_prioritizes_alignment_and_rechecks_late_arrivals(self):
        self.piece("dz:troop:1:1", (4.3, 3.1, 1.5), Locked=True)
        center = self.choose(0, -7, True)
        self.assertEqual(center.x, 0)
        self.assertAlmostEqual(center.z, 1.5 + 0.58 + 2.688)
        self.assertTrue(self.place.clear(self.play, center))
        self.piece("dz:spice", (center.x, 0.71, center.z + 4))
        self.assertFalse(self.place.clear(self.play, center))

    def test_diagonal_pointers_leave_room_for_the_pin_beyond_the_panel(self):
        for x in (-14, 14):
            for above, side, edge in ((True, 1, 3.576), (False, -1, 2.688)):
                center = self.choose(x, 0, above)
                self.assertGreater(center.x * x, 0)
                self.assertGreater(center.z * side, 6)
                run = center.z * side - edge
                self.assertLess(math.hypot(center.x - x, run), abs(x))
                self.assertTrue(self.place.clear(self.play, center))
                too_close = self.lua.table(x=0, z=side * (edge + 1.07))
                self.assertFalse(self.place.clear(self.play, too_close))

    def test_panel_foot_and_cards_have_distinct_widths_on_both_sides(self):
        for above in (False, True):
            for x, z in ((5.99, -2.68), (-5.99, 2.68), (2.25, -3.57), (-5.44, 5.44)):
                center = self.choose(0, 0, above)
                piece = self.piece("dz:spice", (x, 0.71, center.z + z), (0.2, 0.2))
                self.assertFalse(self.place.clear(self.play, center))
                alternative = self.choose(0, 0, above)
                self.assertTrue(self.place.clear(self.play, alternative))
                self.assertNotEqual(to_python(center), to_python(alternative))
                piece.destruct()
            for x, z in ((2.5, -3.26), (-5.8, 4.0)):
                piece = self.piece("dz:spice", (x, 0.71, center.z + z), (0.2, 0.2))
                self.assertTrue(self.place.clear(self.play, center))
                piece.destruct()

    def test_no_fallback_to_the_other_side_when_the_chosen_one_is_full(self):
        for z, above in ((12, True), (-12, False)):
            self.assertIsNone(self.choose(0, z, above))
            self.assertIsNotNone(self.choose(0, z, not above))
        self.piece("scenario", (0, 0.71, 7.5), (29, 15))
        self.assertIsNone(self.choose(0, 0, True))
        self.assertIsNotNone(self.choose(0, 0, False))

    def test_both_wheels_cards_and_claim_strip_stay_inside_the_board(self):
        for i in range(36):
            x, z = 14.8 * math.sin(i), 14.8 * math.cos(i)
            center = self.choose(x, z)
            self.assertLess(z * center.z, 0)
            self.assertTrue(self.place.clear(self.play, center))
            for side in (-1, 1):
                wheel = math.hypot(center.x + side * 3.312, center.z)
                self.assertLessEqual(wheel + 2.04, 14.8)
                for half, edge in ((5.45, 5.45), (2.256, -3.576), (6, -2.688), (6, 2.688)):
                    self.assertLessEqual(math.hypot(center.x + side * half, center.z + edge), 14.80001)

    def test_rim_limits_the_panel_even_when_the_ideal_offset_would_overhang(self):
        center = self.choose(0, 3, True)
        self.assertAlmostEqual(math.hypot(5.45, center.z + 5.45), 14.8)
        self.assertTrue(self.place.clear(self.play, center))

    def test_safe_positions_in_older_saves_do_not_move(self):
        self.choose(2.7, -13)
        for z in (-6.8, 6.2):
            center = self.lua.table(x=2.7, z=z)
            self.assertTrue(self.place.clear(self.play, center))
            self.assertEqual(to_python(center), dict(x=2.7, z=z))

    def test_projection_is_reserved_once_even_before_the_beacon_lands(self):
        for tag in ("dz:beacon", "dz:beacon:scan", "dz:battle:side:1", "dz:map", "dz:terrain:4",
                    "dz:table:3:6", "dz:letters:1", "dz:storm", "dz:phase:rail", "dz:tanks:rim"):
            self.piece(tag, (0, 0.71, 0), (30, 30), Locked=True)
        self.piece("dz:parked:order:1", (0, -5, 0), (30, 30))
        self.assertEqual(self.choose(0, 9).z, -0.024)
        center = self.choose(0, 0.1)
        self.assertLessEqual(center.z + 5.45, -0.9)
        self.assertTrue(self.place.clear(self.play, center))
        self.assertFalse(self.place.clear(self.play, self.lua.table(x=0, z=-6.2)))

    def test_recheck_respects_locked_stacks_spice_and_untagged_cards(self):
        for tag, x, z, height in (("dz:troop:1:1", -3.312, 0, 3.2), ("dz:spice", 6.4, -2.688, 0.72),
                                  ("", -5.78, 5.45, 0.69)):
            center = self.choose(0, -9)
            piece = self.piece(tag, (x, height, center.z + z), Locked=True, Name="CardCustom" if not tag else "Stack")
            before = to_python(piece.getPosition())
            self.assertFalse(self.place.clear(self.play, center))
            alternative = self.choose(0, -9)
            self.assertTrue(self.place.clear(self.play, alternative))
            self.assertEqual(to_python(piece.getPosition()), before)
            self.assertTrue(piece.getLock())
            piece.destruct()
            self.assertTrue(self.place.clear(self.play, center))

    def test_fits_between_two_stacks_without_rounding_to_a_grid_column(self):
        for side in (1, -1):
            self.piece("dz:troop:2:1", (0.33 + side * 6.51, 0.71, 0), (0.8, 30))
        center = self.choose(1.3, -9)
        self.assertEqual(center.z, 0.024)
        self.assertAlmostEqual(center.x, 0.36)
        self.assertTrue(self.place.clear(self.play, center))
        self.assertAlmostEqual(self.choose(-1.3, -9).x, 0.30)

    def test_exact_row_between_foot_and_cards(self):
        self.piece("scenario", (0, 0.71, -4.8), (30, 10.4))
        self.piece("scenario", (0, 0.71, 11.1), (30, 3))
        center = self.choose(0, -9)
        self.assertAlmostEqual(center.z, 4.056)
        self.assertTrue(self.place.clear(self.play, center))

    def test_no_safe_battle_when_board_is_full(self):
        self.choose(0, -2)
        self.assertFalse(self.place.clear(self.play, self.lua.table(x=0, z=10)))
        self.piece("scenario", (0, 0.71, 0), (26, 26))
        self.assertIsNone(self.choose(0, -2))
        self.assertFalse(self.place.clear(self.play, None))


if __name__ == "__main__":
    unittest.main()
