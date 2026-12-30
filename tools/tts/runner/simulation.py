"""Run a trusted save's Global and object scripts against the offline table."""

import json
from pathlib import Path
from xml.etree import ElementTree

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python
from .actors import COLORS
from .lua_coverage import merge_hits, source_name


def xml_node(node):
    return {"tag": node.tag, "attributes": node.attrib, "value": node.text or "",
            "children": [xml_node(child) for child in node]}


def xml_nodes(xml):
    return [xml_node(node) for node in ElementTree.fromstring(f"<root>{xml}</root>")]


def xml_string(nodes):
    def element(node):
        attrs = {key: str(value) for key, value in sorted(node.attributes.items())}
        result = ElementTree.Element(node.tag, attrs)
        result.text = node.value
        for i in range(1, len(node.children) + 1):
            result.append(element(node.children[i]))
        return result

    return "".join(ElementTree.tostring(element(nodes[i]), encoding="unicode")
                   for i in range(1, len(nodes) + 1))


def runtime_chunk(lua, name):
    source = Path(__file__).with_name(name).read_text(encoding="utf-8")
    return lua.compile(source, name="@" + name, mode="t")


class Simulation:
    def __init__(self):
        self.lua = None
        self._world = None
        self.setup = None
        # Initial roster only. After load, connections() reads the live seats from Lua.
        self.roster = None
        self.coverage = False
        self._previous_hits = {}

    def load(self, save: dict):
        """Start a new world. A scenario can install fixtures in setup(lua)."""
        self.close()
        if not isinstance(save, dict) or not isinstance(save.get("ObjectStates", []), list):
            raise ValueError("Expected a TTS save with an ObjectStates array")
        lua = self.lua = LuaRuntime(register_eval=False, register_builtins=False)
        game = lua.globals()

        def decode(raw):
            value = json.loads(raw)
            if isinstance(value, (list, dict)):
                return lua.table_from(value, recursive=True)
            return value

        game.decode = decode
        game.encode = lambda value: json.dumps(to_python(value), allow_nan=False)
        lua.execute(TABLE, name="@table.lua")
        people = runtime_chunk(lua, "players.lua")(lua.table_from([*COLORS, "Grey", "Black"]))
        actions = runtime_chunk(lua, "actions.lua")

        def xml(raw):
            return lua.table_from(xml_nodes(raw), recursive=True)

        self._world = runtime_chunk(lua, "simulation.lua")(
            people, actions, xml, xml_string, source_name if self.coverage else None
        )
        if "__simRoster" in save:
            self.roster = save["__simRoster"] or []
        if self.roster is not None:
            self._world.seat(lua.table_from(self.roster, recursive=True))
        if self.setup:
            self.setup(lua)
        self._world.load(lua.table_from(save, recursive=True))

    def connections(self):
        """Once loaded, Lua can change a player's seat in any callback."""
        if self._world is None:
            return self.roster or []
        return to_python(self._world.roster()) or []

    def join(self, row):
        if self._world is None:
            self.roster = [*self.connections(), row]
            return
        self._world.join(self.lua.table_from(row))

    def change_color(self, player_id, color):
        if self._world is None:
            self.roster = [dict(p, color=color) if p["id"] == player_id else p for p in self.connections()]
            return
        self._world.changeColor(player_id, color)

    def disconnect(self, player_id):
        if self._world is None:
            self.roster = [p for p in self.connections() if p["id"] != player_id]
            return
        self._world.disconnect(player_id)

    def run(self, code: str):
        result = self.lua.execute(code, name="@scenario.lua", mode="t")
        try:
            if isinstance(result, tuple):
                result = [to_python(value) for value in result]
            else:
                result = to_python(result)
            json.dumps(result, allow_nan=False)
        except (RecursionError, TypeError, ValueError) as exc:
            raise ValueError("Return JSON data. For game objects, return a GUID or property.") from exc
        return result

    def advance(self, frames: int):
        if type(frames) is not int or frames < 0:
            raise ValueError("Expected a non-negative number of frames")
        self._world.advance(frames)

    def flip(self, guid, color=None):
        self.perform(color or "White", "flip", guid)

    @staticmethod
    def local_color():
        return "White"

    def perform(self, color, gesture, guid=None, value=None):
        if isinstance(value, (tuple, list)):
            value = self.lua.table_from(value)
        return self._world.perform(color, gesture, guid, value)

    def settle(self):
        self.lua.globals().flush()

    def snapshot(self):
        return [to_python(row) for row in self._world.snapshot().values()]

    def capture(self):
        """Capture script states and the current objects for a fresh load."""
        save = to_python(self._world.capture())
        # Lua represents an empty array and an empty dictionary identically.
        if not save["ObjectStates"]:
            save["ObjectStates"] = []
        if "__simRoster" in save and not save["__simRoster"]:
            save["__simRoster"] = []
        return save

    def coverage_hits(self):
        """Return a detached snapshot, including callbacks that raised Lua errors."""
        hits = self._world.hits if self._world is not None else None
        current = {name.removeprefix("@"): dict(lines.items()) for name, lines in hits.items()} if hits else {}
        return merge_hits((self._previous_hits, current))

    def close(self):
        if self._world is not None and self.roster is not None:
            self.roster = self.connections()
        if self._world is not None and self._world.hits is not None:
            self._previous_hits = self.coverage_hits()
        self._world = self.lua = None
