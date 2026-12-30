"""Advance the regular turn track and declare an alliance win during sudden death."""

import json
import math

from smoke_payments import check_auction, check_charity
from smoke_table import FIRST_FACTION, FIRST_PURSE, PHASES, SECOND_FACTION, SECOND_ORDER, to_python


def _check_storm(game, control):
    marker = game.find("Storm")
    game.flip(control)
    assert json.loads(game.onSave())["storm"] == 4
    marker.held_by_color = "White"
    game.flip(control)
    assert json.loads(game.onSave())["weather"]["move"] == 5
    marker.held_by_color = None
    game.flip(control)
    assert json.loads(game.onSave())["storm"] == 17
    game.flip(control)
    assert "move" not in json.loads(game.onSave())["weather"]


def _check_guide(tile, border, tint):
    assert tile.highlighted
    assert len(tile.lines) == 2
    guide = tile.lines[2]
    assert [p[::2] for p in to_python(guide.points)] == [p[::2] for p in border[0]["points"]]
    assert bytes(round(guide.color[c] * 255) for c in "rgb").hex() == tint


def _loose_spice(game):
    return [o for o in game.getObjects().values() if o.getGMNotes() == "dz:spice"]


def check_weather(game, coins, load):
    control = game.find("dz:setup:coin")
    _check_storm(game, control)
    game.turn(coins["storm"], 30)

    bank = game.find("dz:bank")
    template = to_python(bank.data.ContainedObjects)
    tiles = [game.find("dz:terrain:1"), game.find("dz:terrain:2")]
    borders = [to_python(tile.lines) for tile in tiles]
    game.flip(control, 60)  # Inspect the guides before their seven-second timeout.
    assert not _loose_spice(game)
    assert "Hill" in control.data.Description
    # The card marks Hill even though it lists Valley first. Each guide follows its own polygon.
    for tile, border, tint in zip(tiles, borders, ("64e6db", "fff8dd")):
        _check_guide(tile, border, tint)
    revealed = game.onSave()
    game.rotate(control, 15, False, "White", 60)
    assert not _loose_spice(game)
    assert not any(tile.highlighted for tile in tiles)
    assert [to_python(tile.lines) for tile in tiles] == borders
    load(revealed)
    game.flip(game.find("dz:setup:coin"))
    assert to_python(bank.data.ContainedObjects) == template
    spice, = _loose_spice(game)
    assert max(abs(spice.getPosition().x), abs(spice.getPosition().z)) < 3
    game.turn(coins["spice-blow"], 30)
    return spice


def check_revival(game):
    reserve, marker = game.find("dz:troop:1:1"), game.find("dz:tanks:1")
    troop = reserve.takeObject()
    game.dropOn(troop, marker)
    assert marker.getLock()
    assert not marker.interactable
    assert game.onObjectNumberTyped(troop, "Red", 1)
    assert reserve.getQuantity() == 3
    assert game.onObjectNumberTyped(troop, "White", 1)
    game.flush()
    assert troop.isDestroyed()
    assert reserve.getQuantity() == 4


def _check_vote(game, coins, load):
    vote = coins["vote"]
    game.turn(vote, 15)
    assert vote.getRotation().y == 0
    assert not vote.getLock()
    game.rotate(vote, 30, False, "Red")
    assert not vote.getLock()
    game.flip(game.find("dz:order:1"))
    game.flip(game.find(SECOND_ORDER))
    game.turn(vote, 30)
    assert vote.getLock()
    assert coins["storm"].getLock()
    assert not coins["spice-blow"].getLock()
    # The setup storm replaces the first draw. Exercise the normal draw on turn two.
    second = json.loads(game.onSave())
    second["phaseStep"] = len(second["phases"]) + 1
    load(json.dumps(second))
    assert not coins["storm"].getLock()


def _check_movement(game, coins):
    # Red goes first after the storm crosses sector zero.
    ring, red = game.find(FIRST_FACTION), game.find(SECOND_FACTION)
    assert game.find("dz:movement:rim").getRotation().y == red.getRotation().y
    assert not ring.is_face_down
    game.flip(red)
    assert red.is_face_down
    game.Time = {"delta_time": 1 / 60}
    for _ in range(120):
        game.onUpdate()
    game.Time = None
    assert game.find("dz:movement:rim").getRotation().y == ring.getRotation().y
    game.flip(red)
    assert not red.is_face_down
    game.flip(ring)
    assert ring.is_face_down
    game.flip(red)
    game.turn(coins["shipment-and-movement"], 30)
    assert not ring.is_face_down
    assert not coins["battle"].getLock()


def _check_turn_boundary(game, coins):
    vote = coins["vote"]
    pause = coins["mentat-pause"]
    game.turn(pause, 30)  # Let the first override request expire.
    game.rotate(pause, 30, False, "White", 30)
    assert not pause.getLock()
    game.turn(pause, 30)
    assert not vote.getLock()
    assert vote.data.Nickname.startswith("Turn 3")
    assert "Back to turn 2" in vote.menu
    game.flip(game.find("dz:order:1"))
    game.flip(game.find(SECOND_ORDER))
    game.turn(vote, -30)
    assert not pause.getLock()
    assert pause.data.Nickname.startswith("Turn 2")
    assert "Start turn 3" in pause.menu


def check_phases(game, load):
    coins = {name: game.find(f"dz:phase:{i}") for i, name in enumerate(["vote", *PHASES], 1)}
    _check_vote(game, coins, load)
    spice = check_weather(game, coins, load)
    check_charity(game)
    game.turn(coins["choam-charity"], 30)
    assert not coins["bidding"].getLock()
    check_auction(game, load, coins["bidding"])
    payer = game.find(FIRST_FACTION)
    assert game.onObjectNumberTyped(payer, "White", 1)
    assert "Pay 1" in payer.xml
    game.turn(coins["bidding"], 30)
    assert not payer.xml
    assert "bidder" not in json.loads(game.onSave())
    check_revival(game)
    game.turn(coins["revival"], 30)
    _check_movement(game, coins)
    game.onObjectNumberTyped(game.find("dz:dial:White:1"), "White", 3)
    game.onObjectNumberTyped(game.find("dz:dial:White:0"), "White", 2)
    dial = json.loads(game.onSave())["wheels"]["White"]
    assert math.isclose(dial["strength"], 2.5, abs_tol=1e-12)
    assert dial["spice"] == 2
    game.turn(coins["battle"], 30)
    purse = game.find(FIRST_PURSE)
    before = purse.getQuantity()
    game.dropOn(game.find(FIRST_FACTION), spice)
    assert spice.isDestroyed()
    assert purse.getQuantity() == before + 1
    game.turn(coins["spice-collection"], 30)
    _check_turn_boundary(game, coins)


def _tick(game):
    for frame in range(60):
        game.Time = {"delta_time": 1 / 60, "time": frame / 60}
        game.onUpdate()
        game.flush(1)
    game.Time = None


def _declare_alliance(game, rim, wreath):
    turns = json.loads(game.onSave())["turns"]
    for crest in rim:
        position, face = crest.getPosition(), crest.is_face_down
        game.dropOn(crest, wreath)
        after = crest.getPosition()
        assert (after.x, after.z, crest.is_face_down) == (position.x, position.z, face)
    game.flip(wreath)
    result = json.loads(game.onSave())["result"]
    assert result["seats"] == [1, 2]
    assert result["kind"] == "alliance"
    assert result["turns"] == turns
    return result


def _resume_phase(game, phase, result, step):
    assert json.loads(game.onSave())["result"] == result
    _tick(game)
    assert json.loads(game.onSave())["phaseStep"] == step
    assert phase.getLock()
    game.flip(game.find("dz:result:coin"))
    resumed = json.loads(game.onSave())
    assert "result" not in resumed
    assert resumed["turns"] == result["turns"]
    assert not phase.getLock()
    if step == 32:
        assert game.find("dz:beacon").interactable
        _tick(game)
        return
    if step == 30:
        assert game.find("dz:revival:coin").interactable
    game.rotate(phase, 30, False, "White", 30)
    if json.loads(game.onSave())["phaseStep"] == step:
        game.rotate(phase, 30, False, "White", 30)


def _check_interrupted_phase(game, load, rim, step):
    assert json.loads(game.onSave())["phaseStep"] == step
    phase = game.find(f"dz:phase:{step % 3 + 1}")
    advance = phase.menu["Next phase"]
    assert "winners' rim crests" in phase.data.Description
    wreath = game.find("dz:result:coin")
    assert "crests from the rim" in wreath.data.Description
    # Leave zero, one or both crests ready before declaring the same winners.
    for crest in rim[:step - 30]:
        game.flip(crest)
    result = _declare_alliance(game, rim, wreath)
    advance("White")
    game.flush()
    load(game.onSave())
    _resume_phase(game, phase, result, step)
    assert json.loads(game.onSave())["phaseStep"] == step + 1


def check_sudden_death_result(game, load):
    play = json.loads(game.onSave())
    play["phaseStep"] = 10 * len(play["phases"]) - 1
    play["order"][0]["fremen"] = True
    load(json.dumps(play))
    for seat in (1, 2):
        game.flip(game.find(f"dz:order:{seat}"))
    game.turn(game.find(f"dz:phase:{len(play['phases'])}"), 30)
    assert json.loads(game.onSave())["suddenDeath"]

    rim = [game.find(f"dz:faction:{seat}") for seat in (1, 2)]
    for step in (30, 31, 32):
        _check_interrupted_phase(game, load, rim, step)
