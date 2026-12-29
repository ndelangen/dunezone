"""Drive the compiled TTS prompts through delayed UI callbacks."""

import json
import subprocess
import unittest
from importlib import import_module
from pathlib import Path
from xml.etree import ElementTree

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


FIXTURE = import_module("test-first-storm").FIXTURE + """
-- The shared harness advances Wait.time and Wait.frames at 60 fps. TTS can
-- take several frames to finish loading an XML panel and its image assets.
function Wait.condition(done, ready)
    if ready() then return done() end
    Wait.frames(function() Wait.condition(done, ready) end, 1)
end
UI.loading = false
mounts, shown, hidden, attributes = 0, {}, {}, {}
local replace = UI.setXml
UI.getXml = function() return panelXml end
UI.setXml = function(xml, assets)
    mounts = mounts + 1
    if assets then uiAssets = assets end
    replace(xml)
end
local function check(id)
    assert(not UI.loading, "UI still loading")
    assert(panelXml:find('id="' .. id .. '"', 1, true), "No such panel " .. id)
end
UI.show = function(id) check(id); table.insert(shown, id) end
UI.hide = function(id) check(id); table.insert(hidden, id) end
UI.setAttribute = function(id, key, value)
    check(id)
    attributes[id] = attributes[id] or {}
    attributes[id][key] = value
end

function bidding()
    play.auction, play.phaseStep = {lotStep=1}, 1
    BidJournal.update(play, {})
end
function history(color, action) BidJournal.click(play, color, action or "bidHistoryOpen") end
function options(color) BidModerator.open(play, color) end
function closeOptions(color, id) BidJournal.takeOption(play, color, id) end
function pay(open)
    local picker = {xml='<Panel id="bidPayment" visibility="Orange" />', assets={{name="crest"}}}
    BidJournal.update(play, {}, open and picker or nil)
end

function predict()
    local token = "/published/faction-tokens/Amber/token.jpg"
    local row = {seat=1, owner="White", id="guess", order=1, turn=1, token=token,
                 front="/published/cards/test/prediction.jpg", back="/published/cards/test/back.jpg"}
    local step = {kind="prediction", seat=1, id="guess", order=1}
    state.play = {
        count=#seats, opening={index=1, steps={step}, ordered=true},
        predictions={rows={row}, roster={
            {name="Amber", owner="White", token=token},
            {name="Blue", owner="Red", token="/published/faction-tokens/Blue/token.jpg"}
        }}
    }
    Prediction.start(state.play)
end
"""


class PromptTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = save["LuaScript"] + "\n" + FIXTURE

    def setUp(self):
        self.lua = LuaRuntime()
        self.game = self.lua.globals()
        self.game.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.lua.execute(TABLE)
        self.lua.execute(self.script)

    def panels(self):
        return {panel.get("id"): panel for panel in ElementTree.fromstring("<UI>" + self.game.panelXml + "</UI>")}

    def click(self, color, action):
        panel, = [pad for pad in self.panels().values() if pad.get("visibility") == color]
        button, = [item for item in panel.iter("Button") if item.get("id").endswith("_" + action)]
        self.game[button.get("onClick")](self.game.Player[color], "", button.get("id"))

    def test_bid_panels_fade_once_and_close_independently(self):
        game = self.game
        game.bidding()
        game.history("White")
        game.flush(1)
        game.options("Red")
        panels = self.panels()
        self.assertNotEqual(panels["bidJournal_White"].get("active"), "false")
        self.assertEqual(panels["bidOptions_Red"].get("active"), "false")
        game.flush(1)
        game.pay(True)
        game.flush(1)
        self.assertEqual(to_python(game.shown), ["bidJournal_White", "bidOptions_Red", "bidPayment"])
        self.assertEqual(game.mounts, 3)
        self.assertEqual(to_python(game.uiAssets), [{"name": "crest"}])
        close, = [button for button in panels["bidOptions_Red"].iter("Button") if button.text == "Close"]
        game.closeOptions("Red", close.get("id"))
        game.history("White", "journal_White_close")
        game.pay(False)
        self.assertEqual(to_python(game.hidden), ["bidOptions_Red", "bidJournal_White", "bidPayment"])
        self.assertEqual(game.mounts, 3)
        self.assertTrue(game.panelXml)
        game.flush(12)
        self.assertEqual(game.panelXml, "")
        self.assertEqual(len(game.uiAssets), 0)

    def test_bid_panels_wait_for_loading_and_leave_the_next_prompt_alone(self):
        game = self.game
        game.bidding()
        game.UI.loading = True
        game.history("White")
        game.options("Red")
        game.pay(True)
        game.flush(3)
        self.assertEqual(len(game.shown), 0)
        panels = self.panels()
        for panel in panels.values():
            self.assertEqual(panel.get("showAnimation"), "FadeIn")
            self.assertEqual(panel.get("hideAnimation"), "FadeOut")
            self.assertEqual(panel.get("active"), "false")
        game.UI.loading = False
        game.flush(2)
        self.assertCountEqual(to_python(game.shown), ["bidJournal_White", "bidOptions_Red", "bidPayment"])
        game.pay(False)
        close, = [button for button in panels["bidOptions_Red"].iter("Button") if button.text == "Close"]
        game.closeOptions("Red", close.get("id"))
        game.history("White", "journal_White_close")
        for name, panel in panels.items():
            duration = float(game.attributes[name].animationDuration)
            self.assertGreater(duration, 0)
            self.assertLess(duration, float(panel.get("animationDuration")))
        game.start()
        game.flush(12)
        self.assertCountEqual(self.panels(), ["stormPad_White", "stormPad_Red"])

    def test_external_xml_survives_pending_bid_entrance_and_exit(self):
        game = self.game
        game.bidding()
        game.history("White")
        other = '<Panel id="other"/>'
        game.UI.setXml(other)
        game.flush(2)
        game.history("White", "journal_White_close")
        self.assertEqual(len(game.shown), 0)
        self.assertEqual(len(game.hidden), 0)
        self.assertEqual(game.panelXml, other)
        game.history("White")
        game.flush(2)
        game.history("White", "journal_White_close")
        self.assertEqual(to_python(game.hidden), ["bidJournal_White"])
        game.UI.setXml(other)
        game.flush(12)
        self.assertEqual(game.panelXml, other)

    def test_prediction_waits_for_art_and_fades_after_the_last_edit(self):
        game = self.game
        game.UI.loading = True
        game.predict()
        pad = self.panels()["predictionPad"]
        self.assertEqual(pad.get("active"), "false")
        self.assertEqual(pad.get("showAnimation"), "Grow")
        game.flush(4)
        self.assertEqual(len(game.shown), 0)
        game.UI.loading = False
        game.flush(1)
        self.assertEqual(to_python(game.shown), ["predictionPad"])
        assets = to_python(game.uiAssets)
        self.click("White", "pick2")
        self.click("White", "plus")
        edited = self.panels()["predictionPad"]
        self.assertNotEqual(edited.get("active"), "false")
        self.assertEqual(edited.get("hideAnimation"), "FadeOut")
        self.assertEqual(to_python(game.uiAssets), assets)
        self.click("White", "confirm")
        self.assertEqual(to_python(game.hidden), ["predictionPad"])
        duration = float(game.attributes.predictionPad.animationDuration)
        self.assertGreater(duration, 0)
        self.assertLess(duration, float(pad.get("animationDuration")))
        game.flush(duration * 60 - 1)
        self.assertTrue(game.panelXml)
        game.flush(12)
        self.assertEqual(game.panelXml, "")
        self.assertEqual(len(game.uiAssets), 0)
        self.assertEqual(to_python(game.shown), ["predictionPad"])

    def test_first_confirmation_keeps_the_other_storm_panel_live(self):
        game = self.game
        game.start()
        game.flush(1)
        self.assertCountEqual(to_python(game.shown), ["stormPad_White", "stormPad_Red"])
        self.click("White", "confirm")
        self.assertEqual(to_python(game.hidden), ["stormPad_White"])
        self.assertEqual(game.mounts, 1)
        self.click("Red", "plus")
        self.assertEqual(game.updatedValues.stormValue_Red, "11")
        self.click("Red", "confirm")
        self.assertEqual(to_python(game.hidden), ["stormPad_White", "stormPad_Red"])
        self.assertEqual(to_python(game.distances), [21])
        self.assertEqual(game.mounts, 1)
        game.flush(12)
        self.assertEqual(game.panelXml, "")

    def test_late_prediction_load_cannot_show_over_the_storm(self):
        game = self.game
        game.UI.loading = True
        game.predict()
        game.flush(2)
        game.start()
        game.UI.loading = False
        game.flush(12)
        self.assertCountEqual(to_python(game.shown), ["stormPad_White", "stormPad_Red"])

    def test_previous_fade_cannot_clear_the_next_players_storm_panel(self):
        game = self.game
        game.predict()
        game.flush(1)
        self.click("White", "pick1")
        self.click("White", "confirm")
        game.start()
        game.flush(1)
        self.click("White", "confirm")
        game.onPlayerTurn(game.Player.Red, game.Player.White)
        game.flush(12)
        self.assertEqual(list(self.panels()), ["stormPad_Red"])
        self.click("Red", "confirm")
        self.assertEqual(to_python(game.distances), [20])

    def test_hotseat_redraw_supersedes_an_unfinished_mount(self):
        game = self.game
        game.start()
        game.flush(1)
        self.click("White", "confirm")
        game.UI.loading = True
        game.onPlayerTurn(game.Player.Red, game.Player.White)
        game.flush(3)
        game.onPlayerTurn(game.Player.White, game.Player.Red)
        game.flush(3)
        self.assertEqual(game.mounts, 3)
        game.UI.loading = False
        game.flush(12)
        self.assertEqual(to_python(game.shown), ["stormPad_White", "stormPad_Red", "stormPad_Red"])
        self.assertEqual(list(self.panels()), ["stormPad_Red"])

    def test_confirmation_during_loading_cannot_reopen_a_submitted_panel(self):
        game = self.game
        game.start()
        game.UI.loading = True
        self.click("White", "confirm")
        game.UI.loading = False
        game.flush(12)
        self.assertEqual(to_python(game.shown), ["stormPad_Red"])
        self.assertEqual(len(game.hidden), 0)
        self.click("Red", "confirm")
        self.assertEqual(to_python(game.distances), [20])

    def test_confirm_before_first_frame_cancels_only_that_players_entrance(self):
        game = self.game
        game.start()
        self.click("Red", "confirm")
        game.flush(1)
        self.assertEqual(to_python(game.hidden), ["stormPad_Red"])
        self.assertEqual(to_python(game.shown), ["stormPad_White"])
        self.assertEqual(game.mounts, 1)
        self.click("White", "confirm")
        self.assertEqual(to_python(game.distances), [20])


if __name__ == "__main__":
    unittest.main()
