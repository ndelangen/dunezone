"""Black-box checks for multi-file execution, diagnostics and CI exit codes."""

import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from xml.etree import ElementTree

from runner.session import compare, matches


class SuiteTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.output = self.root / "artifacts"
        self.save = self.root / "table.json"
        self.save.write_text(json.dumps({
            "SaveName": "Test",
            "ObjectStates": [{"Name": "BlockSquare", "Nickname": "<die & coin>", "GUID": "123abc"}],
            "LuaScript": "function onLoad() n=1; Wait.frames(function() n=2 end,3) end",
        }))

    def scenario(self, file, body):
        (self.root / (file + ".scenario.py")).write_text(body)

    def cli(self, exit_code, *extra):
        command = [sys.executable, "-B", str(Path(__file__).resolve().parents[1] / "run_scenarios.py"),
                   ".", "--save", self.save.name, "--output", str(self.output), *extra]
        p = subprocess.run(command, cwd=self.root, capture_output=True, text=True, timeout=30)
        self.assertEqual(p.returncode, exit_code, p.stdout + p.stderr)
        self.assertIn("passed", p.stdout)
        return json.loads((self.output / "report.json").read_text())

    def test_multiple_cases_continue_after_lua_error_and_expectation_mismatch(self):
        self.scenario("first", """
def test_wrong(table):
    table.load()
    table.step("First move")
    table.expect("n", 4, frames=4)

def test_fault(table):
    table.load()
    table.run("Wait.frames(function() error('late failure') end, 3)")
    table.advance(3)
""")
        self.scenario("last", """
def test_clean(table):
    table.load()
    table.expect("n", 1)
    table.expect("n", 2, frames=3)
    table.screenshot("A < B & C / D")
""")
        report = self.cli(1)
        self.assertEqual((report["passed"], report["failed"]), (1, 2))
        wrong, fault, last = report["cases"]
        self.assertIn("Received 2", wrong["error"])
        self.assertIn("late failure", fault["error"])
        run = last["runs"]["sim"]
        folder = self.output / run["path"]
        image = ElementTree.parse(folder / run["images"][0])
        self.assertIn("<die & coin>", "".join(image.getroot().itertext()))
        trace = [json.loads(row) for row in (folder / "trace.jsonl").read_text().splitlines()]
        self.assertEqual(trace[-1]["event"], "pass")
        xml = ElementTree.parse(self.output / "junit.xml")
        self.assertEqual(len(xml.findall("testcase/failure")), 2)
        self.assertIn("1 passed, 2 failed", (self.output / "report.md").read_text())
        summary = (self.output / "summary.md").read_text()
        self.assertIn("late failure", summary)
        self.assertNotIn("[Trace](", summary)
        self.assertEqual(self.cli(0, "--filter", "test_clean")["passed"], 1)

    def test_hung_script_is_stopped_and_does_not_consume_a_stale_pass(self):
        self.scenario("driver", "def test_loop(table):\n    table.load()\n    table.expect('n', 1)\n")
        self.cli(0)
        self.scenario("driver", "def test_loop(table):\n    table.load()\n    table.run('while true do end')\n")
        report = self.cli(1, "--timeout", "1")
        self.assertIn("timed out", report["cases"][0]["error"])

    def test_discovery_errors_and_empty_tests_never_pass(self):
        self.assertEqual(self.cli(1)["failed"], 1)
        self.scenario("broken", "def failure(")
        self.scenario("empty", "def test_empty(table): pass")
        self.scenario("unknown", """def test_invalid(table): table.load({"Table":"Table_Round"})""")
        report = self.cli(1)
        self.assertEqual(report["failed"], 3)
        self.assertIn("no expectations", report["cases"][1]["error"])
        self.assertIn("Unknown TTS table", report["cases"][2]["error"])

    def test_comparison_checks_order_values_and_types(self):
        check = {"label": "hand", "value": [1, 2.0], "tolerance": 1e-8}
        compare([check], [dict(check, value=[1, 2.000000001])])
        for checks in ([], [dict(check, label="deck")], [dict(check, value=[True, 2])]):
            with self.assertRaises(AssertionError):
                compare([check], checks)
        self.assertFalse(matches({"x": False}, {"x": 0}))

    def test_numeric_keys_cannot_collide_in_a_checkpoint(self):
        self.scenario("mixed", """
def test_mixed(table):
    table.load()
    table.checkpoint("keys", "{row={[0]='a',['0']='b'}}")
""")
        self.assertIn("string keys", self.cli(1)["cases"][0]["error"])

    def test_async_scenarios_cannot_be_silently_skipped(self):
        self.scenario("async", "def test_one(table): pass\nasync def test_two(table): pass")
        self.assertIn("synchronous", self.cli(1)["cases"][0]["error"])

    def test_debugger_requires_an_interactive_terminal(self):
        cli = Path(__file__).resolve().parents[1] / "run_scenarios.py"
        run = subprocess.run([sys.executable, "-B", str(cli), "--debug"], stdin=subprocess.DEVNULL,
                             capture_output=True, text=True)
        self.assertNotEqual(run.returncode, 0)
        self.assertIn("interactive terminal", run.stderr)
