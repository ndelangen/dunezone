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

function group(piles)
    local contents = {}
    for _, piece in ipairs(piles) do
        assert(piece.type=="Deck" or piece.type=="Card")
        for _, card in ipairs(piece.data.ContainedObjects or {piece.data}) do
            contents[#contents+1] = card
        end
        piece.destruct()
    end
    return {spawnObjectData({data={Name="Deck", ContainedObjects=contents, Transform={rotZ=180}}})}
end
function spawnObjectData(params)
    local piece = spawn(params)
    if piece.type ~= "Deck" and piece.type ~= "Card" then return piece end
    piece.shuffle = function() shuffles = (shuffles or 0) + 1 end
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
seats = {"White", "Red"}
local role, tricks = "dz:traitors", "dz:supply:treachery"
function packet(tag, n, first)
    local cards = {}
    for i=1,n do
        local name = tostring((first or 0)+i)
        cards[i] = {front="/published/cards/"..name.."/face.jpg?v=two",back="/published/cards/a/back.jpg?v=one"}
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
function begin(n)
    play = {opening={index=1, count=2, traitors=n, treachery=3,
        steps={{kind="traitors"},{kind="treachery"}},
        players={{seat=1,count=2},{seat=2,count=1}}}}
    state.play = play
    local plan = {}
    if n > 0 then
        local a = math.floor(n/2)
        plan = {packet(role,a),packet(role,n-a,a)}
        OpeningCards.prepare(play.opening, plan)
        left = spawnObjectData({data=plan[1]})
        right = spawnObjectData({data=plan[2]})
        shield(left)
        shield(right)
    else OpeningCards.prepare(play.opening, plan) end
    supply = pile(tricks,3,200)
    OpeningCards.start(play)
    flush()
end
function act(action, seat, delay)
    completed, problem = 0, nil
    OpeningCards.act(play, action, seat, function(reason)
        completed, problem = completed+1, reason
    end)
    flush(delay)
end
function leave() OpeningCards.leave(play) end
function restore()
    play = JSON.decode(snapshot)
    state.play = play
    OpeningCards.start(play)
    flush()
end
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
        self.execute(self.script)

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

    def test_starting_treachery_uses_each_seats_count_including_the_last_single(self):
        self.g.begin(6)
        self.act("treachery", 1)
        self.reload()
        self.act("treachery")
        self.act("treachery", 2)
        self.assertEqual(to_python(self.g.calls), [[2, "White"], [1, "Red"]])
        self.assertEqual(self.g.traits(), (6, 2))
        self.assertIsNone(self.g.shuffles)

    def test_collection_and_deletion_preserve_hands_hidden_pieces_and_unrelated_cards(self):
        g = self.g
        g.begin(6)
        self.act("deal")
        self.execute("""
            private = table.remove(hands.White)
            shield(private)
            extra = table.remove(hands.Red)
            extra.zones[1] = spawnObjectData({data={Name="FogOfWarTrigger"}})
            spare = pile("dz:traitors", 1)
            table.insert(hands.Green, spare)
            unrelated = pile("dz:traitors-other", 1)
        """)
        self.act("collect")
        self.execute("""
            for _, piece in ipairs(getObjects()) do
                if piece.type == "Deck" and piece.getGMNotes() ~= "dz:supply:treachery" then collected = piece end
            end
        """)
        p = g.collected.getPosition()
        self.assertEqual((p.x, p.z), (0, 4))
        self.assertTrue(g.collected.is_face_down)
        self.assertEqual(g.collected.getQuantity(), 2)
        self.act("delete")
        self.act("delete")
        self.assertTrue(g.collected.isDestroyed())
        for piece in (g.private, g.extra, g.spare, g.unrelated, g.supply, g.hands.White[1], g.hands.Red[1]):
            self.assertFalse(piece.isDestroyed())
        self.assertEqual(g.traits(), (5, 5))

    def test_reset_restores_the_original_prints_even_after_choices_were_destroyed_and_reloaded(self):
        g = self.g
        g.begin(6)
        self.act("deal")
        self.act("delete")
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
        for action in ("reset", "delete", "collect", "deal"):
            self.act(action, error="mixed")
            self.assertFalse(g.left.isDestroyed() or g.right.isDestroyed())
            self.assertEqual(g.traits(), (5, 2))

    def test_leaving_traitors_clears_the_board_only_under_the_public_pile(self):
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
            for _, pile in ipairs(getObjects()) do
                if pile.type == "Deck" and not next(pile.zones) and pile.getPosition().x == 0
                    and pile ~= supply and pile ~= mixed then leftOver = pile end
            end
        """)
        g.leave()
        p = g.leftOver.getPosition()
        self.assertEqual((p.x, p.z), (14, 14))
        self.assertTrue(g.leftOver.is_face_down)
        for item in (g.covered, g.supply, g.mixed, g.hands.White[1]):
            self.assertEqual((item.getPosition().x, item.getPosition().z), (0, 4))
        self.assertEqual(g.away.getPosition().x, 7)

    def test_reset_refuses_a_mixed_hidden_stack_or_a_bag_without_destroying_other_pieces(self):
        g = self.g
        g.begin(6)
        self.execute("""
            left.data.ContainedObjects[1].GMNotes = "faction note"
            right.zones = {}
        """)
        self.act("reset", error="mixed")
        self.act("delete")
        self.assertFalse(g.left.isDestroyed())
        self.assertTrue(g.right.isDestroyed())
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

    def test_missing_hand_zone_or_insufficient_pile_never_partially_deals(self):
        g = self.g
        g.begin(4)
        g.Player.Red.getHandCount = lambda: 0
        self.act("deal", error="hand zone")
        self.assertEqual(len(g.calls), 0)
        g.Player.Red.getHandCount = lambda: 1
        g.play.opening.count = 3
        self.act("deal", error="6 cards")
        self.assertEqual(len(g.calls), 0)
        self.assertEqual(g.traits(), (4, 2))


if __name__ == "__main__":
    unittest.main()
