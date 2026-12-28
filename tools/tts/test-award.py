"""Exercise the compiled hammer and native hand transfers in the offline table."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


FIXTURE = """
local role = "dz:supply:treachery"
calls, hands = {}, {White={}, Red={}}
for color, hand in pairs(hands) do
    Player[color].seated = true
    Player[color].getHandCount = function() return 1 end
    Player[color].getHandObjects = function() return hand end
end
function receive(object, color)
    table.insert(hands[color], object)
    Decks.handChange({type="Hand"}, object, play)
end
function card(x, tag)
    local o = spawnObjectData({data={Name="CardCustom", GMNotes=tag or role,
        Transform={posX=x,posY=1,posZ=0,rotZ=180}}})
    o.deal = function(n, color)
        assert(n == 1 and o.is_face_down)
        table.insert(calls, {object=o, color=color})
        if stall then return end
        o.setPosition({30,2,20})
        Decks.drop(o, play, color)
        Wait.frames(function() receive(o, color) end, 16)
    end
    return o
end
function pair()
    local deck = spawnObjectData({data={Name="Deck", ContainedObjects={{GMNotes=role},{GMNotes=role}},
        Transform={posX=-19.92,posY=1,posZ=0,rotZ=180}}})
    deck.takeObject = function(opts)
        deck.destruct()
        second, last = card(opts.position[1]), card(-19.92)
        Wait.frames(function() opts.callback_function(second) end, 3)
    end
    return deck
end
function hammer(color, frames)
    Decks.rotate(find("dz:bidder:coin"), 180, 0, play, 0, 0, color)
    flush(frames)
end
function win(color)
    local other = color == "White" and "Red" or "White"
    local before = #calls
    if play.bidder.turn ~= (color == "White" and 1 or 2) then hammer(other) end
    Decks.number(find("dz:bidder:coin"), color, 3, play)
    hammer(color)
    if play.bidder.turn then hammer(other) end
    assert(not play.bidder.turn and play.bidder.amount == 3 and #calls == before)
end
lot = card(-17.52)
"""


class AwardTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = save["LuaScript"] + """
            seats = {"White", "Red"}
            state.play = saved and JSON.decode(saved) or {
                count=2, storm=5, phaseStep=0, phases={{id="bidding"}},
                tanks={{seat=1,name="Amber"},{seat=2,name="Blue"}},
                auction={limits={White=2,Red=3}}
            }
            return Decks, state.play
        """

    def setUp(self):
        self.new_table()

    def new_table(self):
        lua = LuaRuntime()
        self.game = lua.globals()
        self.game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        self.game.encode = lambda value: json.dumps(to_python(value))
        self.execute = lua.execute
        self.execute(TABLE)
        self.execute(FIXTURE)
        self.start()

    def start(self):
        self.game.Decks, self.game.play = self.execute(self.script)
        self.game.Decks.start(self.game.play)
        self.game.flush()

    def reload(self):
        self.game.saved = self.game.onSave()
        self.game.discardCallbacks()
        self.start()

    def test_winner_takes_one_card_at_a_time(self):
        self.execute("""
            waiting = pair()
            win("White")
            hammer("Red")
            assert(#calls == 0)
            hammer("White", 0)
            hammer("White", 12)
            assert(#calls == 1 and not waiting.isDestroyed() and Decks.dealing())
            flush()
            assert(hands.White[1] == lot and play.bidder.lot == second.getGUID())
            win("Red")
            hammer("Red")
            assert(hands.Red[1] == second and play.bidder.lot == last.getGUID())
            win("White")
            hammer("White")
            hammer("White")
            assert(#calls == 3 and hands.White[2] == last and not play.auction.current)
        """)

    def test_reload_before_and_during_delivery(self):
        self.execute('waiting = card(-19.92) win("Red")')
        self.reload()
        self.execute("""
            hammer("White")
            assert(#calls == 0)
            Player.Red.seated = false
            hammer("White", 16)
            assert(#calls == 1 and hands.Red[1] == lot and play.auction.award)
        """)
        self.reload()
        self.execute('assert(#calls == 1 and play.bidder.lot == waiting.getGUID() and not Decks.dealing())')

    def test_stalled_deal_never_replays_or_advances(self):
        self.execute('waiting = card(-19.92) win("White") stall = true hammer("White", 0)')
        self.reload()
        self.execute('assert(#calls == 1 and waiting.getPosition().x == -19.92 and not Decks.dealing())')

    def test_hand_reports_delivery_before_card_leaves_the_well(self):
        self.execute("""
            waiting = card(-19.92)
            win("White")
            lot.deal = function(n, color)
                receive(lot, color)
                Wait.frames(function() lot.setPosition({30,2,20}) end, 16)
            end
            hammer("White", 12)
            assert(Decks.dealing() and waiting.getPosition().x == -19.92)
            flush()
            assert(play.bidder.lot == waiting.getGUID() and not Decks.dealing())
        """)

    def test_slow_departure_keeps_the_waiting_pile_and_explains_how_to_continue(self):
        self.execute("""
            waiting = card(-19.92)
            win("White")
            printToAll = function(text) message = text end
            lot.deal = function(n, color)
                receive(lot, color)
                Wait.frames(function() lot.setPosition({30,2,20}) end, 150)
            end
            hammer("White")
            assert(hands.White[1] == lot and not Decks.dealing())
            assert(waiting.getPosition().x == -19.92 and message:find("flip the bidding coin"))
        """)

    def test_waiting_cards_locked_during_delivery(self):
        self.execute("""
            waiting = pair()
            win("White")
            printToAll = function(text) message = text end
            hammer("White", 1)
            waiting.setLock(true)
            flush()
            assert(hands.White[1] == lot and not Decks.dealing())
            assert(not waiting.isDestroyed() and message:find("flip the bidding coin"))
        """)

    def test_host_can_restart_a_won_lot(self):
        self.execute("""
            win("White")
            local crest = spawnObjectData({data={GMNotes="dz:faction:2",
                Transform={posX=20,posY=1,posZ=12}}})
            local hammer = find("dz:bidder:coin")
            hammer.setPosition({20,2,12})
            Decks.drop(hammer, play, "White")
            flush()
            assert(play.bidder.turn == 2 and play.bidder.amount == 0 and #calls == 0)
        """)

    def test_refusals(self):
        for setup in (
            'hammer("White") hammer("Red")',
            'win("White") lot.destruct() card(-17.52)',
            'win("White") card(-17.52)',
            'win("White") card(-19.92)',
            'win("White") lot.is_face_down = false',
            'win("White") lot.held_by_color = "White"',
            'win("White") lot.setLock(true)',
            'win("White") waiting.data.GMNotes = "dz:traitor"',
            'win("White") Player.White.getHandCount = function() return 0 end',
            'win("White") receive(card(30), "White") receive(card(30), "White")',
        ):
            with self.subTest(setup=setup):
                self.new_table()
                self.execute('waiting = card(-19.92) ' + setup)
                self.execute('hammer("White") assert(#calls == 0 and waiting.getPosition().x == -19.92)')

    def test_manual_take_and_changed_waiting_pile(self):
        self.execute("""
            waiting = card(-19.92)
            win("White")
            lot.setPosition({30,1,20})
            Decks.drop(lot, play, "White")
            flush()
            assert(#calls == 0 and play.bidder.lot == waiting.getGUID())
            nextLot = card(-19.92)
            win("Red")
            hammer("Red", 1)
            nextLot.destruct()
            replacement = card(-19.92)
            flush()
            assert(#calls == 1 and hands.Red[1] == waiting and replacement.getPosition().x == -19.92)
        """)


if __name__ == "__main__":
    unittest.main()
