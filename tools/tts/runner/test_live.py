"""Exercise the CLI adapter on CI without a running client."""

import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch

from runner.actors import Actor
from runner.live import Live, _test_save, _value


def _reply(data):
    return {"instanceId": "client", "state": "succeeded", "result": data}


class LiveTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.live = Live()
        self.live.saves = Path(directory.name)
        self.table = "original"
        self.loads = []
        self.live._invoke = Mock(side_effect=self.host)

    def test_only_the_disposable_copy_of_an_object_only_save_gets_a_global_script(self):
        source = {"ObjectStates": [{"LuaScript": "function onDrop() end"}]}
        with _test_save(self.live.saves, source) as file:
            copy = json.loads(file.read_text())
            self.assertTrue(copy.pop("LuaScript").startswith("--"))
            self.assertEqual(copy, source)
        self.assertNotIn("LuaScript", source)
        scripted = {**source, "LuaScript": "function onLoad() end"}
        with _test_save(self.live.saves, scripted) as file:
            self.assertEqual(json.loads(file.read_text()), scripted)

    def host(self, args, stdin=None):
        if args[:1] == ["poll"]:
            return self.dispatch(args)
        if args[:1] == ["--expect-table"]:
            if args[1] != self.table:
                return {"state": "failed", "error": {"code": "stale_table", "message": "table changed"}}
            args = args[2:]
            if args[:1] == ["--no-wait"]:
                args = args[1:]
        elif args[0] not in ("wait", "status"):
            self.fail(f"Missing table precondition on {args[0]}")
        return self.dispatch(args)

    def dispatch(self, args):
        if args == ["status"]:
            return _reply(dict(instanceId="client", ready=True, tableId=self.table,
                               creatorAvailable=True, authority="local_player_and_host_creator"))
        if args[:2] == ["saves", "save"]:
            self.assertEqual(self.table, "original")
            (self.live.saves / args[2]).write_text('{"SaveName":"original"}')
        elif args[:2] == ["saves", "load"]:
            self.table = json.loads((self.live.saves / args[2]).read_text())["SaveName"]
            self.loads.append(self.table)
            return _reply(dict(tableId=self.table))
        elif args[:2] == ["wait", "table-changed"]:
            return _reply(dict(tableId=self.table))
        elif args[0] == "events":
            return _reply(dict(events=[], gap=False, latestCursor=42, nextCursor=42))
        elif args[0] == "logs":
            return _reply(dict(entries=[], latestSequence=7))
        else:
            self.fail(f"Unexpected command {args[0]}")
        return _reply({})

    def test_backup_covers_entire_batch(self):
        self.live.load({"SaveName": "first"})
        self.live.load({"SaveName": "second"})
        self.live.close()
        self.live.close()
        self.assertEqual(self.loads, ["first", "second", "original"])
        self.assertEqual(list(self.live.saves.iterdir()), [self.live.backup])

    def test_load_and_restore_retry_pinned_after_not_ready_rejection(self):
        requests, waits = [], []

        def busy(args, stdin=None):
            if args[2:5] == ["--no-wait", "saves", "load"]:
                requests.append(args)
                if len(requests) % 2:
                    return {"state": "failed", "instanceId": "client", "operationId": "rejected",
                            "error": {"code": "not_ready"}}
            if args[2:4] == ["wait", "ready"]:
                waits.append(args[:2])
                return _reply({})
            return self.host(args, stdin)

        self.live._invoke.side_effect = busy
        self.live.load({"SaveName": "first"})
        self.live.close()
        self.assertEqual(waits, [["--expect-table", "original"], ["--expect-table", "first"]])
        self.assertEqual(requests[::2], requests[1::2])
        self.assertEqual(self.loads, ["first", "original"])

    def test_failed_ready_wait_leaves_previous_scenario_recoverable(self):
        self.live.load({"SaveName": "first"})

        def busy(args, stdin=None):
            if args[2:5] == ["--no-wait", "saves", "load"]:
                return {"error": {"code": "not_ready"}}
            if args[2:4] == ["wait", "ready"]:
                raise TimeoutError("still loading")
            return self.host(args, stdin)

        self.live._invoke.side_effect = busy
        with self.assertRaisesRegex(TimeoutError, "still loading"):
            self.live.load({"SaveName": "second"})
        self.live._invoke.side_effect = self.host
        self.live.close()
        self.assertEqual(self.loads, ["first", "original"])

    def test_lost_retry_response_prevents_another_load(self):
        self.live.load({"SaveName": "first"})
        attempts = []

        def disconnected(args, stdin=None):
            if args[2:4] == ["wait", "ready"]:
                return _reply({})
            if args[2:5] == ["--no-wait", "saves", "load"]:
                attempts.append(args)
                if len(attempts) == 1:
                    return {"state": "failed", "error": {"code": "not_ready"}}
                self.host(args, stdin)
                raise TimeoutError("response lost")
            return self.host(args, stdin)

        self.live._invoke.side_effect = disconnected
        with self.assertRaisesRegex(TimeoutError, "response lost"):
            self.live.load({"SaveName": "second"})
        with self.assertRaisesRegex(RuntimeError, "Cannot identify.*Recovery save"):
            self.live.close()
        self.assertEqual(self.loads, ["first", "second"])
        self.assertEqual(len(attempts), 2)

    def test_running_load_with_not_ready_is_polled_instead_of_resubmitted(self):
        requests = []

        def running(args, stdin=None):
            if args[2:5] == ["--no-wait", "saves", "load"]:
                requests.append(args)
                return {"state": "running", "instanceId": "client", "operationId": "pending",
                        "error": {"code": "not_ready"}}
            if args == ["poll", "pending", "--instance", "client"]:
                return self.host(requests[0])
            return self.host(args, stdin)

        self.live._invoke.side_effect = running
        with patch("runner.live.time.sleep"):
            self.live.load({"SaveName": "first"})
        self.live._invoke.side_effect = self.host
        self.live.close()
        self.assertEqual(len(requests), 1)
        self.assertEqual(self.loads, ["first", "original"])

    def test_expired_ready_budget_does_not_send_another_load(self):
        self.live.load({"SaveName": "first"})

        def delayed(args, stdin=None):
            if args[2:4] == ["wait", "ready"]:
                clock.return_value = 41
                return _reply({})
            self.assertEqual(clock.return_value, 0)
            return {"state": "failed", "error": {"code": "not_ready"}}

        self.live._invoke.side_effect = delayed
        with patch("runner.live.time.monotonic", return_value=0) as clock, \
                self.assertRaisesRegex(RuntimeError, "not_ready"):
            self.live._replace(self.live.backup)
        self.live._invoke.side_effect = self.host
        self.live.close()
        self.assertEqual(self.loads, ["first", "original"])

    def test_invalid_load_result_does_not_repin_or_retry(self):
        self.live.load({"SaveName": "first"})
        self.live._invoke.reset_mock()
        self.live._invoke.side_effect = [_reply({"tableId": 42})]
        with self.assertRaisesRegex(RuntimeError, "no valid table ID"):
            self.live._replace(self.live.backup)
        with self.assertRaisesRegex(RuntimeError, "no valid table ID"):
            self.live.close()
        self.live._invoke.assert_called_once()
        self.assertEqual(self.live._table, "first")

    def test_stale_table_is_never_replaced_on_close(self):
        self.live.load({"SaveName": "first"})
        self.table = "someone-else"
        with self.assertRaisesRegex(RuntimeError, "table changed"):
            self.live.close()
        self.assertEqual(self.loads, ["first"])
        self.assertTrue(self.live.backup.is_file())

    def test_failed_wait_still_restores_the_accepted_save(self):
        def interrupted(args, stdin=None):
            if args[:2] == ["wait", "table-changed"] and self.table == "first":
                raise TimeoutError("wait expired")
            return self.host(args, stdin)
        self.live._invoke.side_effect = interrupted
        with self.assertRaises(TimeoutError):
            self.live.load({"SaveName": "first"})
        self.live.close()
        self.assertEqual(self.loads, ["first", "original"])

    def test_close_retries_only_the_wait_after_restore_was_accepted(self):
        self.live.load({"SaveName": "first"})
        waits = []

        def delayed(args, stdin=None):
            if args[:2] == ["wait", "table-changed"]:
                waits.append(args[3])
                if len(waits) == 1:
                    raise TimeoutError("restore wait expired")
            return self.host(args, stdin)

        self.live._invoke.side_effect = delayed
        with self.assertRaisesRegex(RuntimeError, "restore wait expired.*Recovery save"):
            self.live.close()
        with self.assertRaisesRegex(RuntimeError, "unconfirmed"):
            self.live.load({"SaveName": "second"})
        self.live.close()
        self.live.close()
        self.assertEqual(waits, ["first", "first"])
        self.assertEqual(self.loads, ["first", "original"])
        self.assertEqual(list(self.live.saves.iterdir()), [self.live.backup])

    def test_restore_retry_rejects_an_unrelated_table(self):
        self.live.load({"SaveName": "first"})
        timeout = TimeoutError("wait expired")
        with patch.object(self.live, "_wait_for_table", side_effect=timeout), \
                self.assertRaisesRegex(RuntimeError, "wait expired"):
            self.live.close()
        self.table = "someone-else"
        with self.assertRaisesRegex(RuntimeError, "changed tables.*Recovery save"):
            self.live.close()
        self.assertEqual(self.loads, ["first", "original"])
        self.assertTrue(self.live.backup.is_file())

    def test_recover_by_polling_after_losing_the_load_response(self):
        polls = []
        request = None

        def delayed(args, stdin=None):
            nonlocal request
            if args[2:5] == ["--no-wait", "saves", "load"] and self.table == "original":
                request = args
                return {"state": "queued", "operationId": "loading", "instanceId": "client"}
            if args[0] == "poll":
                polls.append(args[1])
                if len(polls) == 1:
                    raise TimeoutError("lost response")
                return self.host(request)
            return self.host(args, stdin)

        self.live._invoke.side_effect = delayed
        with patch("runner.live.time.sleep"):
            with self.assertRaises(TimeoutError):
                self.live.load({"SaveName": "first"})
            with self.assertRaisesRegex(RuntimeError, "unconfirmed"):
                self.live.load({"SaveName": "second"})
            self.live.close()
        self.assertEqual(polls, ["loading", "loading"])
        self.assertEqual(self.loads, ["first", "original"])
        self.assertEqual(list(self.live.saves.iterdir()), [self.live.backup])

    def test_unacknowledged_load_reports_recovery_and_never_guesses_table(self):
        def disconnected(args, stdin=None):
            result = self.host(args, stdin)
            if "--no-wait" in args:
                raise TimeoutError("client timed out")
            return result
        self.live._invoke.side_effect = disconnected
        with self.assertRaises(TimeoutError):
            self.live.load({"SaveName": "first"})
        with self.assertRaisesRegex(RuntimeError, "Cannot identify.*Recovery save at"):
            self.live.close()
        self.assertEqual(self.loads, ["first"])
        self.assertTrue(self.live.backup.exists())

    def test_unrelated_load_during_wait_is_never_claimed(self):
        def competing(args, stdin=None):
            if args[:2] == ["wait", "table-changed"]:
                self.table = "someone-else"
            return self.host(args, stdin)
        self.live._invoke.side_effect = competing
        with self.assertRaisesRegex(RuntimeError, "changed tables"):
            self.live.load({"SaveName": "first"})
        with self.assertRaisesRegex(RuntimeError, "Recovery save at"):
            self.live.close()
        self.assertEqual(self.loads, ["first"])

    def test_nonhosts_cannot_overwrite_the_table(self):
        self.live._invoke.side_effect = [_reply(dict(ready=True, tableId=self.table, creatorAvailable=False))]
        with self.assertRaisesRegex(RuntimeError, "hosted"):
            self.live.load({"SaveName": "first"})
        self.live._invoke.assert_called_once_with(["status"], None)

    def test_errors_on_load_and_in_callbacks(self):
        with patch.object(self.live, "_check", side_effect=RuntimeError("onLoad")), \
                self.assertRaisesRegex(RuntimeError, "onLoad"):
            self.live.load({"SaveName": "first"})
        self.live.close()
        self.assertEqual(self.loads, ["first", "original"])
        failure = {"type": "lua.error", "data": {"message": "delayed error"}}
        self.live._invoke.side_effect = [_reply(dict(events=[failure], nextCursor=43, latestCursor=43))]
        with self.assertRaisesRegex(RuntimeError, "delayed error"):
            self.live.advance(0)

    def test_reads_later_event_pages_even_when_the_first_page_is_filtered_out(self):
        self.live._events = 41
        failure = {"type": "lua.error", "data": {"message": "second page"}}
        self.live._invoke.side_effect = [
            _reply(dict(events=[], gap=False, nextCursor=42, latestCursor=43)),
            _reply(dict(events=[failure], gap=False, nextCursor=43, latestCursor=44)),
        ]
        with self.assertRaisesRegex(RuntimeError, "second page"):
            self.live.advance(0)
        self.assertEqual(self.live._invoke.call_args.args[0][:3], ["events", "--after", "42"])

    def test_cli_timeout_polls_original_operation(self):
        self.live._invoke.side_effect = [
            {"instanceId": "client", "operationId": "action", "error": {"code": "wait_timeout"}},
            {"instanceId": "client", "operationId": "action", "state": "running"},
            _reply({"value": True}),
        ]
        with patch("runner.live.time.sleep"):
            result = self.live._command("player", "flip", "abc123", "--only")
        self.assertTrue(result["value"])
        self.live._invoke.assert_called_with(["poll", "action", "--instance", "client"])

    def test_timeout_without_ids_preserves_error(self):
        self.live._invoke.side_effect = [{"error": {"code": "wait_timeout"}}]
        with self.assertRaisesRegex(RuntimeError, "omitted.*wait_timeout"):
            self.live._command("status")

    def test_asset_loading_keeps_table_pin_during_actions_and_restoration(self):
        self.live._table = self.table
        self.live._invoke.side_effect = [
            {"state": "failed", "error": {"code": "not_ready"}},
            _reply({}),
            _reply({"value": "draft"}),
            _reply({"phase": "loading"}),
            _reply({}),
            self.host(["status"], None),
        ]
        result = self.live._command("lua", "run", "--stdin", stdin="return stage")
        self.assertEqual(result["value"], "draft")
        self.live._host()
        commands = [call.args[0] for call in self.live._invoke.call_args_list]
        self.assertTrue(all(c[:2] == ["--expect-table", self.table] for c in commands))
        self.assertEqual([c[2] for c in commands], ["lua", "wait", "lua", "status", "wait", "status"])

    def test_decode_live_lua_values(self):
        row = {"luaType": "table", "entries": [{"key": 2, "value": False}, {"key": 1, "value": "a"}]}
        result = [{"luaType": "table", "entries": [{"key": "row", "value": row}]}, None]
        self.assertEqual(_value(result), [{"row": ["a", False]}, None])

    def player_session(self, *holds):
        self.live.load({"SaveName": "counter"})
        self.addCleanup(self.live.close)
        states = iter(holds)
        commands = []

        def replay(args, stdin=None):
            if args[2:3] != ["player"]:
                return self.host(args, stdin)
            self.assertEqual(args[:2], ["--expect-table", self.table])
            if args[3] == "state":
                return _reply(dict(color="White", held=next(states)))
            commands.append(args[3:])
            return _reply({})

        self.live._invoke.side_effect = replay
        return commands

    def test_unsupported_drag_fails_before_pickup(self):
        table = Mock(engine="tts")
        player = Actor(table, "White", "Sam", "s", True)
        with self.assertRaisesRegex(RuntimeError, "in place"):
            player.drag(Mock(guid="abc123"), [1, 2, 3])
        table.perform.assert_not_called()

    def test_gestures_never_retry_on_a_possibly_different_seat(self):
        self.live._table = self.table
        self.live._invoke.side_effect = [
            _reply(dict(color="White", held=[])),
            {"state": "failed", "error": {"code": "not_ready"}},
        ]
        with self.assertRaisesRegex(RuntimeError, "not_ready"):
            self.live.perform("White", "pick_up", "abc123", None)
        self.assertEqual(self.live._invoke.call_count, 2)

    def test_release_in_place_only_drops_the_piece_grabbed_by_the_scenario(self):
        commands = self.player_session([], ["abc123"], [{"guid": "abc123"}], [])
        self.assertTrue(self.live.perform("White", "pick_up", "abc123", None))
        self.assertTrue(self.live.perform("White", "drop", None, None))
        with self.assertRaisesRegex(RuntimeError, "no piece"):
            self.live.perform("White", "drop", None, None)
        self.assertEqual(commands, [["grab", "abc123", "--only"], ["drop", "abc123"]])

    def test_no_grab_for_another_seat_or_an_occupied_hand(self):
        commands = self.player_session([], ["abc123"])
        with self.assertRaisesRegex(RuntimeError, "cannot act as Blue"):
            self.live.perform("Blue", "pick_up", "abc123", None)
        with self.assertRaisesRegex(RuntimeError, "already holding"):
            self.live.perform("White", "pick_up", "abc123", None)
        with self.assertRaisesRegex(RuntimeError, "no piece"):
            self.live.perform("White", "drop", None, None)
        self.assertEqual(commands, [])

    def test_grab_without_a_held_object_does_not_authorize_drop(self):
        commands = self.player_session([], [])
        self.assertFalse(self.live.perform("White", "pick_up", "abc123", None))
        with self.assertRaisesRegex(RuntimeError, "no piece"):
            self.live.perform("White", "drop", None, None)
        self.assertEqual(commands, [["grab", "abc123", "--only"]])

    def test_replaced_piece_never_gets_dropped(self):
        commands = self.player_session([], ["abc123"], ["aaa222"])
        self.live.perform("White", "pick_up", "abc123", None)
        with self.assertRaisesRegex(RuntimeError, "no longer holding"):
            self.live.perform("White", "drop", None, None)
        self.assertEqual(commands, [["grab", "abc123", "--only"]])

    def test_new_table_forgets_the_grab_even_if_the_guid_matches(self):
        commands = self.player_session([], ["abc123"])
        self.live.perform("White", "pick_up", "abc123", None)
        self.live.load({"SaveName": "second"})
        with self.assertRaisesRegex(RuntimeError, "no piece"):
            self.live.perform("White", "drop", None, None)
        self.assertEqual(commands, [["grab", "abc123", "--only"]])
