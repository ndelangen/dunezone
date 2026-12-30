"""TTS simulator runs TypeScript scenarios on saved mods and compares them with a local Tabletop Simulator host."""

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
                        help="Scenario files or directories to search for *.scenario.ts")
    parser.add_argument("--save", type=Path, help="Local JSON save for scenarios that call table.load()")
    parser.add_argument("--output", type=Path, default=Path("test-results/tts-scenarios"))
    parser.add_argument("--filter", default="", help="Substring of file or test name")
    parser.add_argument("--timeout", type=float, default=90, help="Seconds per simulation, default 90")
    parser.add_argument("--engine", choices=("sim", "tts", "compare"), default="sim",
                        help="tts and compare temporarily replace the active host table")
    debugging = parser.add_mutually_exclusive_group()
    debugging.add_argument("--debug", action="store_const", const="pdb",
                           help="Enter the simulator debugger on failure. Disables the timeout.")
    debugging.add_argument("--inspect", dest="debug", action="store_const", const="inspect",
                           help="Wait for a local Node debugger before running TypeScript. Disables the timeout.")
    parser.add_argument("--coverage", action="store_true", help="Record executed lines of simulated Lua.")
    args = parser.parse_args()
    if args.coverage and args.engine == "tts":
        parser.error("--coverage requires sim or compare mode")
    if not args.paths:
        scenarios = Path(__file__).with_name("scenarios")
        args.paths = [scenarios if args.engine == "sim" else scenarios / "portable"]
    if args.timeout <= 0 or not math.isfinite(args.timeout):
        parser.error("--timeout must be a positive finite number")
    interactive = sys.stdin.isatty() and sys.stdout.isatty()
    if args.debug and not interactive:
        parser.error("Debugging needs an interactive terminal")
    return run_suite(args)


if __name__ == "__main__":
    sys.exit(main())
