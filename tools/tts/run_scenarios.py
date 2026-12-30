"""Run trusted TTS save scenarios on Linux or compare them with a running TTS host."""

import argparse
import math
import sys
from pathlib import Path

from runner.suite import run_suite, worker


def main():
    if sys.argv[1:2] == ["--worker"]:
        return worker(*sys.argv[2:])
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("paths", type=Path, nargs="*",
                        help="Scenario files or directories to search for *.scenario.py")
    parser.add_argument("--save", type=Path, help="Local JSON save for scenarios that call table.load()")
    parser.add_argument("--output", type=Path, default=Path("test-results/tts-scenarios"))
    parser.add_argument("--filter", default="", help="Substring of file or test name")
    parser.add_argument("--timeout", type=float, default=90, help="Seconds per simulation, default 90")
    parser.add_argument("--engine", choices=("sim", "tts", "compare"), default="sim",
                        help="tts and compare temporarily replace the active host table")
    parser.add_argument("--debug", action="store_true", help="Enter pdb on failure. Disables process timeout.")
    args = parser.parse_args()
    if not args.paths:
        scenarios = Path(__file__).with_name("scenarios")
        args.paths = [scenarios if args.engine == "sim" else scenarios / "portable"]
    if args.timeout <= 0 or not math.isfinite(args.timeout):
        parser.error("--timeout must be a positive finite number")
    interactive = sys.stdin.isatty() and sys.stdout.isatty()
    if args.debug and not interactive:
        parser.error("--debug needs an interactive terminal")
    return run_suite(args)


if __name__ == "__main__":
    sys.exit(main())
