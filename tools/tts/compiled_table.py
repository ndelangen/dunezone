"""Build the portable starter once per test run and give each suite a clean table."""

import hashlib
import json
import os
import subprocess
from functools import cache
from pathlib import Path


@cache
def _starter_bytes():
    if path := os.environ.get("DUNE_TTS_TEST_SAVE"):
        return Path(path).read_bytes()
    root = Path(__file__).resolve().parents[2]
    return subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root)


def fresh_save():
    return json.loads(_starter_bytes())


# Lua probes share the starter's chunk. Bind stable modules here and read the
# current seats and state through game.session whenever a probe runs.
_BINDINGS = """
local modules = game.modules
local kit, stationModules, bids = modules.kit, modules.stations, modules.bids
local available, Motion = runtime.seatColors, runtime.motion
local Dialing, dialRules = runtime.dialing, runtime.dialRules
local planetArt, defaultCovers, ringRadius = options.planetArt, options.defaultCovers, options.ringRadius

local Files, Tabletop, Pieces, Ring = kit.files, kit.table, kit.pieces, kit.ring
local Seating, Inlay, Vats = kit.seating, kit.inlay, kit.vats
local Discoveries, Sheets = kit.discoveries, kit.sheets
local Terrain, Lettering, Storm = kit.terrain, kit.lettering, kit.storm
local SpiceSpot, Forces, SharedCase = kit.spots, kit.forces, kit.sharedCase
local Payments, Alliance, Plan = stationModules.payments, stationModules.alliance, stationModules.plan
local Leaders, Kit = stationModules.equipment.leaders, stationModules.equipment.kit
local Wheel, Tanks = stationModules.wheel, stationModules.tanks
local BidJournal, BidCounts, BidModerator = bids.journal, bids.counts, bids.moderator

local Layout, Prompt = modules.placement.layout, modules.prompt
local SetupProgress, Extras, Decks = modules.setupProgress, modules.extras, modules.decks
local MoveClock, Order, Result = modules.moveClock, modules.order, modules.result
local Phase, Revival, Beacon = modules.phase, modules.revival, modules.beacon
local Strike = modules.battle.rail.strike
local Prediction, PredictionView = modules.prediction, modules.prediction.view
local FirstStorm, Returns = modules.firstStorm, modules.returns
local Opening, OpeningCards, OpeningRail = modules.opening, modules.openingCards, modules.openingRail
"""


def fixture_script(save=None):
    """Make module names available to Lua appended by a test."""
    if save is None:
        save = fresh_save()
    return save["LuaScript"] + _BINDINGS


@cache
def static_url(path):
    file = Path(__file__).resolve().parents[2] / "public" / path.lstrip("/")
    digest = hashlib.sha256(file.read_bytes()).hexdigest()
    return f"https://dune.zone/published/files/{digest}{file.suffix}"


def compiled_modules(lua, table):
    # Expose the bundle's local loader only in this test, keeping the shipped exports unchanged.
    script = fresh_save()["LuaScript"]
    entry = "return ____entry\n"
    if script.count(entry) != 1:
        raise ValueError("Cannot locate the runtime entry in the starter save")
    lua.globals().decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
    lua.execute(table)
    lua.execute(script.replace(entry, "loadModule = require\n" + entry))
    return lua.globals().loadModule
