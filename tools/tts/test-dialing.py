"""Check the wheel and Lua table keys in a compiled save."""

import json
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fixture_script


ORDINARY = dict(strength=0.5, supportedStrength=1, supportCost=1)


class DialingTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        lua = LuaRuntime()
        cls.lua = lua
        lua.globals().JSON = lua.table(decode=lambda raw: lua.table_from(json.loads(raw), recursive=True))
        cls.dial, cls.forces, cls.rules = lua.execute(fixture_script() + "\nreturn Dialing, Forces, dialRules")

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
        plan = self.dial.calculate("advanced", faces, numeric, self.lua.table(support=numeric))
        self.assertEqual((plan.supported[1], plan.supported[2], plan.spice, plan.strength), (0, 1, 1, 2))
        self.assertIsInstance(self.dial.calculate("advanced", faces, text), str)
        self.assertIsInstance(self.dial.calculate("advanced", faces, numeric, self.lua.table(support=text)), str)
        self.assertEqual(len(self.dial.choices("advanced", faces, text)), 0)

        mixed = self.lua.table_from({2: 1, "2": -1})
        self.assertIsInstance(self.dial.calculate("advanced", faces, mixed), str)
        self.assertIsInstance(self.dial.calculate("advanced", faces, numeric, self.lua.table(support=mixed)), str)

    def test_false_cost_returns_lua_nil_and_a_wheel_error(self):
        faces = self.lua.table_from(
            [dict(ORDINARY, supportCost=False), dict(strength=1, supportedStrength=2)], recursive=True
        )
        self.assertIsInstance(self.dial.calculate("advanced", faces, self.lua.table_from({2: 1})), str)
        binding = self.lua.table(mode="advanced", faces=faces)
        dial, reason = self.forces.edit(binding, self.lua.table(value=0), 2, 1)
        self.assertIsNone(dial)
        self.assertEqual(reason, "Check the troop and spice counts.")


if __name__ == "__main__":
    unittest.main()
