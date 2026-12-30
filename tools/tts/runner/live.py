"""Replay a scenario on a locally hosted table via the official TTS CLI."""

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
import uuid


def _value(value):
    """The CLI encodes Lua tables as key/value entries, even for arrays."""
    if isinstance(value, list):
        return [_value(v) for v in value]
    if not isinstance(value, dict) or value.get("luaType") != "table":
        return value
    fields = {e["key"]: _value(e["value"]) for e in value["entries"]}
    if fields and all(type(k) in (float, int) for k in fields) and set(fields) == set(range(1, len(fields) + 1)):
        return [fields[i] for i in range(1, len(fields) + 1)]
    return fields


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
        self._loaded = False

    def _invoke(self, args, stdin=None):
        process = subprocess.run(
            [self.cli, "--json", "--timeout", "30", *args],
            input=stdin, text=True, capture_output=True, timeout=35,
        )
        try:
            response = json.loads(process.stdout or process.stderr)
        except ValueError as exc:
            raise RuntimeError(f"TTS CLI returned no valid JSON (exit {process.returncode}).") from exc
        if self._instance and response.get("instanceId", self._instance) != self._instance:
            raise RuntimeError("The TTS client restarted during the run.")
        return response

    def _command(self, *args, stdin=None, pin=True):
        guard = ["--expect-table", self._table] if pin and self._table else []
        response = self._invoke([*guard, *args], stdin)
        # A player action can briefly put this same table back into loading.
        # Only not_ready rejects the command before execution. Never replay a
        # timed-out or failed mutation whose effects may already have occurred.
        ready_by = time.monotonic() + 40
        while (guard and args[0] != "wait" and time.monotonic() < ready_by
               and (response.get("error") or {}).get("code") == "not_ready"):
            self._command("wait", "ready", "--seconds", "25")
            response = self._invoke([*guard, *args], stdin)
        # A timeout can mean the game has already accepted the action.
        # Poll the original operation. Sending it again could flip a piece twice.
        deadline = time.monotonic() + 35
        while time.monotonic() < deadline:
            timed_out = (response.get("error") or {}).get("code") == "wait_timeout"
            if not timed_out and response.get("state") not in ("running", "queued"):
                break
            time.sleep(.1)
            response = self._invoke(["poll", response["operationId"], "--instance", response["instanceId"]])
        if response.get("error") or response.get("state") != "succeeded":
            detail = response.get("error") or response.get("state", "unknown result")
            raise RuntimeError(f"TTS {' '.join(args[:2])} failed. {detail}")
        return response["result"]

    def _host(self):
        state = self._command("status")
        if self._table and state.get("phase") == "loading":
            self._command("wait", "ready", "--seconds", "25")
            state = self._command("status")
        if not (state.get("ready") and state.get("tableId") and state.get("creatorAvailable")
                and not state.get("serverId")
                and state.get("authority") == "local_player_and_host_creator"):
            raise RuntimeError("Live tests require a ready, locally hosted table without a server ID.")
        if self._table and self._table != state["tableId"]:
            raise RuntimeError("The host changed tables during the test.")
        self._instance = state["instanceId"]
        self._table = state["tableId"]

    def _replace(self, path):
        before = self._table
        accepted = self._command("saves", "load", path.name)
        new_id = accepted.get("tableId")
        if not new_id or new_id == before:
            raise RuntimeError(f"TTS did not identify the new table. Recovery save at {self.backup}.")
        # Pin the accepted load before waiting. A failing wait still needs cleanup,
        # and a different table cannot be claimed by the wait's response.
        self._table = new_id
        self._loaded = path != self.backup
        ready = self._command("wait", "table-changed", "--after-table", before, "--seconds", "25", pin=False)
        if ready["tableId"] != new_id:
            raise RuntimeError("The host changed tables while the test save was loading.")
        self._host()

    def load(self, save):
        self._host()
        if not self.saves.is_dir():
            raise RuntimeError("Set TTS_SAVES_DIR to the local Tabletop Simulator Saves folder.")
        if not self.backup:
            backup = self.saves / f"Before TTS scenarios {uuid.uuid4().hex}.json"
            self._command("saves", "save", backup.name)
            if not backup.is_file() or not backup.stat().st_size:
                raise RuntimeError(f"TTS wrote no backup at {backup}. Check TTS_SAVES_DIR.")
            self.backup = backup
            print(f"TTS recovery save at {backup}", file=sys.stderr, flush=True)

        self._log = self._command("logs", "--limit", "1")["latestSequence"]
        self._events = self._command("events", "--limit", "1")["latestCursor"]
        with tempfile.NamedTemporaryFile(dir=self.saves, suffix=".json", delete=False, mode="w") as file:
            path = Path(file.name)
        try:
            path.write_text(json.dumps(save, allow_nan=False), encoding="utf-8")
            self._replace(path)
            self._check(loading=True)
        finally:
            path.unlink(missing_ok=True)

    def _check(self, loading=False):
        page = self._command("events", "--after", str(self._events), "--types",
                             "lua.error", "table.loaded", "network.permission_requested")
        self._events = page["nextCursor"]
        for event in page["events"]:
            if event["type"] == "lua.error":
                raise RuntimeError(f"TTS Lua error. {event['data']}")
            if event["type"] == "network.permission_requested":
                origin = event["data"].get("origin")
                print(f"TTS is waiting for network permission for {origin!r}. Check the host dialog.",
                      file=sys.stderr, flush=True)
        # Replacing a large table may evict hundreds of object.destroyed events.
        if page["gap"] and not (loading and any(e["type"] == "table.loaded" for e in page["events"])):
            raise RuntimeError("TTS dropped events before the runner could check for script errors.")
        latest = None
        while True:
            page = self._command("logs", "--after", str(self._log), "--limit", "200")
            # Drain the initial backlog even if the table keeps producing logs.
            if latest is None:
                latest = page["latestSequence"]
            entries = page["entries"]
            self._log = entries[-1]["sequence"] if entries else page["latestSequence"]
            for entry in entries:
                if entry["level"].lower() in ("error", "exception", "assert"):
                    raise RuntimeError(f"TTS {entry['level']}. {entry['message']}")
            if self._log >= latest or not entries:
                break

    def run(self, code):
        result = self._command("lua", "run", "--stdin", stdin=code)
        self._check()
        return _value(result["value"])

    def frame_count(self):
        return int(self._command("lua", "run", "--stdin", stdin="return Time.frame_count")["value"])

    def advance(self, frames):
        """Wait at least this many real engine frames. The desktop clock never pauses."""
        if frames:
            target = self.frame_count() + frames
            deadline = time.monotonic() + 10 + frames / 15
            while self.frame_count() < target:
                if time.monotonic() >= deadline:
                    raise TimeoutError(f"TTS did not advance {frames} frames.")
                time.sleep(.05)
        self._check()

    def flip(self, guid, color=None):
        seat = self._command("player", "state")["color"]
        if color is not None and color != seat:
            raise RuntimeError(f"The live client controls {seat}. It cannot act as {color}.")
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
        if self._loaded:
            try:
                self._host()
                self._replace(self.backup)
            except Exception as exc:
                raise RuntimeError(f"{exc} Check the table. Recovery save at {self.backup}.") from exc
