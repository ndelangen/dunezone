"""Check the wheel and Lua table keys in a compiled save."""

import json
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fresh_save


ORDINARY = dict(strength=0.5, supportedStrength=1, supportCost=1)


class DialingTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        save = fresh_save()
        lua = LuaRuntime()
        cls.lua = lua
        lua.globals().JSON = lua.table(decode=lambda raw: lua.table_from(json.loads(raw), recursive=True))
        cls.dial, cls.forces, cls.rules = lua.execute(save["LuaScript"] + "\nreturn Dialing, Forces, dialRules")

    def test_adjustment_follows_counts_and_spice(self):
        for mode, count, spend, expected in (
            ("basic", 7, None, 7),
            ("advanced", 6, 1, 3.5),
            ("gf92", 6, 4, 8),
            ("kiss", 20, None, 20),
        ):
            binding = self.lua.table_from(dict(mode=mode, faces=[ORDINARY]), recursive=True)
            for modifier in (-0.5, 2):
                with self.subTest(mode=mode, modifier=modifier):
                    dial = self.forces.edit(binding, self.lua.table(value=12), 1, 3)
                    self.assertEqual(dial.value, dial.strength)
                    dial.value += modifier
                    dial = self.forces.edit(binding, dial, 1, count)
                    if spend is not None:
                        dial = self.forces.edit(binding, dial, 0, spend)
                    self.assertEqual((dial.strength, dial.value), (expected, expected + modifier))

    def test_missing_strength_cannot_be_spent_or_announced(self):
        self.addCleanup(setattr, self.rules, "flatStrength", self.rules.flatStrength)
        self.rules.flatStrength = self.lua.eval("function() return nil end")
        faces = self.lua.table_from([ORDINARY], recursive=True)
        counts = self.lua.table(4)
        for mode in ("basic", "gf92", "kiss"):
            self.assertEqual(self.dial.calculate(mode, faces, counts), "The troop strength is unavailable.")
        self.assertEqual(len(self.dial.choices("gf92", faces, counts)), 0)

    def test_sparse_counts_and_support_use_numeric_lua_keys(self):
        faces = self.lua.table_from([ORDINARY, dict(strength=1, supportedStrength=2)], recursive=True)
        numeric = self.lua.table_from({2: 1})
        text = self.lua.table_from({"2": 1})
        plan = self.dial.calculate("advanced", faces, numeric, 0, numeric)
        self.assertEqual((plan.supported[1], plan.supported[2], plan.spice, plan.strength), (0, 1, 1, 2))
        self.assertIsInstance(self.dial.calculate("advanced", faces, text), str)
        self.assertIsInstance(self.dial.calculate("advanced", faces, numeric, 0, text), str)
        self.assertEqual(len(self.dial.choices("advanced", faces, text)), 0)

        mixed = self.lua.table_from({2: 1, "2": -1})
        self.assertIsInstance(self.dial.calculate("advanced", faces, mixed), str)
        self.assertIsInstance(self.dial.calculate("advanced", faces, numeric, 0, mixed), str)
        faces[1].supportCost = False
        self.assertIsInstance(self.dial.calculate("advanced", faces, numeric), str)

    def test_incomplete_face_returns_a_wheel_error(self):
        binding = self.lua.table_from(dict(mode="advanced", faces=[dict(strength=1)]), recursive=True)
        dial, reason = self.forces.edit(binding, self.lua.table(value=0), 1, 1)
        self.assertIsNone(dial)
        self.assertEqual(reason, "Check the troop and spice counts.")


if __name__ == "__main__":
    unittest.main()
