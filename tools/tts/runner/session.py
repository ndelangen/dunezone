"""Operations shared by simulated and real tables."""

import json
import math
import re
import time
from pathlib import Path


# TTS's bundled save-file guide lists the prefabs. A missing prefab can leave
# Unity stuck loading, after the previous table has already been torn down.
TABLES = {
    "Table_None", "Table_Builder", "Table_Circular", "Table_Custom", "Table_Glass",
    "Table_Hexagon", "Table_Octagon", "Table_Octago", "Table_Poker", "Table_RPG", "Table_Square",
}


def matches(actual, expected, tolerance=0):
    """Treat booleans separately from numbers, including inside a Lua table."""
    if type(expected) in (float, int):
        return type(actual) in (float, int) and abs(actual - expected) <= tolerance
    if type(actual) != type(expected):
        return False
    if isinstance(expected, dict):
        return actual.keys() == expected.keys() and all(
            matches(actual[k], v, tolerance) for k, v in expected.items()
        )
    if isinstance(expected, list):
        return len(actual) == len(expected) and all(
            matches(a, b, tolerance) for a, b in zip(actual, expected)
        )
    return actual == expected


def check_keys(value):
    """Prevent worker JSON from silently merging Lua keys such as 0 and '0'."""
    if isinstance(value, dict):
        if any(not isinstance(key, str) for key in value):
            raise ValueError("Return an array or a table with string keys for comparison.")
        for item in value.values():
            check_keys(item)
    elif isinstance(value, list):
        for item in value:
            check_keys(item)


class Table:
    def __init__(self, backend, engine, directory, emit, save=None):
        self.backend = backend
        self.engine = engine
        self.directory = directory
        self.emit = emit
        self.save = save
        self.setup = None
        self.loaded = False
        self.checks = []
        self.images = []

    def step(self, label):
        self.emit("step", label=label)

    def load(self, save=None):
        save = self.save if save is None else save
        if save is None:
            raise ValueError("Pass a TTS save to table.load() or supply --save.")
        if isinstance(save, (str, Path)):
            save = json.loads(Path(save).read_text(encoding="utf-8-sig"))
        if not isinstance(save, dict) or not isinstance(save.get("ObjectStates", []), list):
            raise ValueError("Expected a TTS save with an ObjectStates array.")
        if save.get("Table") and save["Table"] not in TABLES:
            raise ValueError(f"Unknown TTS table prefab {save['Table']!r}. Check the saved Table field.")
        self.emit("load", name=save.get("SaveName", ""), objects=len(save.get("ObjectStates", [])))
        if self.engine == "sim":
            self.backend.setup = self.setup
        self.backend.load(save)
        self.loaded = True

    def _active(self):
        if not self.loaded:
            raise RuntimeError("Call table.load() first.")
        return self.backend

    def reload(self):
        """Rebuild the simulation in a fresh interpreter from current script and object state."""
        if self.engine != "sim":
            raise RuntimeError("Simulated save capture requires --engine sim.")
        self.emit("reload")
        self.load(self._active().capture())

    @property
    def lua(self):
        """Python fixtures can access the offline interpreter directly."""
        if self.engine != "sim":
            raise RuntimeError("table.lua is available only in the simulator.")
        return self._active().lua

    def run(self, code):
        self.emit("run", code=code)
        return self._active().run(code)

    def eval(self, expression):
        return self.run("return " + expression)

    def advance(self, frames):
        if type(frames) is not int or frames < 0:
            raise ValueError("frames must be a nonnegative integer")
        self.emit("advance", frames=frames)
        self._active().advance(frames)

    def flip(self, guid, color=None):
        self.emit("flip", guid=guid, color=color)
        self._active().flip(guid, color)

    def expect(self, expression, expected, frames=0, *, label=None, tolerance=0):
        """Poll a side-effect-free expression up to a frame budget."""
        if type(frames) is not int or frames < 0:
            raise ValueError("frames must be a nonnegative integer")
        if not math.isfinite(tolerance) or tolerance < 0:
            raise ValueError("tolerance must be finite and nonnegative")
        label = label or expression
        self.emit("expect", label=label, expression=expression, expected=expected, frames=frames)
        backend = self._active()
        elapsed = 0
        live = self.engine == "tts" and frames > 0
        if live:
            first = backend.frame_count()
            deadline = time.monotonic() + 10 + frames / 15
        while True:
            actual = backend.run("return " + expression)
            if matches(actual, expected, tolerance):
                break
            if live:
                elapsed = backend.frame_count() - first
            if elapsed >= frames or (live and time.monotonic() > deadline):
                self.emit("mismatch", label=label, actual=actual, expected=expected)
                raise AssertionError(f"{label} after {elapsed} frames\nExpected {expected!r}\nReceived {actual!r}")
            if live:
                time.sleep(.05)
            else:
                backend.advance(1)
                elapsed += 1
        return self._record(label, actual, tolerance)

    def checkpoint(self, label, expression, *, tolerance=0):
        """Record a value for cross-engine comparison without fixing its expected value."""
        if not math.isfinite(tolerance) or tolerance < 0:
            raise ValueError("tolerance must be finite and nonnegative")
        return self._record(label, self.eval(expression), tolerance)

    def _record(self, label, value, tolerance):
        check_keys(value)
        check = {"label": label, "value": value, "tolerance": tolerance}
        self.checks.append(check)
        self.emit("observed", **check)
        return value

    def screenshot(self, name):
        slug = re.sub("[^A-Za-z0-9_-]+", "-", name).strip("-")[:64] or "table"
        base = self.directory / f"{len(self.images) + 1:02}-{slug}"
        if self.engine == "tts":
            image = self._active().screenshot(base.with_suffix(".png"))
        else:
            from .snapshot import draw
            image = base.with_suffix(".svg")
            draw(image, name, self._active().snapshot())
        self.images.append(image.name)
        self.emit("screenshot", path=image.name)
        return image


def compare(sim, live):
    if len(sim) != len(live):
        raise AssertionError(f"Different checkpoint counts. Simulator {len(sim)}, TTS {len(live)}.")
    for i, (a, b) in enumerate(zip(sim, live), 1):
        if a["label"] != b["label"] or not matches(a["value"], b["value"], a["tolerance"]):
            raise AssertionError(f"Checkpoint {i} differs.\nSimulator {a!r}\nTTS {b!r}")
