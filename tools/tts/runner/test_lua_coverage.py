"""Line coverage for compiled Global and object scripts."""

import json
import tempfile
import unittest
from pathlib import Path

from lupa.lua52 import LuaError

from runner.lua_coverage import write_coverage
from runner.simulation import Simulation


class CoverageTest(unittest.TestCase):
    def setUp(self):
        self.sim = Simulation()
        self.addCleanup(self.sim.close)

    def test_collection_requires_opt_in_and_keeps_debug_private(self):
        save = {"LuaScript": "assert(debug == nil)", "ObjectStates": [
            {"GUID": "abc123", "LuaScript": "assert(_G.debug == nil)"},
        ]}
        self.sim.load(save)
        self.assertEqual(self.sim.coverage_hits(), {})
        self.sim.coverage = True
        self.sim.load(save)
        hits = self.sim.coverage_hits()
        self.assertEqual(len(hits), 2)
        self.sim.run("assert(debug == nil) for i=1,20 do getObjects() end")
        self.sim.advance(4)
        self.assertEqual(self.sim.coverage_hits(), hits)

    def test_callbacks_count_only_executed_paths_and_preserve_object_identity(self):
        script = """function onUpdate()
    if self.getGUID() == "abc123" then
        self.setName("active")
    else
        self.setName("idle")
    end
end"""
        self.sim.coverage = True
        self.sim.load({
            "LuaScript": "Wait.frames(function()\n    ready = true\nend, 3)",
            "ObjectStates": [{"GUID": guid, "LuaScript": script} for guid in ["abc123", "def456"]],
        })
        self.sim.advance(2)
        hits = self.sim.coverage_hits()
        self.assertEqual(json.loads(json.dumps(hits)), hits)
        self.assertEqual(len(hits), 3)
        by_name = {Path(path).name: lines for path, lines in hits.items()}
        self.assertEqual(by_name["abc123.lua"]["3"], 2)
        self.assertNotIn("5", by_name["abc123.lua"])
        self.assertEqual(by_name["def456.lua"]["5"], 2)
        self.assertNotIn("3", by_name["def456.lua"])
        self.assertNotIn("2", by_name["Global.lua"])
        self.sim.advance(1)
        after = self.sim.coverage_hits()
        self.assertEqual(next(after[p]["2"] for p in after if p.endswith("Global.lua")), 1)
        self.assertEqual(by_name["abc123.lua"]["3"], 2)

    def test_error_reload_and_close_preserve_counts_without_merging_changed_sources(self):
        self.sim.coverage = True
        self.sim.load({"LuaScript": "loaded = true"})
        self.sim.load(self.sim.capture())
        with self.assertRaisesRegex(LuaError, "bad callback"):
            self.sim.load({"LuaScript": "error('bad callback')"})
        hits = self.sim.coverage_hits()
        self.assertEqual(sorted(lines["1"] for lines in hits.values()), [1, 2])
        self.sim.close()
        self.assertEqual(self.sim.coverage_hits(), hits)

    def test_coroutine_line_hooks_survive_yield(self):
        self.sim.coverage = True
        self.sim.load({"LuaScript": """local thread = coroutine.create(function()
    coroutine.yield()
    resumed = true
end)
assert(coroutine.resume(thread))
assert(coroutine.resume(thread))
coroutine.wrap(function()
    wrapped = true
end)()"""})
        lines, = self.sim.coverage_hits().values()
        self.assertEqual([lines[n] for n in ("2", "3", "8")], [1, 1, 1])

    def test_reports_merge_hits_and_exclude_script_text(self):
        self.sim.coverage = True
        self.sim.load({"LuaScript": "local secret = 'private text'\n" + "\n" * 8 + "return secret"})
        hits = self.sim.coverage_hits()
        source, = hits
        with tempfile.TemporaryDirectory() as output:
            target = Path(output)
            summary = write_coverage(target, [hits, hits])
            self.assertEqual(summary, "2 distinct Lua lines executed across 1 script.")
            lcov = (target / "coverage.lcov").read_text()
            self.assertEqual(lcov.splitlines(), [f"SF:{source}", "DA:1,2", "DA:10,2", "end_of_record"])
            report = (target / "coverage.md").read_text()
            self.assertIn(f"| `{source}` | 10 | 2 |", report)
            self.assertNotIn("private text", lcov + report)
            self.assertNotIn("%", report)
