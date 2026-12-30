"""Run a trusted save's Global and object scripts against the offline table."""

import json
from pathlib import Path
from xml.etree import ElementTree

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


def xml_node(node):
    return {"tag": node.tag, "attributes": node.attrib, "value": (node.text or "").strip(),
            "children": [xml_node(child) for child in node]}


def xml_nodes(xml):
    return [xml_node(node) for node in ElementTree.fromstring(f"<root>{xml}</root>")]


def runtime_chunk(lua, name):
    return lua.compile(Path(__file__).with_name(name).read_text(), name="@" + name, mode="t")


class Simulation:
    def __init__(self):
        self.lua = None
        self.setup = None
        self.roster = []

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
        people = runtime_chunk(lua, "players.lua")()
        actions = runtime_chunk(lua, "actions.lua")
        xml = lambda raw: lua.table_from(xml_nodes(raw), recursive=True)
        self._world = runtime_chunk(lua, "simulation.lua")(people, actions, xml)
        if self.roster:
            self._world.seat(lua.table_from(self.roster, recursive=True))
        if self.setup:
            self.setup(lua)
        self._world.load(lua.table_from(save, recursive=True))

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

    def local_color(self):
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
        return save

    def close(self):
        self._world = self.lua = None
