"""Operations shared by simulated and real tables."""

from dataclasses import dataclass
import json
import math
import re
import time
from pathlib import Path
from xml.etree import ElementTree

from .actors import Actor, arrange, check_seat, participant
from .locator import locate


# Bundled tables.md plus Table_Builder from the save-file guide. A missing prefab can leave
# Unity stuck loading, after the previous table has already been torn down.
TABLES = {
    "Table_None", "Table_Builder", "Table_Circular", "Table_Custom", "Table_Glass",
    "Table_Custom_Square", "Table_Hexagon", "Table_Octagon", "Table_Plastic", "Table_Poker",
    "Table_RPG", "Table_Square",
}


def validate_save(save):
    if not isinstance(save, dict) or not isinstance(save.get("ObjectStates", []), list):
        raise ValueError("Expected a TTS save with an ObjectStates array.")
    if save.get("Table") and save["Table"] not in TABLES:
        raise ValueError(f"Unknown TTS table prefab {save['Table']!r}. Check the saved Table field.")


def read_save(save):
    if save is None:
        raise ValueError("Pass a TTS save to table.load() or supply --save.")
    if isinstance(save, (str, Path)):
        save = json.loads(Path(save).read_text(encoding="utf-8-sig"))
    validate_save(save)
    return save


def check_frames(frames):
    if type(frames) is not int or frames < 0:
        raise ValueError("frames must be a nonnegative integer")


def check_tolerance(tolerance):
    if type(tolerance) not in (float, int):
        raise ValueError("tolerance must be a number")
    if not math.isfinite(tolerance) or tolerance < 0:
        raise ValueError("tolerance must be finite and nonnegative")


@dataclass(frozen=True)
class Approx:
    value: object
    tolerance: float

    def __post_init__(self):
        check_tolerance(self.tolerance)


def matches(actual, expected, tolerance=0):
    """Treat booleans separately from numbers, including inside a Lua table."""
    if type(expected) in (float, int):
        return type(actual) in (float, int) and abs(actual - expected) <= tolerance
    if type(actual) != type(expected):
        # Both runtimes expose an empty Lua array as an empty table.
        return (actual == {} and expected == []) or (actual == [] and expected == {})
    if isinstance(expected, dict):
        return same_fields(actual, expected, tolerance)
    if isinstance(expected, list):
        return same_sequence(actual, expected, tolerance)
    return actual == expected


def same_sequence(actual, expected, tolerance):
    return len(actual) == len(expected) and all(
        matches(a, b, tolerance) for a, b in zip(actual, expected)
    )


def same_fields(actual, expected, tolerance):
    return actual.keys() == expected.keys() and all(
        matches(actual[k], v, tolerance) for k, v in expected.items()
    )


def check_keys(value):
    """Prevent worker JSON from silently merging Lua keys such as 0 and '0'."""
    if isinstance(value, dict):
        if any(not isinstance(key, str) for key in value):
            raise ValueError("Return an array or a table with string keys for comparison.")
        value = value.values()
    elif not isinstance(value, list):
        return
    for item in value:
        check_keys(item)


def live_samples(backend, code, frames):
    first = backend.frame_count()
    deadline = time.monotonic() + 10 + frames / 15
    while True:
        value = backend.run(code)
        elapsed = backend.frame_count() - first
        yield elapsed, value
        if elapsed >= frames or time.monotonic() > deadline:
            return
        time.sleep(.05)


class Table:
    approx = Approx

    def __init__(self, backend, run, emit):
        self.backend = backend
        self.engine = run.engine
        self.directory = run.directory
        self.emit = emit
        self.save = run.save
        self.setup = None
        self.loaded = False
        self.checks = []
        self.images = []
        self.action_counts = {}

    @property
    def players(self):
        if self.engine != "sim":
            return ()
        return tuple(Actor(self, **row) for row in self.backend.connections())

    def _require_simulation(self):
        if self.engine != "sim":
            raise RuntimeError("Only simulations can manage players. Use table.localPlayer on the desktop.")

    def seat(self, *colors, **named):
        """Create all simulated players before loading so onLoad sees the roster."""
        self._require_simulation()
        if self.loaded or self.players:
            raise RuntimeError("Seat everyone together before loading a save.")
        players = arrange(self, colors, named)
        self.backend.roster = [player.row() for player in players]
        self.emit("seat", players=self.backend.roster)
        return players

    def player(self, player_id, *, allow_local=False):
        players = self.players
        if allow_local and not players:
            players = (self.local_player,)
        for player in players:
            if player.id == player_id:
                return player
        raise ValueError(f"Player {player_id!r} is not connected.")

    def join(self, player_id, name, color):
        self._require_simulation()
        players = self.players
        if self.loaded and not players:
            raise RuntimeError("Create the game with a host before calling table.load().")
        player = participant(self, players, player_id, name, color)
        self.emit("join", **player.row())
        self.backend.join(player.row())

    def change_color(self, player_id, color):
        self._require_simulation()
        player = self.player(player_id)
        check_seat(self.players, color, player_id)
        self.emit("change_color", id=player_id, name=player.name, previous=player.color, color=color)
        self.backend.change_color(player_id, color)

    def disconnect(self, player_id):
        self._require_simulation()
        player = self.player(player_id)
        if player.host:
            raise RuntimeError("Host migration is unsupported. The host must stay connected.")
        self.emit("disconnect", **player.row())
        self.backend.disconnect(player_id)

    @property
    def local_player(self):
        for player in self.players:
            if player.host:
                return player
        color = self._active().local_color()
        return Actor(self, color, color, color, True)

    def piece(self, **selectors):
        return locate(self, selectors)

    def perform(self, player, gesture, guid, value):
        backend = self._active()
        self.action_counts[player.id] = 1 + self.action_counts.get(player.id, 0)
        self.emit("action", id=player.id, player=player.name, color=player.color,
                  gesture=gesture, guid=guid, value=value)
        return backend.perform(player.color, gesture, guid, value)

    def ui_ids(self):
        root = ElementTree.fromstring("<root>" + self.eval("UI.getXml()") + "</root>")
        return [node.attrib["id"] for node in root.iter() if "id" in node.attrib]

    def settle(self):
        if self.engine != "sim":
            raise RuntimeError("Use a bounded expectation to wait on the desktop.")
        self.emit("settle")
        self._active().settle()

    def step(self, label):
        self.emit("step", label=label)

    def load(self, save=None):
        save = read_save(self.save if save is None else save)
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
        check_frames(frames)
        self.emit("advance", frames=frames)
        self._active().advance(frames)

    def flip(self, guid, color=None):
        self.emit("flip", guid=guid, color=color)
        self._active().flip(guid, color)

    def _samples(self, expression, frames):
        backend = self._active()
        code = "return " + expression
        if self.engine == "tts" and frames:
            yield from live_samples(backend, code, frames)
            return
        yield 0, backend.run(code)
        for elapsed in range(1, frames + 1):
            backend.advance(1)
            yield elapsed, backend.run(code)

    def expect(self, expression, expected, frames=0, *, label=None):
        """Poll a side-effect-free expression up to a frame budget."""
        check_frames(frames)
        tolerance = 0
        if isinstance(expected, Approx):
            expected, tolerance = expected.value, expected.tolerance
        label = label or expression
        self.emit("expect", label=label, expression=expression, expected=expected, frames=frames)
        mismatch = None
        for elapsed, actual in self._samples(expression, frames):
            if matches(actual, expected, tolerance):
                return self._record(label, actual, tolerance)
            mismatch = elapsed, actual
        if mismatch is None:
            raise RuntimeError(f"No samples returned for {label}")
        elapsed, actual = mismatch
        self.emit("mismatch", label=label, actual=actual, expected=expected)
        raise AssertionError(f"{label} after {elapsed} frames\nExpected {expected!r}\nReceived {actual!r}")

    def checkpoint(self, label, expression, *, tolerance=0):
        """Record a value for cross-engine comparison without fixing its expected value."""
        check_tolerance(tolerance)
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
