"""Run the same inputs through the TypeScript source and the actual starter save."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from compiled_table import compiled_modules
from measure import countdown
from test import TABLE, to_python


def comparable(value):
    # Python equates True with 1 and False with 0, even in nested results.
    if isinstance(value, bool):
        return ("boolean", value)
    if isinstance(value, dict):
        return {key: comparable(item) for key, item in value.items()}
    if isinstance(value, list):
        return [comparable(item) for item in value]
    return value


class ParityTest(unittest.TestCase):
    def test_countdown_allocation(self):
        result = countdown(TABLE)
        self.assertEqual(result["points"], 44597)
        # Lua 5.2 allocates about 1.4 MiB with shared spokes and 5.7 MiB without.
        self.assertLess(result["median_KiB"], 3072)

    def test_compiled_results(self):
        lua = LuaRuntime()
        require = compiled_modules(lua, TABLE)
        rows = subprocess.check_output(["bun", "integration/parity.ts"], cwd=Path(__file__).parent).splitlines()
        self.assertTrue(rows)
        for row in rows:
            module, name, args, expected = json.loads(row)
            values = lua.table_from(args, recursive=True)
            actual = require(module)[name](*(values[i + 1] for i in range(len(args))))
            self.assertEqual(comparable(to_python(actual)), comparable(expected), row)
