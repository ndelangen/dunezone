"""Discover scenarios without running test code in the controlling process."""

import ast
import json
import os
import runpy
import subprocess
import sys
import tempfile
import time
import traceback
from pathlib import Path

from .session import Table, compare


def discover(paths, pattern):
    files = set()
    for path in paths:
        if path.is_dir():
            files.update(path.rglob("*.scenario.py"))
        else:
            files.add(path)
    for path in sorted(files):
        try:
            tree = ast.parse(path.read_bytes(), filename=str(path))
            if any(isinstance(node, ast.AsyncFunctionDef) and node.name.startswith("test_")
                   for node in tree.body):
                raise ValueError("Scenario functions must be synchronous.")
            names = [node.name for node in tree.body if isinstance(node, ast.FunctionDef)
                     and node.name.startswith("test_")]
            if not names or len(set(names)) != len(names):
                raise ValueError("Expected distinct top-level functions named test_*(table).")
        except (OSError, SyntaxError, ValueError) as exc:
            yield path, "collection", str(exc)
            continue
        for name in names:
            if pattern in f"{path}::{name}":
                yield path, name, None


def execute(backend, engine, path, name, directory, save, debug):
    directory.mkdir(parents=True, exist_ok=True)
    before = sys.path[:]
    sys.path.insert(0, str(path.resolve().parent))
    try:
        with (directory / "trace.jsonl").open("w", encoding="utf-8") as trace:
            def emit(event, **fields):
                print(json.dumps({"event": event, **fields}, allow_nan=False), file=trace, flush=True)

            table = Table(backend, engine, directory, emit, save)
            try:
                emit("start", file=str(path), test=name, engine=engine)
                runpy.run_path(str(path))[name](table)
                if engine == "tts" and table.loaded:
                    backend.advance(0)
                if not table.checks:
                    raise AssertionError("This scenario recorded no expectations or checkpoints.")
                emit("pass")
                return {"checks": table.checks, "images": table.images}
            except (Exception, SystemExit):
                error = traceback.format_exc()
                emit("error", message=error)
                if debug:
                    import pdb
                    print(error, file=sys.stderr)
                    pdb.post_mortem(sys.exc_info()[2])
                return {"error": error, "checks": table.checks, "images": table.images}
    finally:
        sys.path[:] = before


def simulate(path, name, directory, args):
    # The child can be killed even if Lua never returns control to Python.
    if args.debug:
        from .simulation import Simulation
        return execute(Simulation(), "sim", path, name, directory, args.save, True)

    directory.mkdir(parents=True, exist_ok=True)
    command = [sys.executable, "-B", str(Path(__file__).parents[1] / "run_scenarios.py"),
               "--worker", str(path.resolve()), name, str(directory.resolve()),
               str(args.save.resolve()) if args.save else ""]
    log = directory / "console.txt"
    with log.open("wb") as stream:
        try:
            process = subprocess.run(command, timeout=args.timeout, stdout=stream, stderr=subprocess.STDOUT,
                                     env={**os.environ, "PYTHONUNBUFFERED": "1"})
        except subprocess.TimeoutExpired:
            return {"error": f"Simulation timed out after {args.timeout:g}s. See the last step in trace.jsonl."}
    result = directory / "result.json"
    if process.returncode or not result.is_file():
        with log.open("rb") as stream:
            stream.seek(max(0, log.stat().st_size - 4000))
            tail = stream.read().decode(errors="replace")
        return {"error": f"Worker stopped without a result (exit {process.returncode}).\n{tail}"}
    return json.loads(result.read_text())


def worker(path, name, directory, save):
    from .simulation import Simulation
    backend = Simulation()
    try:
        result = execute(backend, "sim", Path(path), name, Path(directory), save or None, False)
    finally:
        backend.close()
    (Path(directory) / "result.json").write_text(json.dumps(result, allow_nan=False))


def run(args):
    from .reports import report
    results = []
    live = None
    target = args.output.resolve()
    target.mkdir(parents=True, exist_ok=True)
    evidence = Path(tempfile.mkdtemp(dir=target, prefix="run-"))
    started = time.monotonic()
    try:
        if sys.flags.optimize:
            raise RuntimeError("Run without -O so Python assertions execute.")
        for path, name, invalid in discover(args.paths, args.filter):
            label = f"{path}::{name}"
            case = {"file": str(path), "name": name, "runs": {}, "seconds": 0}
            results.append(case)
            case_dir = evidence / f"case-{len(results):03}"
            start = time.monotonic()
            try:
                if invalid:
                    raise ValueError(invalid)
                for engine in (["sim", "tts"] if args.engine == "compare" else [args.engine]):
                    output = case_dir / engine
                    print(f"Running {label} [{engine}]", flush=True)
                    if engine == "sim":
                        result = simulate(path, name, output, args)
                    else:
                        if live is None:
                            from .live import Live
                            live = Live()
                        result = execute(live, engine, path, name, output, args.save, args.debug)
                    case["runs"][engine] = {**result, "path": str(output.relative_to(target))}
                    if "error" in result:
                        case["error"] = result["error"]
                        break
                if args.engine == "compare" and "error" not in case:
                    compare(case["runs"]["sim"]["checks"], case["runs"]["tts"]["checks"])
            except Exception:
                case["error"] = traceback.format_exc()
            case["seconds"] = round(time.monotonic() - start, 3)
        if not results:
            raise RuntimeError("No matching scenarios found. Check the paths and --filter.")
    except BaseException:
        results.append({"file": "runner", "name": "suite", "runs": {}, "seconds": 0,
                        "error": traceback.format_exc()})
    finally:
        if live:
            try:
                live.close()
            except Exception:
                results.append({"file": "runner", "name": "restore table", "runs": {}, "seconds": 0,
                                "error": traceback.format_exc()})
    return report(target, args.engine, results, time.monotonic() - started)
