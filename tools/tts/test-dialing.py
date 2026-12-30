"""Run with python tools/tts/test-dialing.py in the same environment as test.py."""

import itertools
import json
import subprocess
import unittest
from pathlib import Path
from typing import NamedTuple, Optional

from lupa.lua52 import LuaRuntime


def face(strength, full, cost=1):
    return dict(strength=strength, supportedStrength=full, supportCost=cost)


ORDINARY = face(0.5, 1)
ELITE = face(1, 2)
FREE = face(1, 1, 0)


class Spend(NamedTuple):
    spice: int = 0
    support: Optional[tuple[float, ...]] = None
    lower: bool = False


class DialingTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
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

    def plan(self, mode, faces, counts, spend=Spend()):
        support = self.lua.table_from(spend.support) if spend.support is not None else None
        return self.dial.calculate(
            mode, self.lua.table_from(faces, recursive=True), self.lua.table_from(counts),
            spend.spice, support, spend.lower,
        )

    def choices(self, mode, faces, counts):
        values = self.dial.choices(mode, self.lua.table_from(faces, recursive=True), self.lua.table_from(counts))
        return [values[i] for i in range(1, len(values) + 1)]

    def rejected(self, *args):
        result, error = self.plan(*args)
        self.assertIsNone(result)
        self.assertTrue(error)

    def test_basic(self):
        plan = self.plan("basic", [ORDINARY, ELITE], [3, 1], Spend(5))
        self.assertEqual((plan.strength, plan.spice, plan.bonus), (5, 0, 0))

    def test_missing_strength_cannot_be_spent_or_announced(self):
        self.addCleanup(setattr, self.rules, "flatStrength", self.rules.flatStrength)
        self.rules.flatStrength = self.lua.eval("function() return nil end")
        for mode in ("basic", "gf92", "kiss"):
            self.rejected(mode, [ORDINARY], [4])
        self.assertEqual(self.choices("gf92", [ORDINARY], [4]), [])

    def test_sparse_counts_keep_each_printed_face_and_default_cost(self):
        faces = [face(0, 3, 9), dict(strength=0.25, supportedStrength=0.5), FREE]
        counts = {2: 5, 3: 1}
        kiss = self.plan("kiss", faces, counts)
        self.assertEqual((kiss.strength, kiss.spice), (3.5, 3))
        self.assertEqual(self.choices("gf92", faces, counts), [0, 2])
        gf92 = self.plan("gf92", faces, counts, Spend(4, lower=True))
        self.assertEqual((gf92.strength, gf92.spice), (4.5, 2))

    def test_kiss_waives_the_two_dearest_troops(self):
        plan = self.plan("kiss", [FREE, ORDINARY, face(0, 1, 3), face(1, 2, 4)], [3, 3, 2, 1])
        self.assertEqual((plan.strength, plan.spice), (10, 6))
        self.assertEqual(self.plan("kiss", [ELITE], [10]).strength, 20)
        self.rejected("kiss", [ELITE], [11])
        self.assertEqual(self.plan("kiss", [face(0, 0)], [2**32]).spice, 2**32 - 2)

    def test_gf92_tiers_and_free_dial(self):
        faces = [ORDINARY, FREE]
        self.assertEqual(self.choices("gf92", faces, [4, 4]), [0, 2, 4, 8])
        self.assertEqual(self.choices("gf92", faces, [0, 8]), [0])
        for value, bonus in [(0, 0), (2, 1), (4, 2), (8, 3)]:
            plan = self.plan("gf92", faces, [4, 4], Spend(value))
            self.assertEqual((plan.strength, plan.spice, plan.bonus), (8 + bonus, value, bonus))
        free = self.plan("gf92", faces, {2: 8})
        self.assertEqual((free.strength, free.spice, free.bonus), (11, 0, 3))
        self.rejected("gf92", faces, [0, 8], Spend(2))
        self.rejected("gf92", faces, [6], Spend(3))
        self.rejected("gf92", faces, [3], Spend(4))
        self.assertEqual(self.plan("gf92", faces, [3], Spend(4, lower=True)).spice, 2)

    def test_custom_support(self):
        faces = [face(-1, 0.25, 3), face(2, -1, 0)]
        plan = self.plan("advanced", faces, [3, 2], Spend(support=(2, 1)))
        self.assertEqual((plan.strength, plan.spice, plan.bonus), (0.5, 6, 0))
        self.rejected("advanced", faces, [1, 1], Spend(support=(1, 2)))
        self.rejected("advanced", faces, [1, 1], Spend(support=(0.5,)))
        self.rejected("advanced", faces, [-1])
        self.rejected("advanced", faces, [1], Spend(-1))
        self.rejected("advanced", [dict(strength=1)], [1])

    def test_advanced_exact_spend_and_ties(self):
        faces = [face(1, 0.5, 3), face(0, 1, 2)]
        self.rejected("advanced", faces, [2, 1], Spend(4))
        plan = self.plan("advanced", faces, [2, 1], Spend(4, lower=True))
        self.assertEqual((plan.spice, plan.strength), (3, 1.5))
        tied = self.plan(None, [ORDINARY, dict(strength=0.5, supportedStrength=1)], [1, 1], Spend(1))
        self.assertEqual((tied.supported[1], tied.supported[2]), (1, 0))
        self.assertEqual(self.choices("advanced", [ORDINARY], [2**32]), list(range(501)))

    def test_advanced_sparse_spends_and_zero_cost_support(self):
        spice = 2**40
        faces = [face(-1, 1, 0), face(1, -1, 0), face(0, 1, spice), ORDINARY]
        plan = self.plan("advanced", faces, {1: 2, 2: 1, 3: 1}, Spend(spice))
        self.assertEqual((plan.strength, plan.spice), (4, spice))
        self.assertEqual([plan.supported[i] for i in range(1, 5)], [2, 0, 1, 0])
        self.assertEqual(self.choices("advanced", faces, {1: 2, 2: 1, 3: 1}), [0])
        self.rejected("advanced", [ORDINARY], [100_000], Spend(100_000))

    def test_advanced_reconstructs_only_the_selected_spend(self):
        faces = [face(0.5, 1, 2 ** (i // 16)) for i in range(250)]
        counts = {i + 1: 1 for i in range(0, 250, 16)}
        plan = self.plan("advanced", faces, counts, Spend(2**16 - 1))
        self.assertEqual((plan.strength, plan.spice), (16, 65_535))
        self.assertEqual([plan.supported[i] for i in range(1, 251)], [counts.get(i, 0) for i in range(1, 251)])

    def test_maximum_support_matches_every_small_allocation(self):
        faces = [face(-1, 0.5, 0), face(1, -2, 0), face(0, 1, 2), face(-1, 1, 3), face(3, -1, 5)]
        counts = [2, 2, 5, 3, 2]
        best = {}
        for allocation in itertools.product(*(range(n + 1) for n in counts)):
            spend = sum(n * f["supportCost"] for n, f in zip(allocation, faces))
            strength = sum(
                (total - n) * f["strength"] + n * f["supportedStrength"]
                for total, n, f in zip(counts, allocation, faces)
            )
            best[spend] = max(best.get(spend, -float("inf")), strength)
        self.assertEqual(self.choices("advanced", faces, counts), sorted(best))
        for spice, strength in best.items():
            plan = self.plan("advanced", faces, counts, Spend(spice))
            self.assertEqual((plan.spice, plan.strength), (spice, strength))
            self.assertEqual((plan.supported[1], plan.supported[2]), (2, 0))


if __name__ == "__main__":
    unittest.main()
