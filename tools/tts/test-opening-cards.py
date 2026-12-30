"""Exercise setup card transfers in the compiled table, including hidden zones and reloads."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


CARDS = """
local spawn = spawnObjectData
hands, calls = {White={}, Red={}, Green={}}, {}
for color, hand in pairs(hands) do
    Player[color].getHandCount = function() return 1 end
    Player[color].getHandObjects = function() return hand end
end

function spawnObjectData(params)
    local piece = spawn(params)
    if piece.type ~= "Deck" and piece.type ~= "Card" then return piece end
    piece.shuffle = function()
        shuffles = (shuffles or 0) + 1
        piece.shuffles = (piece.shuffles or 0) + 1
    end
    piece.deal = function(n, color)
        assert(piece.is_face_down and n > 0 and not piece.isDestroyed())
        local data = piece.data
        calls[#calls+1] = {n, color}
        for i = 1,n do
            local card = data.ContainedObjects and table.remove(data.ContainedObjects) or data
            card.Transform = {posX=0,posY=1,posZ=23}
            local item = spawnObjectData({data=card})
            table.insert(hands[color], item)
        end
        if data.ContainedObjects and #data.ContainedObjects == 1 then
            local last = table.remove(data.ContainedObjects)
            last.Transform.rotZ = 180
            piece.remainder = spawnObjectData({data=last})
        end
        if not data.ContainedObjects or #data.ContainedObjects == 0 then piece.destruct() end
    end
    return piece
end
"""

FIXTURE = """
setupCards, caseModule = OpeningCards, SharedCase
function nextSheet() return sheetId + 1 end
seats = {"White", "Red"}
local role, tricks = "dz:traitors", "dz:supply:treachery"
function packet(tag, n, first)
    local cards = {}
    for i=1,n do
        local name = tostring((first or 0)+i)
        cards[i] = {front="/published/cards/"..name.."/face.jpg?v=two",back="/published/cards/a/back.jpg?v=one"}
        if tag == tricks and i <= 2 then cards[i].asset = {data={battlePriority=i}} end
    end
    local data = Pieces.deck("Cards", cards)
    data.Transform.posX, data.Transform.posY, data.Transform.posZ = 5,0.64,4
    data.Transform.rotZ, data.GMNotes = 180, tag
    for _, card in ipairs(data.ContainedObjects or {data}) do card.GMNotes = tag end
    return data
end
function pile(tag, n, first)
    return spawnObjectData({data=packet(tag,n,first)})
end
function shield(piece)
    local zone = spawnObjectData({data={Name="FogOfWarTrigger", GMNotes="dz:private"}})
    piece.zones[1] = zone
end
function begin(n, treacheryCount, fateCount)
    play = {opening={index=1, count=2, traitors=n, treachery=treacheryCount or 3,
        steps={{kind="traitors"},{kind="treachery"}},
        players={{seat=1,count=2},{seat=2,count=1}}}}
    state.play = play
    local plan = {}
    if n > 0 then
        local a = math.floor(n/2)
        plan = {packet(role,a),packet(role,n-a,a)}
    end
    local draw, case
    if play.opening.treachery > 0 then
        draw = packet(tricks, play.opening.treachery, 200)
        table.insert(plan, draw)
    end
    if fateCount then
        case = SharedCase.case({packet("dz:supply:fate", fateCount, 300)})
        table.insert(plan, case)
    end
    OpeningCards.prepare(play.opening, plan)
    if n > 0 then
        left = spawnObjectData({data=plan[1]})
        right = spawnObjectData({data=plan[2]})
        for seat, piece in ipairs({left, right}) do
            local p = Tabletop.station(2, seat, -5.04, -1.07)
            piece.setName("Traitors")
            piece.setPosition({p.x, 0.7, p.z})
        end
        shield(left)
        shield(right)
    end
    supply = draw and spawnObjectData({data=draw})
    if case then spawnObjectData({data=case}) end
    OpeningCards.start(play)
    flush()
end
function showTreachery()
    play.opening.index = 2
    if play.opening.fate then Extras.reveal(play, true) end
    flush()
end
function act(action, seat, delay)
    completed, problem = 0, nil
    OpeningCards.act(play, action, seat, function(reason)
        completed, problem = completed+1, reason
    end)
    flush(delay)
end
function pack()
    completed, problem = 0, nil
    OpeningCards.pack(play, function(reason)
        completed, problem = completed+1, reason
    end)
    flush()
    assert(completed==1)
    return problem
end
function restore()
    play = JSON.decode(snapshot)
    state.play = play
    Pieces.resumeSheets(play.queue)
    SharedCase.restore(play.queue)
    OpeningCards.start(play)
    flush()
end
function stage() OpeningCards.stage(play) flush() end
function traits()
    local total, piles = 0, 0
    for _, piece in ipairs(getObjects()) do
        if piece.type == "Card" or piece.type == "Deck" then
            local n = 0
            for _, item in ipairs(piece.data.ContainedObjects or {piece.data}) do
                if item.GMNotes == role then n = n + 1 end
            end
            if n > 0 then total, piles = total+n, piles+1 end
        end
    end
    return total, piles
end
"""


class OpeningCardsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        compiled = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = compiled["LuaScript"] + FIXTURE

    def setUp(self):
        lua = LuaRuntime()
        self.g = lua.globals()
        self.execute = lua.execute
        self.g.encode = lambda value: json.dumps(to_python(value))
        self.g.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        self.execute(TABLE + CARDS)
        self.g.Pieces, self.g.Motion = self.execute(self.script + "\nreturn Pieces, Motion")

    def test_loose_battle_card_keeps_its_group_during_setup_and_spawn_recovery(self):
        self.execute("""
            local card = spawnObjectData({data={Name="CardCustom", Transform={}}})
            card.memo = "dz:battle:1"
            card.spawning = true
            Motion.stage(card, {3, 1, 7})
            card.spawning = false
            Motion.home(card, {3, 1, 7})
            assert(Pieces.battlePriority(card) == 1)
            flush()
            assert(card.memo == "dz:battle:1" and not card.getLock() and card.interactable)

            Motion.stage(card, {5, 1, 8})
            local saved = card.memo
            Motion.cancel(card)
            card.memo = saved
            Motion.resumeSpawn(card)
            assert(card.memo == "dz:battle:1" and not card.getLock() and card.interactable)
            assert(card.getPosition().x == 5 and card.getPosition().z == 8)
            Motion.stow(card)
            Motion.unstow(card, true)
            assert(Pieces.battlePriority(card) == 1)

            card.memo = "dz:landing:[2,1,6]"
            Motion.resumeSpawn(card)
            assert(card.memo == "" and card.getPosition().z == 6)
        """)

    def test_battle_order_survives_shuffling_without_labelling_hidden_cards(self):
        self.execute("""
            local function member(id, priority, count)
                return {
                    asset={type="card-treachery", data={battlePriority=priority}},
                    front="/published/cards/" .. id .. "/card.jpg", count=count
                }
            end
            local back = "/published/cards/common/back.jpg"
            local data = Pieces.asset({
                asset={type="deck", name="Battle"}, back=back,
                members={member("a",1,2),member("b",2,1),member("c",nil,1)}
            })
            local groups = {}
            for _, card in ipairs(data.ContainedObjects) do
                local face = card.CustomDeck[tostring(card.CardID/100)].FaceURL
                local id = assert(face:match("/cards/(%a)/"))
                assert(not card.Nickname and not card.Description and card.GMNotes == "dz:treachery")
                local rank = Pieces.battlePriority({memo=card.Memo})
                assert(rank == ({a=1,b=2,c=3})[id])
                groups[rank] = (groups[rank] or 0) + 1
            end
            assert(groups[1] == 2 and groups[2] == 1 and groups[3] == 1)
            local single = member("d",2,1)
            single.back, single.asset.name = back, "Private title"
            local piece = Pieces.asset(single)
            assert(not piece.Nickname and not piece.Description and Pieces.battlePriority({memo=piece.Memo}) == 2)
            assert(Pieces.battlePriority({memo="custom"}) == 3 and Pieces.battlePriority({}) == 3)
        """)

    def act(self, action, seat=None, error=None):
        self.g.act(action, seat)
        self.assertEqual(self.g.completed, 1)
        if error:
            self.assertIn(error, self.g.problem)
        else:
            self.assertIsNone(self.g.problem)

    def reload(self):
        self.g.snapshot = self.g.onSave()
        self.g.discardCallbacks()
        self.execute(self.script)
        self.g.restore()

    def test_individual_then_all_deals_once_even_after_cards_leave_the_hand(self):
        g = self.g
        g.begin(6)
        self.act("deal", 1)
        self.assertEqual((len(g.hands.White), len(g.hands.Red)), (2, 0))
        self.execute("table.remove(hands.White).destruct()")
        self.reload()
        self.act("deal")
        self.act("deal", 1)
        self.assertEqual((len(g.hands.White), len(g.hands.Red)), (1, 2))
        self.assertEqual(len(g.calls), 2)
        self.assertEqual(g.supply.getQuantity(), 3)

    def deal_white(self):
        self.g.begin(6)
        self.g.stage()
        self.g.draw = self.g.find("dz:traitors")
        self.act("deal", 1)
        self.execute("play.count, play.ring = 2, {3, 11}")

    def drop_white_traitor(self):
        self.deal_white()
        self.execute("""
            discard = hands.White[1]
            discard.data.GUID = discard.getGUID()
            function dragDiscard(x)
                discard.held_by_color = "White"
                onObjectPickUp("White", discard)
                if hands.White[1] == discard then table.remove(hands.White, 1) end
                discard.setPosition({x, 1, 5})
                discard.held_by_color = nil
                onObjectDrop("White", discard)
            end
            dragDiscard(3)
            flush(1)
        """)

    def check_red_draws_unseen_traitors(self):
        g = self.g
        seen = g.discard.data.CardID
        self.act("deal")
        self.assertEqual(to_python(g.calls), [[2, "White"], [2, "Red"]])
        self.assertEqual((len(g.hands.White), len(g.hands.Red)), (1, 2))
        self.assertNotIn(seen, [card.data.CardID for card in g.hands.Red.values()])
        self.assertFalse(g.discard.isDestroyed())
        self.assertTrue(g.discard.is_face_down)
        self.assertEqual(g.draw.getQuantity(), 2)

    def test_reload_one_frame_after_a_manual_drop_keeps_the_return_out_of_the_deal(self):
        self.drop_white_traitor()
        self.reload()
        self.check_red_draws_unseen_traitors()

    def test_moving_a_return_again_before_it_settles_keeps_it_out_of_the_deal(self):
        self.drop_white_traitor()
        self.execute("dragDiscard(6); flush()")
        self.check_red_draws_unseen_traitors()

    def partial_deal_with_return(self):
        self.deal_white()
        self.execute("""
            function flipWhite()
                local card = hands.White[1]
                -- TTS keeps a card's GUID when it joins a deck and updates the hand on exit.
                card.data.GUID = card.getGUID()
                assert(tryObjectRotate(card, 0, 180, "White", 0, 0) == false)
                assert(card.is_face_down)
                table.remove(hands.White, 1)
                flush()
                return card
            end
            discard = flipWhite()
        """)

    def test_flip_then_reload_keeps_a_seen_traitor_out_of_the_next_hand_until_packing(self):
        g = self.g
        self.partial_deal_with_return()
        self.reload()
        self.check_red_draws_unseen_traitors()
        self.assertIsNone(g.pack())
        self.assertTrue(g.discard.isDestroyed())
        deck = g.find("More decks and tokens").data.ContainedObjects[1]
        self.assertEqual(len(deck.ContainedObjects), 4)  # Two undealt, one returned and the double back.
        self.assertEqual((len(g.hands.White), len(g.hands.Red)), (1, 2))
        self.assertIsNone(g.play.opening.returned)

    def test_return_stack_stays_out_of_the_partial_deal_and_redo_collects_it(self):
        g = self.g
        self.partial_deal_with_return()
        self.execute("""
            flipWhite()
            for _, pile in ipairs(getObjects()) do
                if pile.type == "Deck" and pile ~= draw then
                    for _, card in ipairs(pile.getObjects()) do
                        if play.opening.returned[card.guid] then returns = pile end
                    end
                end
            end
            assert(returns and returns.is_face_down)
        """)
        self.reload()
        self.act("deal", 2)
        self.assertFalse(g.returns.isDestroyed())
        self.assertEqual(g.returns.getQuantity(), 2)
        self.assertEqual(len(g.hands.Red), 2)
        self.act("reset")
        self.assertTrue(g.returns.isDestroyed())
        self.assertEqual(g.traits(), (6, 1))
        self.assertIsNone(g.play.opening.returned)

    def test_mixed_return_and_draw_pile_stops_the_deal_before_moving_or_shuffling(self):
        g = self.g
        self.partial_deal_with_return()
        self.execute("""
            mixed = group({draw, discard})[1]
            mixed.setPosition({8, 1, 1})
        """)
        before = to_python(g.mixed.getObjects())
        shuffles = g.shuffles
        g.act("deal", 2)
        self.assertEqual(g.completed, 1)
        self.assertIn("returned", (g.problem or "").lower())
        self.assertFalse(g.mixed.isDestroyed())
        self.assertEqual(to_python(g.mixed.getObjects()), before)
        self.assertEqual(g.mixed.getPosition().x, 8)
        self.assertEqual(g.shuffles, shuffles)
        self.assertEqual((len(g.hands.White), len(g.hands.Red)), (1, 0))
        self.assertEqual(len(g.calls), 1)

    def test_starting_treachery_uses_each_seats_count_including_the_last_single(self):
        self.g.begin(6)
        self.act("treachery", 1)
        self.reload()
        self.act("treachery")
        self.act("treachery", 2)
        self.assertEqual(to_python(self.g.calls), [[2, "White"], [1, "Red"]])
        self.assertEqual(self.g.traits(), (6, 2))
        self.assertIsNone(self.g.shuffles)

    def check_restored_deck(self, role, faces, x):
        tag = "dz:supply:" + role
        piles = [p for p in self.g.getObjects().values() if p.getGMNotes() == tag]
        self.assertEqual(len(piles), 1)
        deck = piles[0]
        self.assertTrue(deck.is_face_down)
        self.assertEqual(deck.shuffles, 1)
        self.assertEqual((deck.getPosition().x, deck.getPosition().z), (x, 4))
        prints = []
        for card in deck.data.ContainedObjects.values():
            self.assertEqual(card.GMNotes, tag)
            self.assertIsNone(card.Nickname)
            sheet = next(iter(card.CustomDeck.values()))
            self.assertTrue(sheet.BackURL.endswith("/a/back.png?v=one"))
            face = int(sheet.FaceURL.split("/")[-2])
            self.assertEqual(card.Memo, {201: "dz:battle:1", 202: "dz:battle:2"}.get(face))
            prints.append(face)
        self.assertCountEqual(prints, faces)

    def test_treachery_redo_restores_both_decks_without_redealing_or_changing_traitors(self):
        g = self.g
        g.begin(6, 5, 4)
        self.act("deal")
        self.assertIsNone(g.pack())
        g.showTreachery()
        self.act("treachery")
        self.act("fate")
        calls = to_python(g.calls)
        self.execute("""
            table.remove(hands.White).destruct()
            table.remove(hands.White).destruct()
            shield(table.remove(hands.Red))
            factionCard = pile("dz:treachery", 1)
            table.insert(hands.Red, factionCard)
        """)
        kept = g.hands.White[1]
        stored = to_python(g.find("More decks and tokens").data.ContainedObjects)
        self.reload()
        self.act("reset")
        self.check_restored_deck("treachery", range(201, 206), -1.38)
        self.check_restored_deck("fate", range(301, 305), 1.38)
        self.assertFalse(kept.isDestroyed())
        self.assertFalse(g.factionCard.isDestroyed())
        self.assertEqual(g.traits(), (4, 4))
        self.assertEqual(to_python(g.find("More decks and tokens").data.ContainedObjects), stored)
        self.reload()
        self.assertEqual(g.play.opening.index, 2)
        self.assertEqual(to_python(g.play.opening.dealt), {
            "traitors": {"1": 2, "2": 2}, "skills": {}, "treachery": {}, "fate": {},
        })
        self.assertEqual(to_python(g.calls), calls)
        for _ in range(2):
            self.act("treachery")
            self.act("fate")
        self.assertEqual(to_python(g.calls), calls + [[2, "White"], [1, "Red"], [1, "White"], [1, "Red"]])

    def test_treachery_redo_with_only_the_treachery_deck(self):
        self.g.begin(0)
        self.g.showTreachery()
        self.act("treachery", 1)
        self.act("reset")
        self.check_restored_deck("treachery", range(201, 204), 0)
        self.assertEqual(to_python(self.g.calls), [[2, "White"]])
        self.assertEqual(to_python(self.g.play.opening.dealt.treachery), {})

    def test_treachery_redo_with_only_the_fate_deck(self):
        self.g.begin(0, 0, 2)
        self.g.showTreachery()
        self.act("fate")
        self.act("reset")
        self.check_restored_deck("fate", [301, 302], 0)
        self.assertEqual(to_python(self.g.calls), [[1, "White"], [1, "Red"]])
        self.assertEqual(to_python(self.g.play.opening.dealt.fate), {})

    def test_reload_recovers_both_decks_across_hands_and_piles_when_counts_match(self):
        g = self.g
        g.begin(0, 5, 4)
        g.showTreachery()
        self.act("treachery", 1)
        self.act("fate")
        g.play.opening.treacherySource = None
        g.play.opening.fateSource = None
        self.reload()
        self.act("reset")
        self.check_restored_deck("treachery", range(201, 206), -1.38)
        self.check_restored_deck("fate", range(301, 305), 1.38)
        deck = g.find("dz:supply:treachery")
        fate = g.find("dz:supply:fate")
        g.play.opening.treacherySource = None
        self.execute('table.remove(find("dz:supply:treachery").data.ContainedObjects)')
        self.reload()
        self.act("reset", error="original")
        self.assertFalse(deck.isDestroyed() or fate.isDestroyed())
        self.assertEqual(deck.getQuantity(), 4)

    def test_legacy_save_recovers_the_unopened_fate_deck_without_its_case_cover(self):
        g = self.g
        g.begin(0, 5, 4)
        g.play.opening.fateSource = None
        g.play.opening.fateCount = None
        self.reload()
        g.showTreachery()
        self.act("fate")
        self.execute("table.remove(hands.Red).destruct()")
        self.act("reset")
        self.check_restored_deck("fate", range(301, 305), 1.38)

    def test_legacy_save_with_unknown_dealt_fate_count_leaves_both_decks_alone(self):
        g = self.g
        g.begin(0, 5, 4)
        g.showTreachery()
        self.act("fate")
        self.execute("table.remove(hands.Red).destruct()")
        g.play.opening.fateSource = None
        g.play.opening.fateCount = None
        self.reload()
        before = {p.getGUID() for p in g.getObjects().values()}
        self.act("reset", error="original")
        self.assertEqual({p.getGUID() for p in g.getObjects().values()}, before)
        self.assertEqual(to_python(g.play.opening.dealt.fate), {"1": 1, "2": 1})

    def test_manual_fate_draw_without_a_ledger_cannot_redefine_the_original_count(self):
        g = self.g
        g.begin(0, 5, 4)
        g.showTreachery()
        g.find("dz:supply:fate").deal(1, "Red")
        self.execute("table.remove(hands.Red).destruct()")
        g.play.opening.fateSource = None
        g.play.opening.fateCount = None
        self.reload()
        self.act("reset", error="original")
        self.assertIsNone(g.play.opening.fateSource)
        self.assertEqual(g.find("dz:supply:fate").getQuantity(), 3)

    def test_unsafe_fate_pile_prevents_redo_before_either_deck_changes(self):
        g = self.g
        g.begin(0, 5, 4)
        g.showTreachery()
        self.act("treachery", 1)
        g.remaining = g.find("dz:supply:fate")
        self.act("fate")
        g.shield(g.remaining)
        ledger, shuffles = to_python(g.play.opening.dealt), g.shuffles
        for problem, setup in [
            ("mixed", 'remaining.data.ContainedObjects[1].GMNotes = "unrelated"'),
            ("down", 'remaining.data.ContainedObjects[1].GMNotes = "dz:supply:fate"; remaining.held_by_color = "White"'),
            ("bag", 'remaining.held_by_color = nil; caseModule.ensure().putObject(remaining)'),
        ]:
            with self.subTest(problem=problem):
                self.execute(setup)
                before = {p.getGUID() for p in g.getObjects().values()}
                self.act("reset", error=problem)
                self.assertEqual({p.getGUID() for p in g.getObjects().values()}, before)
                self.assertEqual(to_python(g.play.opening.dealt), ledger)
                self.assertEqual(g.shuffles, shuffles)

    def test_second_deck_spawn_failure_leaves_the_original_deal_intact(self):
        g = self.g
        g.begin(0, 5, 4)
        g.showTreachery()
        self.act("treachery", 1)
        self.act("fate")
        before = {p.getGUID() for p in g.getObjects().values()}
        ledger = to_python(g.play.opening.dealt)
        self.execute("""
            local spawn = spawnObjectData
            spawnObjectData = function(params)
                if params.data.GMNotes == "dz:supply:fate" then error("Failed to spawn Fate") end
                return spawn(params)
            end
        """)
        self.act("reset", error="original")
        self.assertEqual({p.getGUID() for p in g.getObjects().values()}, before)
        self.assertEqual(to_python(g.play.opening.dealt), ledger)

    def test_native_fate_deal_waits_for_the_last_card_to_spawn(self):
        self.g.begin(0)
        self.execute("""
            play.opening.fate = true
            local deck = pile("dz:supply:fate", 2)
            local deal = deck.deal
            deck.deal = function(n, color)
                deal(n, color)
                local last = deck.remainder
                deck.remainder = nil
                last.setLock(true)
                Wait.frames(function() last.setLock(false) end, 6)
            end
        """)
        self.act("fate")
        self.assertEqual(to_python(self.g.calls), [[1, "White"], [1, "Red"]])
        self.act("fate")
        self.assertEqual(len(self.g.calls), 2)

    def test_packing_preserves_hands_hidden_pieces_and_unrelated_cards(self):
        g = self.g
        g.begin(6)
        self.act("deal")
        self.execute("""
            private = table.remove(hands.White)
            shield(private)
            extra = table.remove(hands.Red)
            extra.zones[1] = spawnObjectData({data={Name="Fog"}})
            spare = pile("dz:traitors", 1)
            table.insert(hands.Green, spare)
            unrelated = pile("dz:traitors-other", 1)
        """)
        self.assertIsNone(g.pack())
        bag = g.find("More decks and tokens")
        self.assertEqual(bag.getQuantity(), 1)
        deck = bag.data.ContainedObjects[1]
        self.assertEqual(deck.Nickname, "Traitors")
        self.assertEqual(len(deck.ContainedObjects), 3)
        self.assertEqual(deck.ContainedObjects[3].GMNotes, "dz:double-back")
        for piece in (g.private, g.extra, g.spare, g.unrelated, g.supply, g.hands.White[1], g.hands.Red[1]):
            self.assertFalse(piece.isDestroyed())
        self.assertEqual(g.traits(), (5, 5))

    def test_reset_restores_the_original_prints_even_after_choices_were_destroyed_and_reloaded(self):
        g = self.g
        g.begin(6)
        self.act("deal")
        self.execute("table.remove(hands.White).destruct()")
        self.reload()
        self.act("reset")
        self.assertEqual(g.traits(), (6, 1))
        self.assertEqual(g.supply.getQuantity(), 3)
        deck = g.find("dz:traitors")
        self.assertTrue(deck.is_face_down)
        self.assertEqual((deck.getPosition().x, deck.getPosition().z), (0, 4))
        cards = deck.data.ContainedObjects
        self.assertCountEqual(
            [next(iter(c.CustomDeck.values())).FaceURL.split("/")[-2] for c in cards.values()],
            list("123456"),
        )
        for card in cards.values():
            self.assertIsNone(card.Nickname)
            self.assertEqual(card.GMNotes, "dz:traitors")
            self.assertTrue(next(iter(card.CustomDeck.values())).FaceURL.endswith("face.png?v=two"))

    def test_mixed_piles_stop_destructive_actions_before_anything_is_removed(self):
        g = self.g
        g.begin(6)
        self.execute("""
            left.zones, right.zones = {}, {}
            right.data.ContainedObjects[1].GMNotes = "unrelated"
        """)
        for action in ("reset", "deal"):
            self.act(action, error="mixed")
            self.assertFalse(g.left.isDestroyed() or g.right.isDestroyed())
            self.assertEqual(g.traits(), (5, 2))

    def test_pack_refuses_mixed_piles_then_stores_only_public_cards_on_retry(self):
        g = self.g
        g.begin(6)
        self.act("deal")
        self.execute("""
            covered = pile("dz:traitors", 2)
            shield(covered)
            away = pile("dz:traitors", 2)
            away.setPosition({7,1,1})
            mixed = pile("dz:traitors", 2)
            mixed.data.ContainedObjects[1].GMNotes = "unrelated"
            for _, item in ipairs({covered,mixed,supply,hands.White[1]}) do item.setPosition({0,1.15,4}) end
        """)
        self.assertIn("mixed", g.pack())
        bag = g.find("More decks and tokens")
        self.assertEqual(bag.getQuantity(), 0)
        self.assertFalse(g.away.isDestroyed())
        self.g.shield(g.mixed)
        self.assertIsNone(g.pack())
        self.assertEqual(bag.getQuantity(), 1)
        self.assertEqual(len(bag.data.ContainedObjects[1].ContainedObjects), 5)
        for item in (g.covered, g.supply, g.mixed, g.hands.White[1]):
            self.assertEqual((item.getPosition().x, item.getPosition().z), (0, 4))
        self.assertTrue(g.away.isDestroyed())

    def test_skills_have_their_own_budget_and_survive_reload_between_deals(self):
        g = self.g
        g.begin(6)
        self.execute('skills = pile("dz:supply:leaderSkills",5,15)')
        self.act("skills")
        self.reload()
        self.act("skills")
        self.act("deal")
        self.assertEqual(len(g.calls), 4)
        self.assertEqual((len(g.hands.White), len(g.hands.Red)), (4, 4))
        self.assertIsNone(g.pack())
        bag = g.find("More decks and tokens")
        self.assertEqual(bag.getQuantity(), 2)
        names = {deck.Nickname:len(deck.ContainedObjects) for deck in bag.data.ContainedObjects.values()}
        self.assertEqual(names, {"Traitors": 3, "Leader Skills": 2})

    def test_short_skills_and_mixed_decks_never_partially_deal_or_pack(self):
        g = self.g
        g.begin(6)
        self.execute('skills = pile("dz:supply:leaderSkills",3,15)')
        self.act("skills", error="The Leader Skill deck has 3 cards.")
        self.assertIn("Deal by hand", g.problem)
        self.assertEqual(len(g.calls), 0)
        self.act("deal")
        g.skills.data.ContainedObjects[1].GMNotes = "dz:unrelated"
        self.assertIn("mixed", g.pack())
        self.assertEqual(g.find("More decks and tokens").getQuantity(), 0)

    def test_retry_combines_a_late_return_with_the_previously_stored_deck(self):
        g = self.g
        g.begin(6)
        self.act("deal")
        self.assertIsNone(g.pack())
        self.reload()
        self.execute("table.remove(hands.White)")
        self.assertIsNone(g.pack())
        bag = g.find("More decks and tokens")
        self.assertEqual(bag.getQuantity(), 1)
        self.assertEqual(len(bag.data.ContainedObjects[1].ContainedObjects), 4)
        self.assertEqual((len(g.hands.White), len(g.hands.Red)), (1, 2))

    def test_tts_still_lists_the_destroyed_deck_after_a_deposit(self):
        g = self.g
        g.begin(6)
        g.stage()
        self.execute("""
            local bag = caseModule.ensure()
            local put, objects, last = bag.putObject, getObjects
            bag.putObject = function(piece)
                last = piece
                return put(piece)
            end
            getObjects = function()
                local list = objects()
                if last and last.isDestroyed() then table.insert(list,last) end
                return list
            end
        """)
        self.assertIsNone(g.pack())
        self.assertEqual(g.find("More decks and tokens").getQuantity(), 1)

    def test_return_during_skill_packing_blocks_advance_until_retry(self):
        g = self.g
        g.begin(6)
        self.act("deal")
        self.execute("""
            pile("dz:supply:leaderSkills",3,15)
            Wait.frames(function() table.remove(hands.Red) end, 10)
        """)
        self.assertIn("More cards", g.pack())
        self.assertIsNone(g.pack())
        contents = g.find("More decks and tokens").data.ContainedObjects
        self.assertEqual(len(contents), 2)
        self.assertEqual({d.Nickname:len(d.ContainedObjects) for d in contents.values()},
                         {"Traitors": 4, "Leader Skills": 4})

    def test_simultaneous_manual_returns_combine_once_on_advance(self):
        g = self.g
        g.begin(0)
        self.execute("""
            bag = caseModule.ensure()
            local printer = printToAll
            printToAll = function(problem) error(problem) end
            for i=1,2 do
                assert(not tryObjectEnterContainer(bag,pile("dz:traitors",2,2*i)))
            end
            flush()
            printToAll = printer
        """)
        self.assertEqual(g.bag.getQuantity(), 2)
        self.assertIsNone(g.pack())
        self.assertEqual(g.bag.getQuantity(), 1)
        self.assertEqual(len(g.bag.data.ContainedObjects[1].ContainedObjects), 5)

    def test_interrupted_cover_restores_only_the_temporary_lock(self):
        g = self.g
        g.begin(6)
        self.act("deal")
        self.execute("""
            supply.setLock(true)
            target = find("dz:traitors")
            for _, p in ipairs(getObjects()) do
                if p.type == "Deck" and p.getGMNotes() == "dz:traitors" then target = p end
            end
            target.memo = "original"
            local wait = Wait.condition
            Wait.condition = function() end
            setupCards.pack(play, function() error("Unexpected callback") end)
            flush()
            Wait.condition = wait
        """)
        self.assertTrue(g.target.getLock())
        self.reload()
        self.assertFalse(g.target.getLock())
        self.assertTrue(g.supply.getLock())
        self.assertEqual(g.target.memo, "original")
        self.assertIsNone(g.pack())

    def test_queue_migration_and_later_imports_cannot_reuse_sheet_ids(self):
        g = self.g
        g.begin(6)
        self.execute("""
            local legacy = packet("dz:supply:custom", 2)
            play.queue = {caseModule.case({})}
            play.queue[1].ContainedObjects = {legacy}
        """)
        self.reload()
        deck = g.play.queue[1].ContainedObjects[1]
        self.assertEqual(deck.ContainedObjects[3].GMNotes, "dz:double-back")
        self.execute("""
            local fresh = packet("dz:supply:custom", 1)
            local _, art = next(fresh.CustomDeck)
            fresh.CustomDeck = {[tostring(nextSheet())] = art}
            fresh.CardID = (nextSheet())*100
            external = spawnObjectData({data=fresh})
            bag = caseModule.ensure()
            assert(not tryObjectEnterContainer(bag,external))
            flush()
        """)
        stored = g.bag.data.ContainedObjects[1]
        self.assertNotEqual(stored.DeckIDs[1], stored.DeckIDs[2])

    def test_reload_reserves_the_original_sheets_before_covering_a_deck(self):
        g = self.g
        g.begin(6)
        self.reload()
        g.stage()
        self.assertIsNone(g.pack())
        deck = g.find("More decks and tokens").data.ContainedObjects[1]
        ids = to_python(deck.DeckIDs)
        self.assertEqual(len(set(ids)), 7)
        for i in ids[:-1]:
            sheet = deck.CustomDeck[str(i // 100)]
            self.assertNotEqual(sheet.FaceURL, sheet.BackURL)

    def test_reload_during_setup_reserves_sheets_in_the_unspawned_queue(self):
        g = self.g
        g.begin(6)
        self.execute('play.queue = {{Name="Bag",ContainedObjects={{CustomDeck={["478"]={}}}}}}')
        self.reload()
        g.play.queue = None
        g.stage()
        self.assertIsNone(g.pack())
        deck = g.find("More decks and tokens").data.ContainedObjects[1]
        self.assertGreater(deck.DeckIDs[len(deck.DeckIDs)], 47800)

    def test_old_save_with_an_unmarked_private_choice_keeps_it_private(self):
        g = self.g
        g.begin(3)
        g.play.opening.dealt = None
        g.left.setPosition({1: 0, 2: 1, 3: -24})
        self.execute("right.zones = {}")
        self.reload()
        g.stage()
        self.assertFalse(g.left.isDestroyed())
        self.assertIsNone(g.pack())
        self.assertFalse(g.left.isDestroyed())
        bag = g.find("More decks and tokens")
        self.assertEqual(len(bag.data.ContainedObjects[1].ContainedObjects), 3)

    def test_a_skill_mixed_into_an_unrelated_stack_cannot_enter_the_case(self):
        g = self.g
        g.begin(6)
        g.stage()
        self.execute("""
            play.opening.index = 2
            mixed = group({pile("dz:supply:leaderSkills",1), supply})[1]
        """)
        bag = g.find("More decks and tokens")
        self.assertFalse(g.tryObjectEnterContainer(bag, g.mixed))
        g.flush()
        self.assertEqual(bag.getQuantity(), 0)
        self.assertEqual(g.mixed.getQuantity(), 4)

    def test_reset_refuses_a_mixed_hidden_stack_or_a_bag_without_destroying_other_pieces(self):
        g = self.g
        g.begin(6)
        self.execute("""
            left.data.ContainedObjects[1].GMNotes = "faction note"
            right.zones = {}
        """)
        self.act("reset", error="mixed")
        self.assertFalse(g.left.isDestroyed() or g.right.isDestroyed())
        self.execute("""
            left.data.ContainedObjects[1].GMNotes = "dz:traitors"
            bag = spawnObjectData({data={Name="Bag",ContainedObjects={
                {Name="Deck",ContainedObjects={{Name="CardCustom",GMNotes="dz:traitors"}}}}}})
        """)
        self.act("reset", error="bag")
        self.assertFalse(g.left.isDestroyed() or g.bag.isDestroyed())

    def test_private_nontraitor_cards_do_not_block_the_first_deal(self):
        self.g.begin(6)
        self.execute('table.insert(hands.White, pile("dz:faction-extra",1))')
        self.act("deal")
        self.assertEqual((len(self.g.hands.White), len(self.g.hands.Red)), (3, 2))
        self.assertEqual(len(self.g.calls), 2)

    def test_legacy_recovery_requires_all_original_cards(self):
        g = self.g
        g.begin(6)
        g.play.opening.traitorSource = None
        self.reload()
        self.act("reset")
        self.assertEqual(g.traits(), (6, 1))
        g.play.opening.traitorSource = None
        self.execute("table.remove(find('dz:traitors').data.ContainedObjects)")
        self.reload()
        self.act("reset", error="original")
        self.assertEqual(g.traits(), (5, 1))

    def test_a_single_traitor_never_suggests_typing_zero(self):
        self.g.begin(0)
        self.execute('pile("dz:traitors", 1)')
        self.act("deal", error="The traitor deck has 1 card.")
        self.assertIn("skip this deck", self.g.problem)
        self.assertNotIn("Type", self.g.problem)

    def test_short_starting_decks_report_the_public_count_without_dealing(self):
        g = self.g
        g.begin(6, 1, 1)
        g.showTreachery()
        for action in ("treachery", "fate"):
            self.act(action, error=f"The {action.title()} deck has 1 card.")
            self.assertIn("Deal by hand", g.problem)
            self.assertEqual(len(g.calls), 0)

    def test_missing_hand_zone_or_insufficient_pile_never_partially_deals(self):
        g = self.g
        g.begin(4)
        g.Player.Red.getHandCount = lambda: 0
        self.act("deal", error="hand zone")
        self.assertEqual(len(g.calls), 0)
        g.Player.Red.getHandCount = lambda: 1
        g.play.opening.count = 3
        self.act("deal", error="too few cards")
        self.assertEqual(len(g.calls), 0)
        self.assertEqual(g.traits(), (4, 2))


if __name__ == "__main__":
    unittest.main()
