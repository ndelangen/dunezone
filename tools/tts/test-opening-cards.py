"""Exercise setup card transfers in the compiled table, including hidden zones and reloads."""

import json
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fresh_save
from opening_packing import OpeningPacking
from opening_treachery import OpeningTreachery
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


class OpeningCardsTest(OpeningPacking, OpeningTreachery, unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        compiled = fresh_save()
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

    def test_private_nontraitor_cards_do_not_block_the_first_deal(self):
        self.g.begin(6)
        self.execute('table.insert(hands.White, pile("dz:faction-extra",1))')
        self.act("deal")
        self.assertEqual((len(self.g.hands.White), len(self.g.hands.Red)), (3, 2))
        self.assertEqual(len(self.g.calls), 2)

    def test_reprinting_a_png_card_preserves_its_publication_id_and_revisions(self):
        self.g.begin(6)
        card = self.g.left.data.ContainedObjects[1]
        sheet, = card.CustomDeck.values()
        root = "https://dune.zone/api/tts/v1/images/cards/"
        sheet.FaceURL = root + "old.png/face.png?v=revision.png"
        sheet.BackURL = root + "a/back.jpg?v=revision.jpg"
        self.g.play.opening.traitorSource = None
        self.reload()
        self.act("reset")
        deck = self.g.find("dz:traitors")
        prints = {(item.FaceURL, item.BackURL) for item in deck.data.CustomDeck.values()}
        self.assertIn((root + "old.png/face.jpg?v=revision.png", root + "a/back.jpg?v=revision.jpg"), prints)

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
