"""Run one TypeScript scenario against a shared table in the current worker."""

import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import traceback

from .session import check_keys


def command(script, *args):
    node = shutil.which("node")
    if not node:
        raise RuntimeError("TTS simulator needs Node 24. Install the version in .nvmrc.")
    return [node, str(Path(__file__).with_name(script)), *args]


def collect(paths):
    if not paths:
        return []
    child = subprocess.run(command("collect.ts", *map(str, paths)), stdout=subprocess.PIPE,
                           encoding="utf-8", check=True, timeout=90)
    return json.loads(child.stdout)


def player_at(table, player_id):
    player = table.player(player_id, allow_local=True)
    if player.color == "Grey":
        raise ValueError(f"{player.name} is a spectator. Take a seat before acting.")
    return player


def player_action(table, player_id, action, *args):
    player = player_at(table, player_id)
    if action == "hand":
        return [piece.guid for piece in player.hand()]
    if action not in {"pick_up", "drop", "drag", "flip", "rotate", "click", "click_ui", "number",
                      "expect_hand", "hand_size"}:
        raise ValueError(f"Unknown player action {action}")
    targets = [table.piece(**arg) if isinstance(arg, dict) else arg for arg in args]
    return getattr(player, action)(*targets)


def piece_action(table, selector, action, *args):
    piece = table.piece(**selector)
    if action == "guid":
        return piece.guid
    if action == "expect_position":
        return piece.expect_position(args[0], args[1], tolerance=args[2])
    if action == "expect_held_by":
        return piece.expect_held_by(player_at(table, args[0]) if args[0] else None, args[1])
    if action not in {"expect_count", "expect_name", "expect_quantity", "expect_description",
                      "expect_face_down"}:
        raise ValueError(f"Unknown piece action {action}")
    return getattr(piece, action)(*args)


def load(table, save, responses):
    table.setup = None
    if responses is not None:
        if table.engine != "sim":
            raise ValueError("Offline responses are available only in the simulator.")

        def fixtures(lua):
            lua.globals().fetch = lambda key: json.dumps(responses[key])

        table.setup = fixtures
    table.load(save)


def expect(table, expression, expected, options):
    if "tolerance" in options:
        expected = table.approx(expected, options["tolerance"])
    return table.expect(expression, expected, options.get("frames", 0), label=options.get("label"))


def roster_action(table, action, *args):
    if action == "seat":
        return [p.row() for p in table.seat(*args[0], **args[1])]
    if action == "players":
        return [p.row() for p in table.players]
    if action == "color":
        return table.player(args[0], allow_local=True).color
    if action == "local_player":
        return table.local_player.row()
    return getattr(table, action)(*args)


def dispatch(table, action, *args):
    if action in {"seat", "players", "color", "local_player", "join", "change_color", "disconnect"}:
        return roster_action(table, action, *args)
    if action == "player":
        return player_action(table, *args)
    if action == "piece":
        return piece_action(table, *args)
    if action == "load":
        return load(table, *args)
    if action == "expect":
        return expect(table, *args)
    if action == "checkpoint":
        return table.checkpoint(args[0], args[1], tolerance=args[2])
    if action == "screenshot":
        return table.screenshot(*args).name
    if action in {"step", "run", "eval", "ui_ids", "reload", "advance", "settle"}:
        return getattr(table, action)(*args)
    raise ValueError(f"Unknown table action {action}")


def respond(table, message, failure):
    # Once a command fails, keep the same failure even if JavaScript catches it.
    if failure is None:
        try:
            result = dispatch(table, *message)
            check_keys(result)
            return json.dumps({"value": result}, allow_nan=False), None
        except Exception as exc:
            failure = exc
    details = "".join(traceback.format_exception_only(type(failure), failure))
    return json.dumps({"error": details}), failure


def exchange(child, table):
    finished = False
    failure = None
    for line in child.stdout:
        action, *args = json.loads(line)
        if finished:
            raise RuntimeError("A scenario sent commands after finishing.")
        if action == "failed":
            raise RuntimeError(args[0]) from failure
        if action == "passed":
            finished = True
            continue
        reply, failure = respond(table, (action, *args), failure)
        print(reply, file=child.stdin, flush=True)
    if failure is not None:
        raise failure
    if child.wait() or not finished:
        raise RuntimeError("TypeScript exited before completing the scenario. Check the console log.")


def play(table, run):
    env = dict(os.environ, TTS_PYTHON=sys.executable)
    env["PYTHONPATH"] = os.pathsep.join(filter(None, (str(Path(__file__).parents[1]), env.get("PYTHONPATH"))))
    args = command("driver.ts", str(run.scenario.path.resolve()), run.scenario.name, run.engine)
    if run.debug == "inspect":
        args.insert(1, "--inspect-brk=127.0.0.1:0")
    if run.save:
        args.append(str(run.save.resolve()))
    with subprocess.Popen(args, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          encoding="utf-8") as child:
        try:
            exchange(child, table)
        finally:
            if child.poll() is None:
                child.kill()
