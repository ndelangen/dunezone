"""Discover scenarios without running test code in the controlling process."""

import ast
from contextlib import contextmanager
from dataclasses import dataclass
import json
import os
from pathlib import Path
import runpy
import signal
import subprocess
import sys
import tempfile
import time
import traceback
from typing import Optional

from .session import Table, compare


@dataclass(frozen=True)
class Scenario:
    path: Path
    name: str
    error: Optional[str] = None

    def __str__(self):
        return f"{self.path}::{self.name}"


@dataclass(frozen=True)
class Run:
    scenario: Scenario
    engine: str
    directory: Path
    save: Optional[Path]
    debug: bool = False


def scenario_files(paths):
    files = set()
    for path in paths:
        if path.is_dir():
            files.update(path.rglob("*.scenario.py"))
        else:
            files.add(path)
    return sorted(files)


def is_scenario(node):
    if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
        return False
    if not node.name.startswith("test_"):
        return False
    if isinstance(node, ast.AsyncFunctionDef):
        raise ValueError("Scenario functions must be synchronous.")
    return True


def test_names(path):
    tree = ast.parse(path.read_bytes(), filename=str(path))
    names = [node.name for node in tree.body if is_scenario(node)]
    if not names or len(set(names)) != len(names):
        raise ValueError("Expected distinct top-level functions named test_*(table).")
    return names


def discover(paths, pattern):
    for path in scenario_files(paths):
        try:
            names = test_names(path)
        except (OSError, SyntaxError, ValueError) as exc:
            if pattern in str(path):
                yield Scenario(path, "collection", str(exc))
            continue
        cases = (Scenario(path, name) for name in names)
        yield from (case for case in cases if pattern in str(case))


@contextmanager
def scenario_imports(folder):
    """Keep local imports behind installed modules and isolate live cases."""
    before = sys.path[:]
    known = set(sys.modules)
    sys.path.append(str(folder))
    try:
        yield
    finally:
        try:
            # Namespace package paths are recomputed when sys.path changes.
            local = []
            for key in set(sys.modules) - known:
                module = sys.modules.get(key)
                file = getattr(module, "__file__", None)
                paths = (file,) if file else getattr(module, "__path__", ())
                if any(Path(p).resolve().is_relative_to(folder) for p in paths):
                    local.append(key)
            for key in local:
                sys.modules.pop(key, None)
        finally:
            sys.path[:] = before


def execute(backend, run):
    run.directory.mkdir(parents=True, exist_ok=True)
    with scenario_imports(run.scenario.path.resolve().parent), (run.directory / "trace.jsonl").open(
        "w", encoding="utf-8"
    ) as trace:
        def emit(event, **fields):
            print(json.dumps({"event": event, **fields}, allow_nan=False), file=trace, flush=True)

        return exercise(Table(backend, run, emit), run)


def exercise(table, run):
    path = str(run.scenario.path)
    result = {"checks": table.checks, "images": table.images, "actions": table.action_counts}
    try:
        table.emit("start", file=path, test=run.scenario.name, engine=run.engine)
        runpy.run_path(path)[run.scenario.name](table)
        if run.engine == "tts" and table.loaded:
            table.backend.advance(0)
        if not table.checks:
            raise AssertionError("This scenario recorded no expectations or checkpoints.")
        table.emit("pass")
    except (Exception, SystemExit):
        result["error"] = traceback.format_exc()
        table.emit("error", message=result["error"])
        if run.debug:
            import pdb
            print(result["error"], file=sys.stderr)
            pdb.post_mortem(sys.exc_info()[2])
    return result


def stop_windows_tree(process):
    try:
        taskkill = Path(os.environ.get("SystemRoot", "C:/Windows")) / "System32" / "taskkill.exe"
        subprocess.run([str(taskkill), "/T", "/F", "/PID", str(process.pid)],
                       capture_output=True, check=True, timeout=10)
    except (OSError, subprocess.SubprocessError):
        process.kill()


def stop_worker(process):
    if os.name == "posix":
        try:
            os.killpg(process.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
    elif os.name == "nt":
        stop_windows_tree(process)
    else:
        process.kill()
    process.wait()


def run_worker(command, stream, timeout):
    # A scenario may start a compiler. A timeout must stop its children too.
    process = subprocess.Popen(command, stdout=stream, stderr=subprocess.STDOUT,
                               start_new_session=os.name == "posix",
                               env={**os.environ, "PYTHONUNBUFFERED": "1"})
    try:
        return process.wait(timeout=timeout)
    except BaseException:
        stop_worker(process)
        raise


def simulate(run, timeout):
    # The child can be killed even if Lua never returns control to Python.
    if run.debug:
        return offline(run)
    run.directory.mkdir(parents=True, exist_ok=True)
    command = [sys.executable, "-B", str(Path(__file__).parents[1] / "run_scenarios.py"),
               "--worker", str(run.scenario.path.resolve()), run.scenario.name, str(run.directory),
               str(run.save.resolve()) if run.save else ""]
    log = run.directory / "console.txt"
    with log.open("wb") as stream:
        try:
            code = run_worker(command, stream, timeout)
        except subprocess.TimeoutExpired:
            return {"error": f"Simulation timed out after {timeout:g}s. See the last step in trace.jsonl."}
    result = run.directory / "result.json"
    if code or not result.is_file():
        with log.open("rb") as stream:
            stream.seek(max(0, log.stat().st_size - 4000))
            tail = stream.read().decode(errors="replace")
        return {"error": f"Worker stopped without a result (exit {code}).\n{tail}"}
    return json.loads(result.read_text(encoding="utf-8"))


def offline(run):
    from .simulation import Simulation
    backend = Simulation()
    try:
        return execute(backend, run)
    finally:
        backend.close()


def worker(path, name, directory, save):
    scenario = Scenario(Path(path), name)
    run = Run(scenario, "sim", Path(directory), Path(save) if save else None)
    result = json.dumps(offline(run), allow_nan=False)
    (run.directory / "result.json").write_text(result, encoding="utf-8")


def run_engines(scenario, directory, args, live):
    engines = ["sim", "tts"] if args.engine == "compare" else [args.engine]
    for engine in engines:
        print(f"Running {scenario} [{engine}]", flush=True)
        test = Run(scenario, engine, directory / engine, args.save, args.debug)
        result = simulate(test, args.timeout) if engine == "sim" else execute(live, test)
        yield engine, {**result, "path": str(test.directory.relative_to(args.output))}


def run_case(scenario, directory, args, live):
    start = time.monotonic()
    runs = {}
    case = {"file": str(scenario.path), "name": scenario.name, "runs": runs}
    try:
        if scenario.error:
            raise ValueError(scenario.error)
        for engine, result in run_engines(scenario, directory, args, live):
            runs[engine] = result
            if "error" in result:
                case["error"] = result["error"]
                break
        else:
            if args.engine == "compare":
                compare(runs["sim"]["checks"], runs["tts"]["checks"])
    except Exception:
        case["error"] = traceback.format_exc()
    case["seconds"] = round(time.monotonic() - start, 3)
    return case


def suite_error(name):
    return {"file": "runner", "name": name, "runs": {}, "seconds": 0, "error": traceback.format_exc()}


def run_scenarios(args, evidence, live):
    if sys.flags.optimize:
        raise RuntimeError("Run without -O so Python assertions execute.")
    for i, scenario in enumerate(discover(args.paths, args.filter), 1):
        yield run_case(scenario, evidence / f"case-{i:03}", args, live)


def run_suite(args):
    from .live import Live
    from .reports import report
    results = []
    args.output = args.output.resolve()
    args.output.mkdir(parents=True, exist_ok=True)
    evidence = Path(tempfile.mkdtemp(dir=args.output, prefix="run-"))
    started = time.monotonic()
    live = Live() if args.engine != "sim" else None
    try:
        results.extend(run_scenarios(args, evidence, live))
        if not results:
            raise RuntimeError("No matching scenarios found. Check the paths and --filter.")
    except BaseException:
        results.append(suite_error("suite"))
    finally:
        if live:
            try:
                live.close()
            except Exception:
                results.append(suite_error("restore table"))
    return report(args.output, args.engine, results, time.monotonic() - started)
