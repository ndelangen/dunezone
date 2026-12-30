"""Build the portable starter once per test run and give each suite a clean table."""

import json
import subprocess
from functools import cache
from pathlib import Path


@cache
def _starter_bytes():
    root = Path(__file__).resolve().parents[2]
    return subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root)


def fresh_save():
    return json.loads(_starter_bytes())
