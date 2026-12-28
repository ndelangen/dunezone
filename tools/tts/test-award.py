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
function win(color, amount)
    amount = amount or 3
    local other = color == "White" and "Red" or "White"
    local before = #calls
    if play.bidder.turn ~= (color == "White" and 1 or 2) then hammer(other) end
    Decks.number(find("dz:bidder:coin"), color, amount, play)
    hammer(color)
    if play.bidder.turn then hammer(other) end
    assert(not play.bidder.turn and play.bidder.amount == amount and #calls == before)
end
function spiceCases(whiteCount)
    local function case(tag, count, x, z)
        local coins = {}
        for i = 1, count do coins[i] = {Name="Custom_Tile", GMNotes="dz:spice"} end
        spawnObjectData({data={Name="Custom_Model_Bag", GMNotes=tag, ContainedObjects=coins,
            Transform={posX=x,posY=1,posZ=z}}})
    end
    for seat, side in ipairs({1, -1}) do
        spawnObjectData({data={Name="Custom_Tile", GMNotes="dz:faction:"..seat,
            Transform={posX=4.67*side,posY=0.74,posZ=-23.4*side}}})
        case("dz:purse:"..seat, seat == 1 and whiteCount or 6, 6.15*side, -28.4*side)
    end
    case("dz:bank", 20, 19.92, 4.5)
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
            return Decks, state.play, Ring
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
        self.game.Decks, self.game.play, self.game.Ring = self.execute(self.script)
        self.game.Decks.start(self.game.play)
        self.game.flush()

    def reload(self):
        self.game.saved = self.game.onSave()
        self.game.discardCallbacks()
        self.start()

    def sale(self, winner="White", funds=9):
        game = self.game
        game.spiceCases(funds)
        game.win(winner)
        self.white = game.find("dz:faction:1")
        self.red = game.find("dz:faction:2")
        self.bank = game.find("dz:bank")
        return game.find("dz:bidder:coin")

    def balances(self, white=9, red=6, bank=20):
        bags = ("dz:purse:1", "dz:purse:2", "dz:bank")
        self.assertEqual(tuple(self.game.find(tag).getQuantity() for tag in bags), (white, red, bank))

    def test_ring_crests_skip_and_rejoin_while_the_hammer_passes_one_turn(self):
        self.execute("""
            spiceCases(9)
            white, red = find("dz:faction:1"), find("dz:faction:2")
            white.highlightOn = function(color) white.highlighted = true white.glow = color end
        """)
        self.reload()
        self.execute("""
            Ring.start(play)
            flush()
            local first, second = white.getPosition(), red.getPosition()
            assert(white.highlighted and not red.highlighted)
            local mint = white.glow
            -- The rotation event arrives before the physical face changes.
            Decks.rotate(white, 180, 0, play, 0, 0, "White")
            assert(play.bidder.turn == 2 and not play.bidder.passed["1"])
            assert(red.highlighted and not white.highlighted)
            white.is_face_down = true
            Decks.rotate(white, 0, 180, play, 0, 0, "White")
            hammer("Red", 1)
            assert(play.bidder.turn == 1 and play.bidder.passed["2"])
            assert(white.highlighted and not red.highlighted and not red.is_face_down)
            white.is_face_down = false
            flush()
            Decks.number(find("dz:bidder:coin"), "White", 4, play)
            assert(white.glow.r > mint.r and not play.bidder.passed["2"])
            Decks.rotate(white, 180, 0, play, 0, 0, "White")
            white.is_face_down = true
            assert(red.highlighted and not white.highlighted and play.bidder.high == 1)
            hammer("Red")
            assert(not play.bidder.turn and play.bidder.high == 1 and play.bidder.amount == 4)
            assert(not white.highlighted and not red.highlighted)
            assert(white.getPosition().z == first.z and red.getPosition().z == second.z)
        """)

    def test_last_challenger_sitting_out_settles_without_a_pass(self):
        self.game.spiceCases(9)
        self.reload()
        self.execute("""
            local white, red = find("dz:faction:1"), find("dz:faction:2")
            Decks.number(find("dz:bidder:coin"), "White", 3, play)
            Decks.rotate(red, 180, 0, play, 0, 0, "Red")
            assert(not play.bidder.turn and play.bidder.high == 1 and not play.bidder.passed["2"])
            assert(not white.highlighted and not red.highlighted and #calls == 0)
        """)

    def test_leaving_bidding_extinguishes_the_active_crest(self):
        self.game.spiceCases(9)
        self.reload()
        self.execute("""
            local white = find("dz:faction:1")
            assert(white.highlighted)
            play.phases[1].id = "storm"
            Decks.phase(play)
            assert(not white.highlighted and not play.bidder)
        """)

    def test_station_titles_and_card_drops_share_the_same_wells(self):
        game = self.game
        game.lot.destruct()
        game.play.phases[1].id = "storm"
        card = game.card(0)
        for key, title, x, z in (
            ("treachery", "TREACHERY", -17.52, 4.5), ("spent", "DISCARD", -19.92, 4.5),
            ("waiting", "SET ASIDE", -19.92, 0), ("current", "UP FOR BID", -17.52, 0),
            ("spice", "SPICE", 17.52, 4.5), ("storm", "STORM", 19.92, 0),
            ("first", "DISCARD A", 17.52, 0), ("second", "DISCARD B", 17.52, -4.5),
            ("used", "REVEALED", 19.92, -4.5),
        ):
            well = game.find("dz:bay:tray:" + key)
            self.assertTrue(well.getLock())
            self.assertFalse(well.interactable)
            *letters, tray = to_python(well.data.ChildObjects)
            text = "".join(chr(int(g["CustomMesh"]["MeshURL"].split("/")[-1].split(".")[0])) for g in letters)
            self.assertEqual(text, title.replace(" ", ""))
            self.assertEqual(len({g["Transform"]["posZ"] for g in letters}), 1)
            for piece in [*letters, tray]:
                self.assertIn("/copperplate/collider.obj?", piece["CustomMesh"]["ColliderURL"])
            mesh = tray["CustomMesh"]
            self.assertIn("/wells/tray.obj?", mesh["MeshURL"])
            self.assertIn("/wells/lot.png?" if key == "current" else "/wells/tray.png?", mesh["DiffuseURL"])
            origin, offset = well.getPosition(), tray["Transform"]
            self.assertAlmostEqual(origin.x + offset["posX"], x)
            self.assertAlmostEqual(origin.y + offset["posY"], 0.5)
            self.assertAlmostEqual(origin.z + offset["posZ"], z)
            card.setPosition({1: x + 0.3, 2: 0.58, 3: z - 0.5})
            game.Decks.drop(card, game.play, "White")
            self.assertEqual(to_python(card.getPosition()), {"x": x, "y": 0.58, "z": z})
            self.assertTrue(card.is_face_down)

    def test_saved_stations_keep_the_lot_and_dial_when_replacing_old_outlines(self):
        game = self.game

        def pieces():
            return sorted(o.getGUID() for o in game.getObjects().values() if o.getGMNotes().startswith("dz:bay:"))

        before = pieces()
        self.assertEqual(len(before), 11)
        self.reload()
        self.assertEqual(pieces(), before)
        game.find("dz:bay:tray:current").destruct()
        self.execute("""
            spawnObjectData({data={Name="3DText", GMNotes="dz:bay:current"}})
            spawnObjectData({data={Name="BlockSquare", GMNotes="dz:bay:lines"}})
        """)
        self.reload()
        self.assertEqual(len(pieces()), 11)
        self.assertEqual(len(set(before).intersection(pieces())), 10)
        self.assertTrue(game.find("dz:bay:tray:current").getLock())
        self.assertTrue(game.find("dz:bay:auction").interactable)
        self.assertEqual(game.play.auction.current, game.lot.getGUID())

    def test_pay_recipient_once_then_take_the_card(self):
        game = self.game
        hammer = self.sale()
        home = to_python(hammer.getPosition())
        game.turn(hammer, 15)
        self.balances()
        game.dropOn(hammer, self.red)
        self.balances(6, 9)
        self.assertEqual(to_python(hammer.getPosition()), home)
        self.assertEqual(len(game.calls), 0)
        game.turn(hammer, -15)
        game.dropOn(hammer, self.bank)
        self.balances(6, 9)
        self.reload()
        hammer = game.find("dz:bidder:coin")
        game.turn(hammer, 15)
        game.dropOn(hammer, self.bank)
        self.balances(6, 9)
        game.flip(hammer)
        self.assertEqual(game.hands.White[1].getGUID(), game.lot.getGUID())
        self.balances(6, 9)

    def test_next_lot_has_its_own_price_even_for_the_same_winner(self):
        game = self.game
        self.execute("waiting = card(-19.92)")
        hammer = self.sale()
        game.turn(hammer, -15)
        game.dropOn(hammer, self.bank)
        self.balances(6, 6, 23)
        game.flip(hammer)
        game.win("White", 5)
        game.turn(hammer, 15)
        game.dropOn(hammer, self.red)
        self.balances(1, 11, 23)
        game.flip(hammer)
        self.assertEqual(game.hands.White[2].getGUID(), game.waiting.getGUID())

    def test_second_drop_before_the_coins_land_cannot_pay_twice(self):
        game = self.game
        hammer = self.sale()
        game.turn(hammer, 15)
        game.dropOn(hammer, self.red, "White", 0)
        self.assertIn("3 spice", hammer.data.Nickname)
        self.assertEqual(game.find("dz:bidder:hint").data.Text.Text, "Moving spice")
        game.rotate(hammer, 15, False, "White", 0)
        game.dropOn(hammer, self.bank)
        self.balances(6, 9)
        self.assertIn("Paid 3 to Red", hammer.data.Nickname)

    def test_reload_during_transfer_prompts_a_check_without_offering_to_pay_twice(self):
        game = self.game
        hammer = self.sale()
        game.turn(hammer, 15)
        game.dropOn(hammer, self.red, "White", 0)
        self.reload()
        hammer = game.find("dz:bidder:coin")
        self.assertIn("3 spice", hammer.data.Nickname)
        self.assertIn("Check payment", game.find("dz:bidder:hint").data.Text.Text)
        game.turn(hammer, 15)
        game.dropOn(hammer, self.bank)
        self.assertEqual(self.bank.getQuantity(), 20)

    def test_claiming_without_payment_moves_no_spice(self):
        game = self.game
        hammer = self.sale()
        game.flip(hammer)
        self.assertEqual(game.hands.White[1].getGUID(), game.lot.getGUID())
        self.balances()

    def test_flip_while_armed_takes_the_card_and_cancels_payment(self):
        game = self.game
        self.execute("waiting = card(-19.92)")
        hammer = self.sale()
        game.turn(hammer, -15)
        game.flip(hammer)
        self.assertEqual(game.hands.White[1].getGUID(), game.lot.getGUID())
        self.balances()
        game.dropOn(hammer, self.bank)
        self.balances()

    def test_only_the_winner_can_arm_or_deliver_payment(self):
        game = self.game
        hammer = self.sale("Red")
        game.turn(hammer, 15)
        game.dropOn(hammer, self.bank, "Red")
        self.balances()
        for seated in (True, False):
            game.Player.Red.seated = seated
            game.turn(hammer, 15)
            game.dropOn(hammer, self.bank)
            self.balances()
        game.Player.Red.seated = True
        game.turn(hammer, 15, "Red")
        game.dropOn(hammer, self.bank, "White")
        self.balances()

    def test_other_players_cannot_cancel_or_claim_by_turning_the_hammer(self):
        game = self.game
        hammer = self.sale()
        game.turn(hammer, 15)
        game.turn(hammer, -15, "Red")
        game.rotate(hammer, 0, True, "Red")
        self.balances()
        self.assertEqual(len(game.calls), 0)
        game.dropOn(hammer, self.bank)
        self.balances(6, 6, 23)

    def test_late_events_from_a_vacated_color_cannot_arm_or_pay(self):
        for stale in ("turn", "drop"):
            with self.subTest(stale=stale):
                self.new_table()
                game = self.game
                hammer = self.sale("Red")
                game.Player.Red.seated = stale != "turn"
                game.turn(hammer, 15, "Red")
                game.Player.Red.seated = stale != "drop"
                game.dropOn(hammer, self.bank, "Red")
                self.balances()

    def test_a_replacement_player_must_choose_to_pay_again(self):
        game = self.game
        hammer = self.sale("Red")
        game.turn(hammer, -15, "Red")
        game.Player.Red.seated = False
        game.onPlayerDisconnect(game.Player.Red)
        game.Player.Red.seated = True
        game.onPlayerChangeColor("Red")
        game.dropOn(hammer, self.bank, "Red")
        self.balances()
        game.turn(hammer, 15, "Red")
        game.dropOn(hammer, self.bank, "Red")
        self.balances(9, 3, 23)

    def test_save_does_not_authorize_an_unfinished_payment(self):
        game = self.game
        game.turn(self.sale("Red"), 15, "Red")
        self.reload()
        hammer = game.find("dz:bidder:coin")
        game.dropOn(hammer, self.bank, "Red")
        self.balances()
        game.turn(hammer, -15, "Red")
        game.dropOn(hammer, self.white, "Red")
        self.balances(12, 3)

    def test_off_target_own_crest_or_second_turn_cancels(self):
        for action in ("miss", "own", "turn"):
            with self.subTest(action=action):
                self.new_table()
                game = self.game
                hammer = self.sale()
                game.turn(hammer, 15)
                if action == "turn":
                    game.turn(hammer, -15)
                else:
                    game.dropOn(hammer, self.white if action == "own" else game.find("dz:purse:1"))
                game.dropOn(hammer, self.bank)
                self.balances()
                game.turn(hammer, 15)
                game.dropOn(hammer, self.bank)
                self.balances(6, 6, 23)

    def test_insufficient_spice_can_be_paid_after_receiving_funds(self):
        game = self.game
        hammer = self.sale(funds=2)
        game.turn(hammer, 15)
        game.dropOn(hammer, self.bank)
        self.balances(2)
        self.assertTrue(game.onObjectNumberTyped(self.red, "Red", 1))
        game.dropOn(self.red, self.white, "Red")
        self.balances(3, 5)
        game.turn(hammer, 15)
        game.dropOn(hammer, self.bank)
        self.balances(0, 5, 23)

    def test_disconnect_clears_an_order_from_the_previous_winner(self):
        self.sale("Red")
        game = self.game
        self.assertTrue(game.onObjectNumberTyped(self.red, "Red", 3))
        game.onPlayerDisconnect(game.Player.Red)
        game.dropOn(self.red, self.bank, "Red")
        self.balances()

    def test_split_payment_by_crest_blocks_the_full_price(self):
        game = self.game
        hammer = self.sale()
        self.assertTrue(game.onObjectNumberTyped(self.white, "White", 1))
        game.turn(hammer, 15)
        game.dropOn(hammer, self.bank)
        self.balances()
        game.dropOn(self.white, self.red)
        self.balances(8, 7)
        self.assertIn("3 spice", hammer.data.Nickname)
        self.assertIn("Check payment", game.find("dz:bidder:hint").data.Text.Text)
        self.reload()
        hammer = game.find("dz:bidder:coin")
        game.turn(hammer, 15)
        game.dropOn(hammer, self.bank)
        self.balances(8, 7)
        self.assertIn("3 spice", hammer.data.Nickname)
        self.assertIn("Check payment", game.find("dz:bidder:hint").data.Text.Text)
        game.flip(hammer)
        self.assertEqual(len(game.hands.White), 1)

    def test_unfunded_crest_order_leaves_the_winning_price_available(self):
        game = self.game
        hammer = self.sale()
        self.assertTrue(game.onObjectNumberTyped(self.white, "White", 10))
        game.dropOn(self.white, self.red)
        self.balances()
        game.turn(hammer, 15)
        game.dropOn(hammer, self.bank)
        self.balances(6, 6, 23)

    def test_changed_or_held_lot_cannot_be_paid_for(self):
        for change in (
            'lot.destruct() card(-17.52)',
            'lot.held_by_color = "White"',
            'lot.setPosition({30,2,20})',
            'lot.is_face_down = false',
            'card(-17.52)',
        ):
            with self.subTest(change=change):
                self.new_table()
                game = self.game
                hammer = self.sale()
                game.turn(hammer, 15)
                self.execute(change)
                game.dropOn(hammer, self.bank)
                self.balances()
                self.assertEqual(len(game.calls), 0)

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
