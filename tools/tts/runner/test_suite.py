"""Black-box checks for multi-file execution, diagnostics and CI exit codes."""

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch
from xml.etree import ElementTree

from runner.session import compare, matches
from runner.suite import stop_windows_tree


class SuiteTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.output = self.root / "artifacts"
        self.save = self.root / "table.json"
        self.save.write_text(json.dumps({
            "SaveName": "Test",
            "ObjectStates": [{"Name": "BlockSquare", "Nickname": "<die & coin>\x01", "GUID": "123abc"}],
            "LuaScript": "function onLoad() n=1; Wait.frames(function() n=2 end,3) end",
        }))

    def scenario(self, file, body):
        api = Path(__file__).resolve().with_name("api.ts")
        source = f"import {{ scenario }} from {json.dumps(api.as_posix())};\n{body}"
        (self.root / (file + ".scenario.ts")).write_text(source, encoding="utf-8")

    def cli(self, exit_code, *extra):
        command = [sys.executable, "-B", str(Path(__file__).resolve().parents[1] / "run_scenarios.py"),
                   ".", "--save", self.save.name, "--output", str(self.output), *extra]
        p = subprocess.run(command, cwd=self.root, capture_output=True, text=True, timeout=90, check=False)
        self.assertEqual(p.returncode, exit_code, p.stdout + p.stderr)
        self.assertIn("passed", p.stdout)
        return json.loads((self.output / "report.json").read_text())

    def test_reused_name_and_seat_do_not_merge_players_in_the_report(self):
        self.scenario("guests", """
import { equal, throws } from 'node:assert/strict';
export const test_guests = scenario(({ createPlayer, createGame }) => {
  const game = createGame({ host: createPlayer() });
  game.load();
  const block = game.piece({ guid: '123abc' });
  const guest = createPlayer({ name: 'Sam' });
  const first = guest.join(game, 'Red');
  first.flip(block);
  first.leave();
  const other = createPlayer({ name: 'Sam' }).join(game, 'Red');
  other.flip(block);
  other.leave();
  const back = guest.join(game, 'Red');
  throws(() => first.flip(block), /no longer connected/);
  game.run("Player.Red.changeColor('Blue')");
  equal(back.color, 'Blue');
  game.reload();
  equal(game.player('Blue'), back);
  back.flip(block);
  block.expectFaceDown(true);
});
""")
        run = self.cli(0)["cases"][0]["runs"]["sim"]
        log = (self.output / run["path"] / "trace.jsonl").read_text().splitlines()
        actions = [row for row in map(json.loads, log) if row["event"] == "action"]
        first, other, back = actions
        self.assertNotEqual(first["id"], other["id"])
        self.assertEqual(first["id"], back["id"])
        self.assertEqual([row["color"] for row in actions], ["Red", "Red", "Blue"])
        self.assertEqual(run["actions"], {first["id"]: 2, other["id"]: 1})

    def test_multiple_cases_continue_after_lua_error_and_expectation_mismatch(self):
        self.scenario("first", """
export const test_wrong = scenario((table) => {
  table.load();
  table.step('First move');
  table.expect('n', 4, { frames: 4 });
});

export const test_fault = scenario((table) => {
  table.load();
  table.run("Wait.frames(function() error('late failure') end, 3)");
  table.advance(3);
});
""")
        self.scenario("last", """
export const test_clean = scenario((table) => {
  table.load();
  table.expect('n', 1);
  table.expect('n', 2, { frames: 3 });
  table.screenshot('A < B & C / D\\x02');
});
""")
        report = self.cli(1)
        self.assertEqual((report["passed"], report["failed"]), (1, 2))
        wrong, fault, last = report["cases"]
        self.assertIn("Received 2", wrong["error"])
        self.assertIn("late failure", fault["error"])
        run = last["runs"]["sim"]
        folder = self.output / run["path"]
        image = ElementTree.parse(folder / run["images"][0])
        labels = "".join(image.getroot().itertext())
        self.assertIn("<die & coin>?", labels)
        self.assertIn("A < B & C / D?", labels)
        trace = [json.loads(row) for row in (folder / "trace.jsonl").read_text().splitlines()]
        self.assertEqual(trace[-1]["event"], "pass")
        xml = ElementTree.parse(self.output / "junit.xml")
        self.assertEqual(len(xml.findall("testcase/failure")), 2)
        self.assertIn("Expected 4 Received 2", xml.find("testcase/failure").get("message"))
        details = (self.output / "report.md").read_text()
        self.assertIn("1 passed, 2 failed", details)
        self.assertIn(f"[Trace]({run['path']}/trace.jsonl)", details)
        self.assertIn(f"({run['path']}/{run['images'][0]})", details)
        summary = (self.output / "summary.md").read_text()
        self.assertIn("late failure", summary)
        self.assertNotIn("[Trace](", summary)
        self.assertEqual(self.cli(0, "--filter", "test_clean")["passed"], 1)

    def test_hung_script_is_stopped_and_does_not_consume_a_stale_pass(self):
        self.scenario("driver", """
export const test_loop = scenario((table) => {
  table.load();
  table.expect('n', 1);
});
""")
        self.cli(0)
        self.scenario("driver", """
export const test_loop = scenario((table) => {
  table.load();
  table.run('while true do end');
});
""")
        report = self.cli(1, "--timeout", "1")
        self.assertIn("timed out", report["cases"][0]["error"])

    @unittest.skipUnless(os.name == "posix", "Check process group cleanup on Unix")
    def test_timeout_also_stops_child_processes(self):
        import fcntl
        child = """import fcntl, sys, time
with open(sys.argv[1], "w") as lock:
    fcntl.flock(lock, fcntl.LOCK_EX)
    lock.write("started")
    lock.flush()
    time.sleep(30)
"""
        lock_path = self.root / "compiler"
        self.scenario("compile", f"""
import {{ execFileSync }} from 'node:child_process';

export const test_compile = scenario(() => {{
  execFileSync({json.dumps(sys.executable)}, ['-c', {json.dumps(child)}, {json.dumps(str(lock_path))}]);
}});
""")
        report = self.cli(1, "--timeout", "5")
        self.assertIn("timed out", report["cases"][0]["error"])
        with lock_path.open() as lock:
            self.assertEqual(lock.read(), "started")
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)

    def test_sibling_fixtures_are_local_to_each_scenario(self):
        for i in range(2):
            folder = self.root / str(i)
            folder.mkdir()
            (folder / "fixture.ts").write_text(f"export const value = {i};")
            self.scenario(f"{i}/local", f"""
import {{ value }} from './fixture.ts';

export const test_local = scenario((table) => {{
  table.load();
  table.expect('{i}', value);
}});
""")
        self.assertEqual(self.cli(0)["passed"], 2)

    def test_discovery_errors_and_empty_tests_never_pass(self):
        self.assertEqual(self.cli(1)["failed"], 1)
        self.scenario("broken", "export const test_broken = scenario(")
        self.scenario("empty", "export const test_empty = scenario(() => {});")
        self.scenario("unknown", """
export const test_invalid = scenario((table) => {
  table.load({ Table: 'Table_Round' });
});
""")
        report = self.cli(1)
        self.assertEqual(report["failed"], 3)
        self.assertIn("error TS", report["cases"][0]["error"])
        self.assertIn("no expectations", report["cases"][1]["error"])
        self.assertIn("Unknown TTS table", report["cases"][2]["error"])
        self.scenario("valid", """
export const test_valid = scenario((table) => {
  table.load();
  table.expect('{}', []);
});
""")
        self.assertEqual(self.cli(0, "--filter", "test_valid")["passed"], 1)
        self.assertEqual(self.cli(1, "--filter", "broken")["failed"], 1)

    def test_comparison_checks_order_values_and_types(self):
        check = {"label": "hand", "value": [1, 2.0], "tolerance": 1e-8}
        compare([check], [dict(check, value=[1, 2.000000001])])
        for checks in ([], [dict(check, label="deck")], [dict(check, value=[True, 2])]):
            with self.assertRaises(AssertionError):
                compare([check], checks)
        self.assertFalse(matches({"x": False}, {"x": 0}))
        self.assertTrue(matches({"hand": []}, {"hand": {}}))
        self.assertTrue(matches({"hand": {}}, {"hand": []}))
        self.assertFalse(matches({"hand": [1]}, {"hand": {}}))

    def test_windows_timeout_targets_the_worker_and_its_children(self):
        worker = Mock(pid=57)
        with patch("runner.suite.subprocess.run") as command, patch.dict(os.environ, SystemRoot="D:/Win"):
            stop_windows_tree(worker)
            taskkill = str(Path("D:/Win/System32/taskkill.exe"))
            self.assertEqual(command.call_args.args[0], [taskkill, "/T", "/F", "/PID", "57"])
            worker.kill.assert_not_called()
            command.side_effect = FileNotFoundError()
            stop_windows_tree(worker)
            worker.kill.assert_called_once()

    def test_rejects_invalid_actions_targets_and_tolerances_before_execution(self):
        self.scenario("action", """
export const test_action = scenario((table) => {
  const [player] = table.seat('Red');
  player.teleport(table.piece({ name: 'Die' }));
});
""")
        self.scenario("target", """
export const test_target = scenario((table) => {
  const [player] = table.seat('Red');
  player.drag(table.piece({ name: 'Die' }), [1, 2]);
});
""")
        self.scenario("tolerance", """
export const test_tolerance = scenario((table) => {
  table.expect('1', 1, { tolerance: true });
  table.checkpoint('value', '1', false);
});
""")
        report = self.cli(1)
        self.assertEqual(report["failed"], 3)
        action, target, tolerance = report["cases"]
        for case in report["cases"]:
            self.assertEqual(case["runs"], {})
            self.assertIn("error TS", case["error"])
        self.assertIn("teleport", action["error"])
        self.assertIn("Target", target["error"])
        self.assertEqual(tolerance["error"].count("error TS"), 2)
        self.assertIn("boolean", tolerance["error"])

    def test_numeric_tolerance_is_explicit_and_saved(self):
        self.scenario("position", """
export const test_offset = scenario((table) => {
  table.load();
  table.expect('1.001', 1, { tolerance: 0.01 });
});
""")
        observed = self.cli(0)["cases"][0]["runs"]["sim"]["checks"][0]
        self.assertEqual(observed, {"label": "1.001", "value": 1.001, "tolerance": 0.01})

    def test_collection_error_replaces_previous_coverage(self):
        self.scenario("first", """
export const test_first = scenario((table) => {
  table.load();
  table.expect('n', 1);
});
""")
        self.cli(0, "--coverage")
        counts = self.output / "coverage.lcov"
        self.assertIn("DA:", counts.read_text())
        self.cli(1, "--coverage", "--filter", "missing")
        self.assertEqual(counts.read_text(), "")
        self.assertIn("0 distinct Lua lines", (self.output / "coverage.md").read_text())

    def test_literal_dynamic_imports_are_type_checked(self):
        (self.root / "bad.ts").write_text("export const value: string = 1;")
        self.scenario("imported", """
const { value } = await import('./bad.ts');
export const test_bad = scenario((table) => {
  table.load();
  table.expect('n', value);
});
""")
        self.scenario("another", """
export const test_badge = scenario((table) => {
  table.load();
  table.expect('n', 1);
});
""")
        report = self.cli(1, "--filter", "test_bad")
        self.assertEqual((report["passed"], report["failed"]), (1, 1))
        case = report["cases"][1]
        self.assertIn("error TS2322", case["error"])
        self.assertEqual(case["runs"], {})
        selected = self.cli(1, "--filter", "imported.scenario.ts::test_bad")
        self.assertIn("error TS2322", selected["cases"][0]["error"])

    def test_numeric_keys_cannot_collide_in_a_checkpoint(self):
        self.scenario("mixed", """
export const test_mixed = scenario((table) => {
  table.load();
  table.checkpoint('keys', "{row={[0]='a',['0']='b'}}");
});
""")
        self.assertIn("string keys", self.cli(1)["cases"][0]["error"])

    def test_mixed_lua_keys_fail_before_crossing_into_typescript(self):
        self.scenario("reads", """
export const test_run = scenario((table) => {
  table.load();
  table.expect('n', 1);
  table.run("return {row={[0]='a',['0']='b'}}");
});
export const test_read = scenario((table) => {
  table.load();
  table.expect('n', 1);
  table.read("{row={[0]='a',['0']='b'}}", {parse: (value) => value});
});
""")
        report = self.cli(1)
        self.assertEqual(report["failed"], 2)
        for case in report["cases"]:
            self.assertIn("string keys", case["error"])

    def test_async_scenarios_cannot_be_silently_skipped(self):
        self.scenario("async", """
export const test_one = scenario(() => {});
export const test_two = scenario(async (table) => {
  table.load();
  table.expect('n', 1);
});
""")
        case = self.cli(1)["cases"][0]
        self.assertEqual(case["runs"], {})
        self.assertIn("Promise", case["error"])

    def test_javascript_exception_after_an_expectation_fails_the_case(self):
        self.scenario("exception", """
export const test_exception = scenario((table) => {
  table.load();
  table.expect('n', 1);
  throw new Error('failure after the first move');
});
""")
        case = self.cli(1)["cases"][0]
        self.assertIn("failure after the first move", case["error"])
        self.assertIn("exception.scenario.ts", case["error"])

    def test_catching_a_failed_expectation_in_javascript_still_fails_the_case(self):
        self.scenario("caught", """
export const test_caught = scenario((table) => {
  table.load();
  table.expect('n', 1);
  try {
    table.expect('n', 9);
  } catch {
    console.log('Caught the mismatch');
  }
});
""")
        case = self.cli(1)["cases"][0]
        self.assertIn("Expected 9", case["error"])
        self.assertIn("Received 1", case["error"])

    def test_debugger_requires_an_interactive_terminal(self):
        cli = Path(__file__).resolve().parents[1] / "run_scenarios.py"
        run = subprocess.run([sys.executable, "-B", str(cli), "--debug"], stdin=subprocess.DEVNULL,
                             capture_output=True, text=True, check=False)
        self.assertNotEqual(run.returncode, 0)
        self.assertIn("interactive terminal", run.stderr)
