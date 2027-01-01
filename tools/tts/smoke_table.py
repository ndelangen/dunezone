"""Fixture catalogue and gestures shared by the compiled table tests."""

import json
import subprocess
from pathlib import Path
from xml.etree import ElementTree

from lupa.lua52 import lua_type



FIRST_FACTION = "dz:faction:1"
SECOND_FACTION = "dz:faction:2"
FIRST_PURSE = "dz:purse:1"
SECOND_ORDER = "dz:order:2"

# Decode a fresh copy for each test. A test can change any nested response.
_CATALOGUE = subprocess.check_output(["bun", "scenarios/catalogue.ts"], cwd=Path(__file__).resolve().parent)


def responses():
    return json.loads(_CATALOGUE)


PHASES = [phase["id"] for phase in responses()["catalogue"]["phases"]]


def to_python(value):
    if lua_type(value) != "table":
        return value
    if len(value) and set(value) == set(range(1, len(value) + 1)):
        return [to_python(value[i]) for i in range(1, len(value) + 1)]
    return {key: to_python(item) for key, item in value.items()}


def pick_factions(game, count=2):
    for i in range(1, count + 1):
        game.flip(game.find(f"dz:draft:crest:{i}"))


def click_control(game, tag, color="White", duration=None):
    piece = game.find(tag)
    assert piece.interactable, tag
    assert not piece.getLock(), tag
    assert len(piece.getButtons()) == 0, tag
    assert game.press(piece, color) is False, tag
    game.flush(duration)




def start_draft(game, color="White", duration=None):
    click_control(game, "dz:draft:start", color, duration)


def start_trade(game, color="White", duration=None):
    click_control(game, "dz:swap:start", color, duration)


def prediction_buttons(game):
    panel = ElementTree.fromstring(game.stormXml)
    return {button.get("id").rsplit("_", 1)[1]: button.get("id") for button in panel.iter("Button")}


def choose_prediction(game, color, *actions):
    for action in actions:
        game.choosePrediction(game.Player[color], "", prediction_buttons(game)[action])
