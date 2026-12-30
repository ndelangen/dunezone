"""Exercise the opening storm's private number stepper in the compiled TTS save."""

import json
import subprocess
import unittest
from pathlib import Path
from xml.etree import ElementTree

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


FIXTURE = """
seats = {"White", "Red", "Orange", "Blue"}
play = {count = #seats, storm = 0, ring = {0, 17, 1, 8}, opening = {index = 5}}
descriptions, messages, holds, distances = {}, {}, {}, {}
finished, markerReady, panelXml = 0, true, ""
UI.setXml = function(xml) panelXml, updatedValues = xml, {} end
updatedValues = {}
UI.setValue = function(id, text) updatedValues[id] = tostring(text) end
Player.Grey = {seated = false, color = "Grey"}
for _, color in ipairs({"White", "Red", "Orange", "Blue", "Grey"}) do
    local player = Player[color]
    player.seated = color ~= "Grey"
    player.steam_id = "account-" .. color
    player.showInputDialog = function() error("Expected a number stepper") end
end
printToColor = function(message, color)
    table.insert(messages, {message = message, color = color})
end
printToAll = function(message)
    table.insert(messages, {message = message, color = "all"})
end
medal = {
    isDestroyed = function() return false end,
    setLock = function(value) medal.locked = value end,
    setDescription = function(value) table.insert(descriptions, value) end
}
Storm.hold = function(_, value) table.insert(holds, value) end
Storm.spin = function(game, distance, done)
    if not markerReady then return false end
    table.insert(distances, distance)
    game.storm = (game.storm - distance) % 18
    landed = done
    return true
end
function start()
    state.play = play
    FirstStorm.start(play, medal, function()
        finished = finished + 1
        play.opening.index = play.opening.index + 1
    end)
end
function reopen(color) FirstStorm.again(play, color) end
function changed() FirstStorm.changed(play) end
"""


class FirstStormTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = save["LuaScript"] + "\n" + FIXTURE

    def setUp(self):
        self.lua = LuaRuntime()
        self.lua.globals().decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.lua.execute(TABLE)
        self.lua.execute(self.script)
        self.game = self.lua.globals()

    def panels(self):
        panels = ElementTree.fromstring("<UI>" + self.game.panelXml + "</UI>")
        for element_id, text in self.game.updatedValues.items():
            elements = panels.findall(f".//*[@id='{element_id}']")
            self.assertEqual(len(elements), 1, element_id)
            elements[0].text = text
        return panels

    def buttons(self, color):
        pad = self.panels().find(f"Panel[@id='stormPad_{color}']")
        self.assertIsNotNone(pad, color)
        ids = [button.get("id") for button in pad.iter("Button")]
        return {button_id.rsplit("_", 1)[1]: button_id for button_id in ids}

    def assert_visible_to(self, *colors):
        panels = self.panels()
        self.assertCountEqual([pad.get("id") for pad in panels], [f"stormPad_{color}" for color in colors])
        self.assertEqual(panels.findall(".//InputField"), [])
        for color in colors:
            pad = panels.find(f"Panel[@id='stormPad_{color}']")
            self.assertEqual(pad.get("visibility"), color)
            self.assertEqual(len(pad.findall(".//Button")), 4)
            self.assertEqual(set(self.buttons(color)), {"minus", "plus", "random", "confirm"})
            for button in pad.iter("Button"):
                self.assertEqual(button.get("onClick"), "chooseStormNumber")
                self.assertRegex(button.get("id"), rf"^storm_\d+_{color}_[a-z]+$")
            values = [item.get("id") for item in pad.iter("Text") if (item.get("id") or "").startswith("stormValue_")]
            self.assertEqual(values, [f"stormValue_{color}"])

    def draft(self, color):
        value = self.panels().find(f".//Text[@id='stormValue_{color}']")
        return int(value.text or value.get("text"))

    def adjust(self, color, number):
        difference = number - self.draft(color)
        button = self.buttons(color)["plus" if difference > 0 else "minus"]
        for _ in range(abs(difference)):
            self.click(color, button)
        self.assertEqual(self.draft(color), number)

    def choose(self, color, number):
        self.adjust(color, number)
        self.click(color, self.buttons(color)["confirm"])

    def click(self, color, button_id):
        self.game.chooseStormNumber(self.game.Player[color], "", button_id)

    def test_sector_zero_tie_prefers_the_next_crest_counterclockwise(self):
        game = self.game
        game.start()
        self.assert_visible_to("White", "Red")
        game.Player.White.seated = False
        game.changed()
        game.flush()
        self.assert_visible_to("Red", "Orange")

    def assert_one_spin(self, first, second):
        game = self.game
        game.start()
        white, red = self.buttons("White"), self.buttons("Red")
        self.choose("White", first)
        self.assert_visible_to("Red")
        self.assertEqual(self.buttons("Red"), red)
        self.click("White", white["plus"])
        self.click("White", white["confirm"])
        self.choose("Red", second)
        self.assertEqual(game.panelXml, "")
        self.click("Red", red["confirm"])
        self.assertEqual(to_python(game.distances), [first + second])
        self.assertTrue(game.play.opening.spinning)
        self.assertEqual(game.finished, 0)
        game.landed()
        game.landed()
        self.assertEqual(game.finished, 1)
        self.assertEqual(to_python(game.holds), [True, False])
        self.assertFalse(game.medal.locked)
        self.assertIsNone(game.play.opening.spinning)

    def test_two_zeroes_spin_once(self):
        self.assert_one_spin(0, 0)

    def test_hotseat_redraws_only_the_outstanding_prompt(self):
        game = self.game
        game.start()
        self.choose("White", 9)
        self.adjust("Red", 15)
        game.panelXml = ""
        game.onPlayerTurn(game.Player.Red, game.Player.White)
        game.flush(2)
        self.assert_visible_to("Red")
        self.assertEqual(self.draft("Red"), 15)

    def test_deleting_the_medallion_does_not_strand_a_spin(self):
        game = self.game
        game.start()
        self.choose("White", 8)
        self.choose("Red", 13)
        self.lua.execute("medal.isDestroyed = function() return true end")
        game.landed()
        self.assertEqual(game.finished, 1)
        self.assertIsNone(game.play.opening.spinning)
        self.assertEqual(to_python(game.holds), [True, False])

    def test_prompts_outlive_a_deleted_medallion_while_waiting_for_the_marker(self):
        game = self.game
        game.start()
        self.choose("White", 11)
        game.markerReady = False
        self.lua.execute("""
            medal.isDestroyed = function() return true end
            medal.setDescription = function() error("Deleted medallion") end
        """)
        self.choose("Red", 8)
        self.assertEqual(game.panelXml, "")
        game.markerReady = True
        game.flush(15)
        self.assertEqual(to_python(game.distances), [19])
        game.landed()
        self.assertEqual(game.finished, 1)
        self.assertEqual(to_python(game.holds), [True, False])

    def test_two_twenties_spin_once(self):
        self.assert_one_spin(20, 20)

    def test_confirm_submits_the_number_each_player_sees(self):
        game = self.game
        for number in range(21):
            with self.subTest(number=number):
                game.play.storm = 0  # Keep the same two players nearest on every run.
                game.start()
                self.choose("White", number)
                self.choose("Red", 0)
                self.assertEqual(game.distances[number + 1], number)
                game.landed()
        self.assertEqual(game.finished, 21)

    def test_drafts_start_at_ten_and_clamp_at_the_limits(self):
        game = self.game
        game.start()
        self.assertEqual((self.draft("White"), self.draft("Red")), (10, 10))
        self.adjust("White", 0)
        self.adjust("Red", 20)
        white, red = self.buttons("White"), self.buttons("Red")
        self.click("White", white["minus"])
        self.click("Red", red["plus"])
        self.assertEqual((self.draft("White"), self.draft("Red")), (0, 20))
        self.assertEqual(len(game.distances), 0)
        self.click("Red", red["confirm"])
        self.assertEqual(self.draft("White"), 0)
        self.click("White", white["confirm"])
        self.assertEqual(to_python(game.distances), [20])

    def test_random_submits_immediately_and_leaves_the_other_draft_alone(self):
        game = self.game
        game.start()
        self.lua.execute("""
            local rolls = {0, 20}
            math.random = function(low, high)
                assert(low == 0 and high == 20)
                return assert(table.remove(rolls, 1))
            end
        """)
        white, red = self.buttons("White"), self.buttons("Red")
        self.adjust("White", 19)
        self.adjust("Red", 14)
        self.click("White", white["random"])
        self.assert_visible_to("Red")
        self.assertEqual(self.draft("Red"), 14)
        self.assertEqual(len(game.distances), 0)
        self.click("White", white["random"])
        self.click("White", white["confirm"])
        self.click("Red", red["random"])
        self.assertEqual(game.panelXml, "")
        self.assertEqual(to_python(game.distances), [20])

    def test_unlisted_button_ids_cannot_submit_a_choice(self):
        game = self.game
        game.start()
        self.choose("Red", 2)
        prefix = self.buttons("White")["confirm"].rsplit("_", 1)[0] + "_"
        for invalid in ("", "0", "10", "20", "confirm_again", "word"):
            self.click("White", prefix + invalid)
            self.assert_visible_to("White")
            self.assertEqual(len(game.distances), 0)
        self.choose("White", 20)
        self.assertEqual(to_python(game.distances), [22])

    def assert_buttons_ignored(self, actor, owner, drafts):
        for button in self.buttons(owner).values():
            self.click(actor, button)
            self.assert_visible_to("White", "Red")
            self.assertEqual((self.draft("White"), self.draft("Red")), drafts)

    def test_each_player_can_only_use_their_own_panel(self):
        game = self.game
        game.start()
        self.adjust("White", 3)
        self.adjust("Red", 14)
        for actor, owner in (("White", "Red"), ("Red", "White")):
            self.assert_buttons_ignored(actor, owner, (3, 14))
        self.click("White", self.buttons("White")["confirm"])
        self.assert_visible_to("Red")
        self.click("White", self.buttons("Red")["confirm"])
        self.assertEqual(len(game.distances), 0)
        self.click("Red", self.buttons("Red")["confirm"])
        self.assertEqual(to_python(game.distances), [17])

    def assert_private_draft(self, owner, number):
        for pad in self.panels():
            if any(str(number) in (text.text or "") for text in pad.iter("Text")):
                self.assertEqual(pad.get("visibility"), owner)

    def test_only_selected_players_can_choose_and_answers_stay_private(self):
        game = self.game
        game.start()
        save = to_python(game.play)
        game.reopen("Grey")
        game.reopen("Orange")
        for color in ("Grey", "Orange", "Blue"):
            self.assert_buttons_ignored(color, "White", (10, 10))
        self.adjust("White", 13)
        self.assertEqual(to_python(game.play), save)
        self.assert_visible_to("White", "Red")
        self.assert_private_draft("White", 13)
        self.click("White", self.buttons("White")["confirm"])
        self.assertEqual(to_python(game.play), save)
        self.assert_visible_to("Red")
        self.assertEqual(self.draft("Red"), 10)
        self.choose("Red", 16)
        self.assertEqual(to_python(game.distances), [29])
        for text in list(game.descriptions.values()) + [msg.message for msg in game.messages.values()]:
            self.assertNotRegex(text, r"\b(13|16|29)\b")
        self.assertEqual(to_python(game.play.opening), {"index": 5, "spinning": True})

    def test_reopening_keeps_the_same_buttons_for_the_remaining_player(self):
        game = self.game
        game.start()
        buttons = self.buttons("Red")
        self.adjust("Red", 1)
        self.choose("White", 11)
        game.reopen("Red")
        self.assert_visible_to("Red")
        self.assertEqual(self.buttons("Red"), buttons)
        self.assertEqual(self.draft("Red"), 1)
        self.click("Red", buttons["confirm"])
        self.assertEqual(to_python(game.distances), [12])

    def test_two_players_exchanging_sectors_keep_their_choices(self):
        game = self.game
        game.start()
        buttons = self.buttons("Red")
        self.adjust("Red", 14)
        self.choose("White", 2)
        game.play.ring[1], game.play.ring[2] = game.play.ring[2], game.play.ring[1]
        game.changed()
        game.flush(2)
        self.assert_visible_to("Red")
        self.assertEqual(self.buttons("Red"), buttons)
        self.assertEqual(self.draft("Red"), 14)
        self.click("Red", buttons["confirm"])
        self.assertEqual(to_python(game.distances), [16])

    def test_both_confirmations_count_if_their_crests_just_swapped(self):
        game = self.game
        game.start()
        self.adjust("Red", 14)
        self.choose("White", 2)
        game.play.ring[1], game.play.ring[2] = game.play.ring[2], game.play.ring[1]
        game.changed()
        self.click("Red", self.buttons("Red")["confirm"])
        game.flush(2)
        self.assertEqual(to_python(game.distances), [16])
        self.assertEqual(game.panelXml, "")

    def test_new_occupant_invalidates_old_buttons_and_answers(self):
        game = self.game
        game.start()
        previous = {color: self.buttons(color) for color in ("White", "Red")}
        self.choose("White", 19)
        game.changed()
        game.Player.White.steam_id = "replacement"
        game.flush(2)
        self.assert_visible_to("White", "Red")
        for color, buttons in previous.items():
            self.assertTrue(set(self.buttons(color).values()).isdisjoint(buttons.values()))
            self.click(color, buttons["confirm"])
        self.assertEqual(len(game.distances), 0)
        self.choose("Red", 3)
        self.assertEqual(len(game.distances), 0)
        self.choose("White", 4)
        self.assertEqual(to_python(game.distances), [7])

    def test_disconnect_before_roster_refresh_discards_the_first_answer(self):
        game = self.game
        game.start()
        self.choose("White", 17)
        game.changed()
        game.Player.White.seated = False
        self.click("Red", self.buttons("Red")["confirm"])
        self.assertEqual(len(game.distances), 0)
        game.flush(2)
        self.choose("Red", 3)
        self.choose("Orange", 6)
        self.assertEqual(to_python(game.distances), [9])

    def test_disconnect_rejects_an_in_flight_confirmation_on_the_old_roster(self):
        game = self.game
        game.start()
        self.choose("White", 17)
        self.adjust("Red", 2)
        confirm = self.buttons("Red")["confirm"]
        game.onPlayerDisconnect(game.Player.White)
        self.click("Red", confirm)
        self.assertEqual(len(game.distances), 0)
        self.assertFalse(game.panelXml)
        game.Player.White.seated = False
        game.flush(2)
        self.assert_visible_to("Red", "Orange")
        self.click("Red", confirm)
        self.choose("Red", 3)
        self.choose("Orange", 6)
        self.assertEqual(to_python(game.distances), [9])

    def test_anonymous_replacement_cannot_inherit_a_pending_spin(self):
        game = self.game
        game.Player.Red.steam_id = "0"
        game.markerReady = False
        game.start()
        self.choose("White", 11)
        self.choose("Red", 7)
        game.onPlayerDisconnect(game.Player.Red)
        game.onPlayerChangeColor("Red")
        game.markerReady = True
        game.flush(15)
        self.assertEqual(len(game.distances), 0)
        self.assert_visible_to("White", "Red")
        self.assertEqual((self.draft("White"), self.draft("Red")), (10, 10))

    def test_another_disconnect_preserves_answers_and_a_started_spin(self):
        game = self.game
        game.start()
        self.choose("White", 8)
        game.onPlayerDisconnect(game.Player.Blue)
        game.flush(2)
        self.assert_visible_to("Red")
        self.choose("Red", 3)
        game.onPlayerDisconnect(game.Player.White)
        game.flush(2)
        game.landed()
        self.assertEqual(to_python(game.distances), [11])
        self.assertEqual(game.finished, 1)

    def test_marker_retry_rechecks_who_owns_the_nearest_crests(self):
        game = self.game
        game.markerReady = False
        game.start()
        self.choose("White", 13)
        self.choose("Red", 14)
        self.assertEqual(len(game.distances), 0)
        self.assertIsNone(game.play.opening.spinning)
        game.flush(14)
        game.changed()
        game.Player.Red.steam_id = "new-red"
        game.markerReady = True
        game.flush(1)
        self.assertEqual(len(game.distances), 0)
        game.flush(1)
        self.choose("White", 3)
        self.choose("Red", 4)
        self.assertEqual(to_python(game.distances), [7])

    def test_waits_for_two_factions_and_ignores_spectators(self):
        game = self.game
        for color in ("Red", "Orange", "Blue"):
            game.Player[color].seated = False
        game.start()
        game.reopen("Grey")
        self.assertEqual(game.panelXml, "")
        self.assertEqual(len(game.distances), 0)
        game.Player.Blue.seated = True
        game.changed()
        game.flush(2)
        self.assert_visible_to("White", "Blue")

    def test_reload_during_spin_finishes_once_at_the_saved_sector(self):
        game = self.game
        game.start()
        self.choose("White", 7)
        self.choose("Red", 2)
        saved = to_python(game.play)
        self.assertEqual(saved["storm"], 9)
        self.assertTrue(saved["opening"]["spinning"])
        self.lua.execute(self.script)
        game.play = self.lua.table_from(saved, recursive=True)
        game.start()
        self.assertEqual(game.panelXml, "")
        self.assertEqual(len(game.distances), 0)
        self.assertEqual(game.finished, 1)
        self.assertEqual(game.play.storm, 9)
        self.assertIsNone(game.play.opening.spinning)
        self.assertEqual(to_python(game.holds), [True, False])


if __name__ == "__main__":
    unittest.main()
