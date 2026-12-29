"""Right-click faction crests in the compiled save with two simulated players."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, responses, to_python


MENU = """
local spawn = spawnObjectData
function spawnObjectData(params)
    local o = spawn(params)
    o.clearContextMenu = function() o.menu = {} end
    o.addContextMenuItem = function(name, callback)
        o.menu = o.menu or {}
        assert(not o.menu[name], name)
        o.menu[name] = callback
    end
    return o
end
function resetMessages() messages = {} end
resetMessages()
function printToColor(text, color)
    assert(Player[color].seated)
    if color == unavailable then error("Lost player") end
    messages[#messages+1] = {text, color}
end
broadcastToColor = printToColor
function printToAll(text) messages[#messages+1] = {text, "public"} end
"""


class CrestTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

    def new_vm(self):
        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        fixtures = responses()
        game.fetch = lambda key: json.dumps(fixtures[key])
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE + MENU)
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))
        lua.execute(self.save["LuaScript"])
        return game

    def setUp(self):
        game = self.new_vm()
        picks = [dict(id=letter * 32, seat=i, ready=False) for i, letter in enumerate("ab", 1)]
        game.onLoad(json.dumps(dict(stage="swap", count=2, rule="kiss", picks=picks)))
        game.flush()
        game.Player.Red.seated = True
        game.Player.White.steam_id, game.Player.Red.steam_id = "private-host", "private-guest"
        game.onPlayerChangeColor("Red")
        game.flip(game.find("dz:swap:crest:1"))
        game.rotate(game.find("dz:swap:crest:2"), 0, True, "Red")
        game.flip(game.find("dz:swap:start"))
        game.resetMessages()

    def select(self, label, seat=2, sender="White"):
        token = self.game.find("dz:faction:" + str(seat))
        token.menu[label](sender, token.getPosition(), token)

    def messages(self):
        return [(entry[1], entry[2]) for entry in self.game.messages.values()]

    def chat(self, text, sender="White"):
        return self.game.onChat(text, self.game.Player[sender])

    def assert_discarded(self, sender="White"):
        self.assertIs(self.chat("!whisper private plan", sender), False)
        self.assertFalse(any("private plan" in message for message, _ in self.messages()))
        self.assertIsNone(self.chat("ordinary chat", sender))

    def test_one_private_line_and_no_save_or_chat_leak(self):
        self.select("Whisper")
        self.assertEqual(len(self.messages()), 1)
        notice, color = self.messages()[0]
        self.assertEqual(color, "White")
        self.assertIn("Blue (Red)", notice)
        self.assertIn("!whisper", notice)
        self.assertIn("!cancel", notice)
        self.assertIn("public", notice)
        self.assertIsNone(self.chat("ordinary chat", "Red"))
        self.assertIsNone(self.chat("ordinary chat"))
        self.assertNotIn("private-", self.game.onSave())
        self.assertIs(self.chat("!whisper private-signal"), False)
        self.assertEqual([color for _, color in self.messages()], ["White", "Red", "White"])
        self.assertIn("Amber (White)", self.messages()[1][0])
        self.assertIn("private-signal", self.messages()[1][0])
        self.assertNotIn("!whisper", self.messages()[1][0])
        self.assert_discarded()
        self.assertNotIn("private-", self.game.onSave())

    def test_command_is_private_in_a_fresh_vm_before_and_after_load(self):
        game = self.new_vm()
        game.Player.White.steam_id = "private-host"
        self.assertIs(self.chat("  !WhIsPeR private plan"), False)
        game.onLoad("")
        self.assert_discarded()
        game.flush()
        self.assert_discarded()

    def test_reload_loses_the_recipient_and_requires_a_new_selection(self):
        self.select("Whisper")
        saved = self.game.onSave()
        self.game.discardCallbacks()
        self.lua.execute(self.save["LuaScript"])
        self.game.onLoad(saved)
        self.assert_discarded()
        self.game.flush()
        self.assert_discarded()
        self.assertIn("crest", self.messages()[-1][0])
        self.assertEqual(self.messages()[-1][1], "White")
        self.select("Whisper")
        self.assertIs(self.chat("  !WhIsPeR   Still Mixed Case"), False)
        self.assertIn("Still Mixed Case", self.messages()[-2][0])
        self.assertEqual(self.messages()[-2][1], "Red")

    def test_empty_or_malformed_command_never_posts_and_does_not_consume_the_target(self):
        self.select("Whisper")
        for command in ("!whisper", "!whisper    ", "!whisper:private plan", "!whisperprivate plan"):
            self.assertIs(self.chat(command), False)
        self.assertTrue(all(color == "White" and "private plan" not in text for text, color in self.messages()))
        self.assertIs(self.chat("!whisper final message"), False)
        self.assertIn("final message", self.messages()[-2][0])
        self.assertEqual(self.messages()[-2][1], "Red")

    def test_each_sender_has_their_own_request(self):
        self.select("Whisper")
        self.select("Whisper", 1, "Red")
        self.assertIs(self.chat("!cancel"), False)
        self.assert_discarded()
        self.assertIs(self.chat("!whisper [ff0000]hello\nworld", "Red"), False)
        self.assertIn("hello world", self.messages()[-2][0])
        self.assertNotIn("[ff0000]", self.messages()[-2][0])
        self.assertEqual(self.messages()[-2][1], "White")
        self.assertFalse(any(color == "public" for _, color in self.messages()))

    def test_a_replacement_cannot_receive_an_old_whisper(self):
        self.select("Whisper")
        self.game.Player.Red.steam_id = "private-replacement"
        self.assert_discarded()
        self.assertTrue(all(color == "White" for _, color in self.messages()))

    def test_swapping_colors_does_not_make_a_whisper_public(self):
        game = self.game
        self.select("Whisper")
        game.Player.White.steam_id, game.Player.Red.steam_id = "private-guest", "private-host"
        game.onPlayerChangeColor("Red")
        self.assertIsNone(self.chat("new occupant"))
        self.assert_discarded("Red")

    def test_disconnected_or_empty_target_and_failed_delivery(self):
        game = self.game
        self.select("Whisper")
        game.onPlayerDisconnect(game.Player.Red)
        self.assert_discarded()
        game.Player.Red.seated = False
        self.select("Whisper")
        self.assert_discarded()
        game.Player.Red.seated = True
        self.select("Whisper")
        game.unavailable = "Red"
        self.assert_discarded()
        self.assertIn("unconfirmed", self.messages()[-1][0])
        game.unavailable = None
        self.assert_discarded()
        self.assertTrue(all(color == "White" for _, color in self.messages()))

    def test_errors_in_both_delivery_and_notification_still_suppress_public_chat(self):
        self.select("Whisper")
        self.lua.execute('savedPrint = printToColor; printToColor = function() error("Closed chat") end')
        self.assert_discarded()
        self.lua.execute("printToColor = savedPrint")
        self.assert_discarded()
        self.assertEqual(len(self.messages()), 2)

    def test_delayed_whisper_expires_privately(self):
        self.lua.execute("Time = {time=1}")
        self.select("Whisper")
        self.game.Time.time = 150
        self.assert_discarded()
        self.assertIn("crest", self.messages()[-1][0])

    def test_missing_steam_ids_cannot_route_private_text(self):
        game = self.game
        self.select("Whisper")
        game.Player.White.steam_id = None
        self.assert_discarded()
        self.select("Whisper")
        self.assert_discarded()
        game.Player.White.steam_id = "private-host"
        game.Player.Red.steam_id = "0"
        self.select("Whisper")
        self.assert_discarded()
        self.assertTrue(all(color == "White" for _, color in self.messages()))

    def test_ping_notifies_only_target_and_sender(self):
        self.select("Ping player")
        self.assertEqual([color for _, color in self.messages()], ["Red", "White"])
        self.assertIn("Amber (White)", self.messages()[0][0])
        self.game.resetMessages()
        self.game.Player.Red.seated = False
        self.select("Ping player")
        self.assertEqual([color for _, color in self.messages()], ["White"])

    def test_a_player_without_a_faction_can_arrange_the_tanks(self):
        self.game.Player.Orange.seated = True
        self.select("Arrange the tanks by hand", sender="Orange")
        self.assertTrue(json.loads(self.game.onSave())["manualTanks"])
        self.select("Sort the tanks by faction", 1, "Red")
        self.assertFalse(json.loads(self.game.onSave()).get("manualTanks"))

    def test_alliances_use_stands_after_the_opening_storm(self):
        game = self.game
        white, red = game.find("dz:faction:1"), game.find("dz:faction:2")
        for crest in (white, red):
            self.assertFalse(any("alliance" in label.lower() for label in crest.menu))
        opening = json.loads(game.onSave())["opening"]
        for _ in range(opening["index"], len(opening["steps"])):
            game.turn(game.find("dz:setup:coin"), 15)
        self.assertFalse(any(o.getGMNotes().startswith("dz:alliance:") for o in game.getObjects().values()))
        game.answerStorm()
        game.flush()
        sender, recipient = game.find("dz:alliance:1"), game.find("dz:alliance:2")
        game.dropOn(sender, red, "Orange")
        red.zones[1] = game.find("dz:private")
        game.dropOn(sender, red, "White")
        self.assertFalse(json.loads(game.onSave())["alliances"]["offers"])
        red.zones[1] = None
        game.dropOn(sender, red, "White")
        game.dropOn(sender, red, "White")
        alliance = json.loads(game.onSave())["alliances"]
        self.assertEqual(len(alliance["offers"]), 1)
        self.assertFalse(alliance["pairs"])
        self.assertFalse(any(o.getGMNotes().startswith("dz:pact:") for o in game.getObjects().values()))
        game.dropOn(recipient, white, "Red")
        alliance = json.loads(game.onSave())["alliances"]
        self.assertFalse(alliance["offers"])
        self.assertEqual(len(alliance["pairs"]), 1)
        for piece in (white, red, sender, recipient):
            self.assertFalse(any("alliance" in label.lower() for label in piece.menu))
        game.dropOn(recipient, game.find("dz:alliancePlate:2"), "Red")
        self.assertFalse(json.loads(game.onSave())["alliances"]["pairs"])

    def test_selected_sheet_appears_only_behind_the_readers_shield(self):
        game = self.game
        self.select("Read faction sheet")
        game.flush()
        page = game.find("dz:sheet:shield:1")
        self.assertIn("b" * 32, page.data.CustomPDF.PDFUrl)
        self.assertIn("Red", page.hidden.values())
        self.assertNotIn("White", page.hidden.values())
        self.select("Read faction sheet", 1)
        game.flush()
        self.assertTrue(page.isDestroyed())
        self.assertIn("a" * 32, game.find("dz:sheet:shield:1").data.CustomPDF.PDFUrl)

    def test_payment_help_is_private_and_preserves_a_typed_amount(self):
        game = self.game
        token = game.find("dz:faction:1")
        self.assertIsNone(token.menu["Switch payment or bribe"])
        game.onObjectNumberTyped(token, "White", 2)
        amount = token.xml
        self.assertIn("Pay 2", amount)
        for player in ("White", "Red"):
            game.resetMessages()
            self.select("How to pay and collect", 1, player)
            self.assertEqual(token.xml, amount)
            self.assertEqual([recipient for _, recipient in self.messages()], [player])
            message = self.messages()[0][0]
            self.assertIn("bank", message)
            self.assertIn("Flip to cancel", message)
            self.assertIn("payer's crest", message)
            self.assertIn("in front of the recipient's shield", message)
            self.assertIn("recipient's crest or spice case", message)

    def test_storm_order_follows_the_ring_and_the_menu_survives_reload(self):
        game = self.game
        saved = json.loads(game.onSave())
        saved["storm"] = 0
        for ring, first in (([4, 13], "Blue"), ([17, 13], "Amber")):
            saved["ring"] = ring
            game.discardCallbacks()
            self.lua.execute(self.save["LuaScript"])
            game.onLoad(json.dumps(saved))
            game.flush()
            game.resetMessages()
            self.select("Storm order")
            self.assertIn("1. " + first, self.messages()[-1][0])
        self.select("Bidding and turns")
        self.assertIn("flip", self.messages()[-1][0])
        self.assertTrue(all(color == "White" for _, color in self.messages()))


if __name__ == "__main__":
    unittest.main()
