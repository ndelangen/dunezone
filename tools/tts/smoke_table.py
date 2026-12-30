"""Fixture catalogue and gestures shared by the compiled table tests."""

import json
from xml.etree import ElementTree

from lupa.lua52 import lua_type

from compiled_table import static_url


FIRST_FACTION = "dz:faction:1"
SECOND_FACTION = "dz:faction:2"
FIRST_PURSE = "dz:purse:1"
SECOND_ORDER = "dz:order:2"

PHASES = {
    "storm": "icon/storrm_standalone",
    "spice-blow": "icon/spice-blow_standalone",
    "choam-charity": "generic/choam",
    "bidding": "icon/bidding_standalone",
    "revival": "icon/revival_standalone",
    "shipment-and-movement": "icon/shipment_disc",
    "battle": "icon/combat",
    "spice-collection": "icon/collection_standalone",
    "mentat-pause": "icon/mentat",
}


def _board(asset):
    return {
        **asset, "front": "/published/boards/b/board.jpg", "sectors": [[[0, 0], [1, 1]]],
        "territories": [
            {"name": "Hill", "type": "rock", "model": "boards/b/0.obj", "x": 0, "z": 0},
            {"name": "Valley", "type": "sand", "model": "boards/b/1.obj", "x": 6, "z": 0},
        ],
        "labels": [
            {"name": "Hill", "key": "hill", "x": 0.5, "y": 0.5},
            {"name": "Valley", "key": "valley", "x": 0.7, "y": 0.5},
        ],
        "details": [
            {"boundaries": [[[-3, -3], [3, -3], [3, 3], [-3, 3], [-3, -3]]], "width": 0.02, "decals": []},
            {"boundaries": [[[-2, -2], [2, -2], [0, 2], [-2, -2]]], "width": 0.02, "decals": []},
        ],
    }


def _add_decks(fixtures):
    # One card per deck exercises the last card without simulating a physics-driven merge.
    blow = {"amount": 1, "territories": ["valley", "hill"], "boardId": "b", "spots": [[276, 244]]}
    for role, data in (("storm", {"sectors": 5}), ("spice", {"spiceBlow": blow}), ("treachery", {})):
        asset = {"type": "deck", "slug": role, "name": role}
        fixtures["rulesets/r"]["slots"].append({"slot": role, "asset": asset})
        fixtures["assets/deck/" + role] = {
            "asset": asset, "back": "/published/cards/test/back.jpg",
            "members": [{
                "count": 1, "front": f"/published/cards/test/{role}.jpg",
                "asset": {"type": "card-" + role, "data": data},
            }],
        }


def _add_factions(fixtures, variants):
    extra = {
        "id": "vote", "label": "Vote", "symbol": "/vector/icon/balance.svg", "before": "storm",
        "priority": 1, "allPlayersMustBeReady": True,
    }
    forecast = {
        "id": "guess", "label": "Forecast", "type": "prediction", "before": "forces",
        "symbol": "/vector/icon/mentat.svg",
    }
    face = {"side": "front", "name": "Guard", "strength": 0.5, "supportedStrength": 1, "supportCost": 1}
    for variant in variants:
        fixtures["factions/" + variant["id"]] = {
            "token": variant["token"], "tokenBack": variant["token"], "shieldRevision": "d" * 64,
            "troops": [{"troopId": "t", "front": "/published/faction-troops/v/t.jpg"}],
            "data": {
                "rules": {"spiceCount": 3, "treacheryCount": 0, "startText": ""},
                "leaders": [], "extras": [],
                "extraPhases": [forecast, extra] if variant["slug"] == "amber" else [],
                "troops": [{"troopId": "t", "name": "Guards", "count": 4, "faces": [face]}],
                "themeColor": "#775522",
            },
        }


def responses():
    rule = {"id": "r", "slug": "kiss", "name": "KISS", "ready": True}
    board = {"id": "b", "slug": "plain", "name": "Plain"}
    variants = [
        {
            "id": name[0].lower() * 32, "slug": name.lower(), "familyId": name, "name": name,
            "variantName": "Gold", "published": True, "linked": True,
            "token": f"/published/faction-tokens/{name}/token.jpg",
        }
        for name in ("Amber", "Blue")
    ]
    phases = [{"id": key, "label": key, "symbol": f"/vector/{icon}.svg"} for key, icon in PHASES.items()]
    skins = [
        {"id": "custom", "name": "Test", "front": "/published/custom-board-skins/x/skin.jpg?v=one"},
        {"id": "other", "name": "Other", "front": "/published/custom-board-skins/y/skin.jpg"},
    ]
    fixtures = {
        "catalogue": {"rulesets": [rule], "phases": phases},
        "rulesets/r": {
            "ruleset": rule, "board": {"asset": board, "skins": skins}, "slots": [], "battleDialing": "advanced",
            "factions": variants + [
                {**variants[0], "id": "c" * 32, "slug": "amber-silver", "variantName": "Silver"},
                {**variants[0], "id": "d" * 32, "slug": "jade", "name": "Jade", "familyId": "Jade", "linked": False},
            ],
        },
        "boards/plain": _board(board),
        "assets/token-disc/spice": {"front": "/published/token-discs/s/spice.jpg"},
    }
    _add_decks(fixtures)
    _add_factions(fixtures, variants)
    return fixtures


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


def check_control(piece, label, title):
    assert piece.data.Name == "Custom_Model"
    assert piece.data.CustomMesh.MeshURL == static_url("/obj/battle/choice.obj")
    assert piece.interactable
    assert not piece.getLock()
    assert len(piece.getButtons()) == 0
    assert not label.interactable
    assert label.data.Text.Text == title
    face, ink = piece.getPosition(), label.getPosition()
    assert 0.5 <= face.y < ink.y < 0.75
    assert abs(face.x - ink.x) < 0.01
    assert abs(face.z - ink.z) < 0.65
    color = piece.data.ColorDiffuse
    assert max(color.r, color.g, color.b) - min(color.r, color.g, color.b) < 0.15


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


def reach_placement(game):
    """Advance the setup tracker so these tests see the pieces a player would."""
    for _ in range(10):
        opening = json.loads(game.onSave())["opening"]
        step = opening["steps"][opening["index"] - 1]
        if step["kind"] == "forces" and not step.get("before"):
            return
        game.turn(game.find("dz:setup:coin"), 15)
    raise AssertionError("Setup did not reach placement")


def finish_setup(game, other="Red"):
    """Settle the initial storm so the private planners land at their stations."""
    reach_placement(game)
    player = game.Player[other]
    seated = player.seated
    player.seated = True
    game.turn(game.find("dz:setup:coin"), 15)
    game.answerStorm(player)
    game.flush()
    player.seated = seated
