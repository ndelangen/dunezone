"""Discover scenarios without running test code in the controlling process."""

from dataclasses import dataclass
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import tempfile
import time
import traceback
from typing import Optional

from .session import Table, compare
from .typescript import collect, play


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
    debug: Optional[str] = None
    coverage: bool = False


def scenario_files(paths):
    files = set()
    for path in paths:
        if path.is_dir():
            files.update(path.rglob("*.scenario.ts"))
        else:
            files.add(path)
    return sorted(files)


def discover(paths, pattern):
    files = scenario_files(paths)
    for path, group in zip(files, collect(files)):
        if group.get("error"):
            if pattern in str(path) or any(pattern in str(Scenario(path, name)) for name in group["names"]):
                yield Scenario(path, "collection", group["error"])
            continue
        for name in group["names"]:
            case = Scenario(path, name)
            if pattern in str(case):
                yield case


def execute(backend, run):
    run.directory.mkdir(parents=True, exist_ok=True)
    with (run.directory / "trace.jsonl").open("w", encoding="utf-8") as trace:
        def emit(event, **fields):
            print(json.dumps({"event": event, **fields}, allow_nan=False), file=trace, flush=True)

        return exercise(Table(backend, run, emit), run)


def exercise(table, run):
    path = str(run.scenario.path)
    result = {"checks": table.checks, "images": table.images, "actions": table.action_counts}
    try:
        table.emit("start", file=path, test=run.scenario.name, engine=run.engine)
        play(table, run)
        if run.engine == "tts" and table.loaded:
            table.backend.advance(0)
        if not table.checks:
            raise AssertionError("This scenario recorded no expectations or checkpoints.")
        table.emit("pass")
    except (Exception, SystemExit):
        result["error"] = traceback.format_exc()
        table.emit("error", message=result["error"])
        if run.debug == "pdb":
            import pdb
            print(result["error"], file=sys.stderr)
            error = sys.exc_info()[1]
            pdb.post_mortem((error.__cause__ or error).__traceback__)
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
    if run.coverage:
        command.append("--coverage")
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
        backend.coverage = run.coverage
        result = execute(backend, run)
        if run.coverage:
            result["hits"] = backend.coverage_hits()
        return result
    finally:
        backend.close()


def worker(path, name, directory, save, coverage=None):
    scenario = Scenario(Path(path), name)
    run = Run(scenario, "sim", Path(directory), Path(save) if save else None, coverage=bool(coverage))
    result = json.dumps(offline(run), allow_nan=False)
    (run.directory / "result.json").write_text(result, encoding="utf-8")


def run_engines(scenario, directory, args, live):
    engines = ["sim", "tts"] if args.engine == "compare" else [args.engine]
    for engine in engines:
        print(f"Running {scenario} [{engine}]", flush=True)
        test = Run(scenario, engine, directory / engine, args.save, args.debug, args.coverage)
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


def save_coverage(output, results):
    from .lua_coverage import write_coverage
    maps = [case["runs"]["sim"].pop("hits") for case in results
            if "hits" in case["runs"].get("sim", {})]
    try:
        # A failed collection must replace any prior run's hit counts too.
        return write_coverage(output, maps)
    except Exception:
        results.append(suite_error("Lua coverage"))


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
    except (Exception, KeyboardInterrupt):
        results.append(suite_error("suite"))
    finally:
        if live:
            try:
                live.close()
            except Exception:
                results.append(suite_error("restore table"))
    coverage = save_coverage(args.output, results) if args.coverage else None
    return report(args.output, args.engine, results, time.monotonic() - started, coverage)
