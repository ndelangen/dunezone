"""Replay a scenario on a locally hosted table via the official TTS CLI."""

from contextlib import ExitStack, contextmanager
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
import uuid


def _array_or_mapping(fields):
    if not fields:
        return {}
    if any(type(k) not in (float, int) for k in fields):
        return fields
    indices = range(1, len(fields) + 1)
    if fields.keys() != set(indices):
        return fields
    return [fields[i] for i in indices]


def _value(value):
    """The CLI encodes Lua tables as key/value entries, even for arrays."""
    if isinstance(value, list):
        return [_value(v) for v in value]
    if not isinstance(value, dict) or value.get("luaType") != "table":
        return value
    return _array_or_mapping({e["key"]: _value(e["value"]) for e in value["entries"]})


def _error_code(response):
    return (response.get("error") or {}).get("code")


def _read_response(process):
    try:
        return json.loads(process.stdout or process.stderr)
    except ValueError as exc:
        raise RuntimeError(f"TTS CLI returned no valid JSON (exit {process.returncode}).") from exc


def _pending(response):
    return _error_code(response) == "wait_timeout" or response.get("state") in ("running", "queued")


def _rejected_not_ready(response):
    if _error_code(response) != "not_ready":
        return False
    # Even a terminal rejection can carry an operation ID. Without a state,
    # an ID could belong to a started operation whose response was lost.
    if response.get("state") == "failed":
        return True
    return "state" not in response and not response.get("operationId")


@contextmanager
def _test_save(folder, save):
    # TTS leaves the Global console without getObjects or Time if the save
    # has no Global script. Initialize its API in the temporary copy only.
    if not save.get("LuaScript"):
        save = {**save, "LuaScript": "-- TTS simulator"}
    with tempfile.NamedTemporaryFile(dir=folder, suffix=".json", delete=False) as file:
        path = Path(file.name)
    try:
        path.write_text(json.dumps(save, allow_nan=False), encoding="utf-8")
        yield path
    finally:
        path.unlink(missing_ok=True)


class Live:
    """Keep one recovery save across a batch. Only replace tables we still control."""

    def __init__(self):
        binary = "tts.exe" if os.name == "nt" else "tts"
        self.cli = os.environ.get("TTS_CLI", str(Path.home() / ".tts" / binary))
        default = Path.home() / "Library" / "Tabletop Simulator" / "Saves"
        self.saves = Path(os.environ.get("TTS_SAVES_DIR", default)).expanduser()
        self.backup = None
        self._instance = None
        self._table = None
        self._picked = None
        self._loaded = False
        self._loading = None
        self._ticket = None
        self._restoring_from = None
        self._log = 0
        self._events = 0
        self._files = ExitStack()

    def _invoke(self, args, stdin=None):
        process = subprocess.run(
            [self.cli, "--json", "--timeout", "30", *args],
            input=stdin, text=True, capture_output=True, timeout=35, check=False,
        )
        response = _read_response(process)
        if self._instance and response.get("instanceId", self._instance) != self._instance:
            raise RuntimeError("The TTS client restarted during the run.")
        return response

    def _submit(self, args, stdin, pin):
        if not pin or not self._table:
            return self._invoke(list(args), stdin)
        command = ["--expect-table", self._table, *args]
        # A readiness wait can change the local seat or the piece it holds.
        # Never resubmit a player gesture with stale preconditions.
        if args[0] == "wait" or (args[0] == "player" and args[1] != "state"):
            return self._invoke(command, stdin)
        return self._submit_when_ready(lambda: self._invoke(command, stdin))

    def _submit_when_ready(self, submit):
        # A player action can briefly put this same table back into loading.
        # Retry only direct rejections. Accepted operations go through _poll.
        ready_by = time.monotonic() + 40
        response = submit()
        while _rejected_not_ready(response) and time.monotonic() < ready_by:
            self._command("wait", "ready", "--seconds", "25")
            if time.monotonic() >= ready_by:
                break
            response = submit()
        return response

    def _poll(self, response):
        # A timeout can mean the game has already accepted the action.
        # Poll the original operation. Sending it again could flip a piece twice.
        deadline = time.monotonic() + 35
        while _pending(response) and time.monotonic() < deadline:
            response = self._poll_once(response)
        return response

    def _poll_once(self, response):
        if not response.get("operationId") or not response.get("instanceId"):
            raise RuntimeError(f"TTS omitted the operation or instance ID for polling. {response.get('error')}")
        time.sleep(.1)
        return self._invoke(["poll", response["operationId"], "--instance", response["instanceId"]])

    def _command(self, *args, stdin=None, pin=True):
        return self._result(self._submit(args, stdin, pin), args)

    def _result(self, ticket, args):
        response = self._poll(ticket)
        if response.get("error") or response.get("state") != "succeeded":
            detail = response.get("error") or response.get("state", "unknown result")
            raise RuntimeError(f"TTS {' '.join(args[:2])} failed. {detail}")
        return response["result"]

    def _ready_host(self):
        state = self._command("status")
        if self._table and state.get("phase") == "loading":
            self._command("wait", "ready", "--seconds", "25")
            state = self._command("status")
        if not all((state.get("ready"), state.get("tableId"), state.get("creatorAvailable"),
                    state.get("authority") == "local_player_and_host_creator", not state.get("serverId"))):
            raise RuntimeError("Live tests require a ready, locally hosted table without a server ID.")
        return state

    def _host(self):
        state = self._ready_host()
        if self._table and self._table != state["tableId"]:
            raise RuntimeError("The host changed tables during the test.")
        self._instance = state["instanceId"]
        self._table = state["tableId"]

    def _replace(self, path):
        before = self._table
        command = ["--expect-table", before, "--no-wait", "saves", "load", path.name]

        def submit():
            # A lost response leaves the load unconfirmed. A rejection leaves the
            # previous table in place, even if the following readiness wait fails.
            self._loading = path
            self._ticket = None
            ticket = self._invoke(command)
            if _rejected_not_ready(ticket):
                self._loading = None
            return ticket

        self._ticket = self._submit_when_ready(submit)
        self._finish_load()
        self._wait_for_table(before)

    def _finish_load(self):
        if self._ticket is None:
            raise RuntimeError("The client did not acknowledge the load. Cannot identify the table.")
        accepted = self._result(self._ticket, ("saves", "load"))
        new_id = accepted.get("tableId") if isinstance(accepted, dict) else None
        if not isinstance(new_id, str) or not new_id.strip():
            raise RuntimeError(f"TTS returned no valid table ID. Recovery save at {self.backup}.")
        if new_id == self._table:
            raise RuntimeError(f"TTS did not identify the new table. Recovery save at {self.backup}.")
        # Pin the accepted load before waiting. A failing wait still needs cleanup,
        # and a different table cannot be claimed by the wait's response.
        if self._loading == self.backup:
            self._restoring_from = self._table
        else:
            self._loaded = True
        self._table = new_id
        self._picked = None
        self._loading = None
        self._ticket = None

    def _wait_for_table(self, before):
        ready = self._command("wait", "table-changed", "--after-table", before, "--seconds", "25", pin=False)
        if ready["tableId"] != self._table:
            raise RuntimeError("The host changed tables while the test save was loading.")
        self._host()
        if self._restoring_from:
            self._restoring_from = None
            self._loaded = False

    def _backup(self):
        if not self.saves.is_dir():
            raise RuntimeError("Set TTS_SAVES_DIR to the local Tabletop Simulator Saves folder.")
        backup = self.saves / f"Before TTS scenarios {uuid.uuid4().hex}.json"
        self._command("saves", "save", backup.name)
        if not backup.is_file() or not backup.stat().st_size:
            raise RuntimeError(f"TTS wrote no backup at {backup}. Check TTS_SAVES_DIR.")
        self.backup = backup
        print(f"TTS recovery save at {backup}", file=sys.stderr, flush=True)

    def _start_observing(self):
        self._log = self._command("logs", "--limit", "1")["latestSequence"]
        self._events = self._command("events", "--limit", "1")["latestCursor"]

    def load(self, save):
        if self._loading or self._restoring_from:
            raise RuntimeError("The previous TTS load is still unconfirmed.")
        self._host()
        if not self.backup:
            self._backup()
        self._start_observing()
        path = self._files.enter_context(_test_save(self.saves, save))
        self._replace(path)
        self._check(loading=True)

    @staticmethod
    def _check_event_page(page):
        for event in page["events"]:
            if event["type"] == "lua.error":
                raise RuntimeError(f"TTS Lua error. {event['data']}")
            if event["type"] == "network.permission_requested":
                origin = event["data"].get("origin")
                print(f"TTS is waiting for network permission for {origin!r}. Check the host dialog.",
                      file=sys.stderr, flush=True)

    def _event_page(self):
        page = self._command("events", "--after", str(self._events), "--types",
                             "lua.error", "table.loaded", "network.permission_requested")
        self._check_event_page(page)
        if page["nextCursor"] <= self._events and self._events < page["latestCursor"]:
            raise RuntimeError("TTS stopped advancing the event cursor.")
        self._events = page["nextCursor"]
        return page

    def _check_events(self, loading):
        page = self._event_page()
        latest = page["latestCursor"]
        while True:
            # Replacing a large table may evict hundreds of object.destroyed events.
            if page["gap"]:
                loaded = any(e["type"] == "table.loaded" for e in page["events"])
                if not loading or not loaded:
                    raise RuntimeError("TTS dropped events before the runner could check for script errors.")
            if self._events >= latest:
                return
            page = self._event_page()

    def _log_page(self):
        page = self._command("logs", "--after", str(self._log), "--limit", "200")
        for entry in page["entries"]:
            if entry["level"].lower() in ("error", "exception", "assert"):
                raise RuntimeError(f"TTS {entry['level']}. {entry['message']}")
            self._log = entry["sequence"]
        if not page["entries"]:
            self._log = page["latestSequence"]
        return page["latestSequence"]

    def _check(self, loading=False):
        self._check_events(loading)
        # Drain the initial backlog even if the table keeps producing logs.
        latest = self._log_page()
        while self._log < latest:
            previous = self._log
            self._log_page()
            if self._log <= previous:
                raise RuntimeError("TTS stopped advancing the log cursor.")

    def run(self, code):
        result = self._command("lua", "run", "--stdin", stdin=code)
        self._check()
        return _value(result["value"])

    def frame_count(self):
        return int(self._command("lua", "run", "--stdin", stdin="return Time.frame_count")["value"])

    def _wait_frames(self, frames):
        target = self.frame_count() + frames
        deadline = time.monotonic() + 10 + frames / 15
        while self.frame_count() < target:
            if time.monotonic() >= deadline:
                raise TimeoutError(f"TTS did not advance {frames} frames.")
            time.sleep(.05)

    def advance(self, frames):
        """Wait at least this many real engine frames. The desktop clock never pauses."""
        if frames:
            self._wait_frames(frames)
        self._check()

    def local_color(self):
        return self._command("player", "state")["color"]

    def perform(self, color, gesture, guid, value):
        if gesture == "flip":
            return self.flip(guid, color)
        if gesture == "pick_up":
            return self._pick_up(guid, color)
        if gesture == "drop" and value is None:
            return self._drop(color, guid)
        raise RuntimeError(f"The desktop adapter cannot replay {gesture!r}.")

    def _player_state(self, color):
        state = self._command("player", "state")
        seat = state["color"]
        if color is not None and color != seat:
            raise RuntimeError(f"The live client controls {seat}. It cannot act as {color}.")
        return state

    def _held(self, color):
        held = self._player_state(color)["held"]
        return [obj["guid"] if isinstance(obj, dict) else obj for obj in held]

    def _pick_up(self, guid, color):
        if color is None:
            color = self.local_color()
        if self._held(color):
            raise RuntimeError(f"{color} is already holding a piece.")
        self._picked = None
        self._command("player", "grab", guid, "--only")
        self._check()
        held = self._held(color)
        if not held:
            return False
        if held != [guid]:
            raise RuntimeError(f"Expected {color} to hold {guid}, found {held}.")
        self._picked = (color, guid)
        return True

    def _drop(self, color, guid):
        if not self._picked:
            raise RuntimeError("The scenario has no piece to drop.")
        seat, picked = self._picked
        self._picked = None
        if seat != color or guid not in (None, picked) or self._held(color) != [picked]:
            raise RuntimeError(f"The live player is no longer holding only {picked} as {seat}.")
        self._command("player", "drop", picked)
        self._check()
        if picked in self._held(color):
            raise RuntimeError(f"{color} is still holding {picked} after drop.")
        return True

    def flip(self, guid, color=None):
        self._player_state(color)
        self._command("player", "flip", guid, "--only")
        self._check()

    def screenshot(self, path):
        image = Path(path).with_suffix(".jpg")
        self._command("camera", "capture", str(image), "--max-width", "1440", "--quality", "90", "--overwrite")
        if not image.is_file():
            raise RuntimeError("The TTS client did not write the screenshot.")
        self._check()
        return image

    def close(self):
        try:
            if self._loading:
                self._finish_load()
            if self._restoring_from:
                # The backup load was accepted. Only its confirmation may be retried.
                self._wait_for_table(self._restoring_from)
            elif self._loaded:
                self._host()
                self._replace(self.backup)
        except Exception as exc:
            raise RuntimeError(f"{exc} Check the table. Recovery save at {self.backup}.") from exc
        finally:
            self._files.close()
