"""Exercise the spice and storm cards in the compiled table's physical trays."""

import json
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fixture_script
from test import TABLE, to_python


SPICE = "dz:supply:spice"


class WeatherTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.script = fixture_script() + """
            game.session.seats = {"White", "Red"}
            play = {phases={{id="spice-blow"}, {id="storm"}}, roster=game.session.seats}
            Decks.start(play)
            flush()
            function turnCoin() Decks.weatherTurn(play) end
            moved = 0
            function flipCoin()
                Decks.weatherFlip(play, nil, function(_, n) moved = moved + n return true end)
            end
            function dropCoin(x, z) return Decks.weatherDrop(play, {x=x, z=z}) end
            function spiceNote(effect, single)
                local supply = {asset={type="deck"}, back="/published/decks/spice/back.jpg", members={{
                    count=1, front="/published/cards/blow/card.jpg",
                    asset={type="card-spice", data={spiceBlow=effect}}
                }}}
                if single then
                    supply.members[1].back = supply.back
                    supply = supply.members[1]
                end
                local card = Pieces.asset(supply)
                Decks.annotate(card, supply, "spiceExtras")
                return card.GMNotes
            end
            function discoveryStock(members)
                local supply = {asset={type="bundle"}, members=members}
                local shared, plan = {}, {}
                Discoveries.collect(shared, Pieces.asset(supply), supply, "discovery")
                play.discoveryCases = Discoveries.plan(plan, shared)
                for _, data in ipairs(plan) do spawnObjectData({data=data}) end
            end
            function phase(step)
                play.phaseStep = step
                local title = Decks.weather(play)
                return title
            end
            function printToAll(text) notice = text end
        """

    def setUp(self):
        self.lua = LuaRuntime()
        self.game = self.lua.globals()
        self.game.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.game.encode = lambda value: json.dumps(to_python(value))
        self.lua.execute(TABLE)
        self.lua.execute(self.script)

    def location(self, slot):
        return self.game.find("dz:bay:tray:" + slot).getPosition()

    def card(self, slot, note=SPICE, *, down=True, count=1):
        p = self.location(slot)
        transform = dict(posX=p.x, posY=1, posZ=p.z, rotZ=180 if down else 0)
        data = dict(Name="CardCustom", GMNotes=note, Transform=transform)
        if count > 1:
            data.update(Name="Deck", ContainedObjects=[dict(Name="CardCustom", GMNotes=note) for _ in range(count)])
        return self.game.spawnObjectData(self.lua.table_from(dict(data=data), recursive=True))

    def check_card(self, card, slot, *, down=True):
        actual, expected = card.getPosition(), self.location(slot)
        self.assertEqual((actual.x, actual.z), (expected.x, expected.z), self.game.notice)
        self.assertEqual(card.is_face_down, down)

    def flip(self):
        self.game.notice = None
        self.game.flipCoin()
        self.game.flush()

    def test_only_the_selected_eye_reveals_and_neither_refills(self):
        draw = self.card("spice", count=4)
        a, b = self.card("peekA"), self.card("peekB")
        self.game.turnCoin()
        self.flip()
        self.check_card(b, "second", down=False)
        self.check_card(a, "peekA")
        self.assertTrue(self.game.play.weather.second)
        self.game.turnCoin()
        self.flip()
        self.check_card(a, "first", down=False)
        self.check_card(b, "second", down=False)
        self.assertEqual(draw.getQuantity(), 4)
        self.check_card(draw, "spice")

    def test_other_eye_does_not_block_an_ordinary_draw(self):
        draw = self.card("spice")
        b = self.card("peekB", "dz:supply:storm", down=False)
        b.held_by_color = "White"
        other = self.card("peekB")
        self.flip()
        self.check_card(draw, "first", down=False)
        self.check_card(b, "peekB", down=False)
        self.check_card(other, "peekB")

    def test_an_invalid_eye_never_falls_through_to_the_deck(self):
        draw = self.card("spice")
        for issue in ("held", "locked", "moving", "face up", "wrong deck", "stack", "conflict"):
            with self.subTest(issue=issue):
                card = self.card("peekA", "dz:supply:storm" if issue == "wrong deck" else SPICE,
                                 down=issue != "face up", count=2 if issue == "stack" else 1)
                card.held_by_color = "White" if issue == "held" else ""
                card.resting = issue != "moving"
                card.setLock(issue == "locked")
                extra = self.card("peekA") if issue == "conflict" else None
                self.flip()
                self.assertTrue(self.game.notice)
                self.check_card(draw, "spice")
                self.check_card(card, "peekA", down=issue != "face up")
                card.destruct()
                if extra:
                    self.check_card(extra, "peekA")
                    extra.destruct()

    def test_the_discard_must_accept_the_card(self):
        staged = self.card("peekB")
        target = self.card("second", down=False)
        self.game.turnCoin()
        target.held_by_color = "Red"
        self.flip()
        self.check_card(staged, "peekB")
        target.held_by_color = ""
        conflict = self.card("second", down=False)
        self.flip()
        self.check_card(staged, "peekB")
        conflict.destruct()
        self.flip()
        self.check_card(staged, "second", down=False)
        self.assertEqual(self.game.play.weather.size, 2)

    def test_an_occupied_eye_prevents_recycling_an_empty_deck(self):
        discard = self.card("first", down=False)
        staged = self.card("peekB")
        for _ in range(2):
            self.flip()
            self.assertFalse(self.game.play.weather.recycle)
            self.check_card(discard, "first", down=False)
            self.check_card(staged, "peekB")
        self.game.turnCoin()
        self.flip()
        self.check_card(staged, "second", down=False)

    def test_either_eye_cancels_pending_recycling_without_revealing(self):
        discard = self.card("first", down=False)
        for slot in ("peekA", "peekB"):
            self.flip()
            self.assertTrue(self.game.play.weather.recycle)
            staged = self.card(slot)
            self.flip()
            self.assertFalse(self.game.play.weather.recycle)
            self.check_card(discard, "first", down=False)
            self.check_card(staged, slot)
            staged.destruct()
        self.flip()
        self.flip()
        self.check_card(discard, "spice")

    def board(self):
        self.lua.execute("""
            play.boardId = "arrakis"
            play.labels = {{key="hill", name="Hill", x=.5, y=.5}, {key="valley", name="Valley", x=.75, y=.5}}
            play.details = {{width=.01, decals={}, boundaries={{{-3,-3},{3,-3},{3,3},{-3,3},{-3,-3}}}}}
            play.details[2] = play.details[1]
            spawnObjectData({data={GMNotes="dz:terrain:1", Locked=true, Transform={posX=0,posY=.5,posZ=0}}})
            spawnObjectData({data={GMNotes="dz:terrain:2", Locked=true, Transform={posX=7.5,posY=.5,posZ=0}}})
            bank = spawnObjectData({data={GMNotes="dz:bank", Locked=true,
                ContainedObjects={{Name="Custom_Tile",GMNotes="dz:spice"}}}})
        """)

    def blow(self, *tokens, mine=False, board="arrakis", single=False):
        effect = dict(amount=4 if mine else 1, territories=["hill"], spots=[[244, 244]],
                      boardId=board, tokens=tokens, replaceSpice=mine)
        note = self.game.spiceNote(self.lua.table_from(effect, recursive=True), single)
        return self.card("spice", note)

    def discovery_stock(self, *keys):
        members = []
        for i, key in enumerate(keys):
            members.append(dict(
                count=1, asset=dict(type="token-disc", name="Secret", data=dict(physicalSize=2, backKey=key)),
                front=f"/published/discs/secret{i}/token.jpg", back=f"/published/discs/{i}.back/token.jpg",
            ))
        self.game.discoveryStock(self.lua.table_from(members, recursive=True))

    def test_a_mine_places_one_printed_token_without_spending_its_yield(self):
        self.board()
        art = "/published/discs/mine4/token.jpg?v=2"
        self.blow(dict(kind="mine", name="Spice Mine 4", type="token-disc", physicalSize=.8,
                       id="mine4", front=art, back=art, territory="hill", spot=[244, 244]), mine=True)
        self.flip()
        self.assertIn("spice mine", self.game.phase(0))
        self.assertTrue(self.game.dropCoin(7.5, 0))
        self.assertTrue(self.game.play.weather.blow)
        self.assertTrue(self.game.dropCoin(0, 0))
        self.assertFalse(self.game.dropCoin(0, 0))
        mine = self.game.find("dz:blow:mine4")
        self.assertEqual((mine.getPosition().x, mine.getPosition().z), (0, 0))
        self.assertAlmostEqual(mine.getScale().x, .32)
        self.assertEqual(mine.data.CustomImage.ImageURL,
                         "https://dune.zone/api/tts/v1/images/discs/mine4/token.jpg?v=2")
        self.assertEqual(mine.data.CustomImage.ImageURL, mine.data.CustomImage.ImageSecondaryURL)
        self.assertEqual(self.game.bank.getQuantity(), 1)

    def test_each_discovery_draws_from_its_own_case_face_down_alongside_spice(self):
        for index, key in enumerate(("hiereg", "smuggler"), start=1):
            with self.subTest(key=key):
                self.setUp()
                self.board()
                self.discovery_stock("hiereg", "smuggler")
                case = self.game.find(f"dz:draw:discovery:{index}")
                card = self.blow(dict(kind="discovery", key=key, id="back", territory="valley", spot=[366, 244]))
                self.flip()
                self.assertEqual(case.getQuantity(), 1)
                self.assertEqual(self.game.bank.getQuantity(), 1)
                self.assertNotIn("secret", card.getGMNotes())
                self.lua.execute("play = JSON.decode(JSON.encode(play))")
                self.assertIn("discovery", self.game.phase(0))
                self.flip()
                self.assertEqual(case.getQuantity(), 0)
                self.assertEqual(self.game.find(f"dz:draw:discovery:{3-index}").getQuantity(), 1)
                tile = self.game.find(f"dz:discovery:{index}")
                self.assertTrue(tile.is_face_down)
                self.assertEqual(tile.data.Nickname, "Discovery token")
                self.assertIn(f"/{index-1}.back/", tile.data.CustomImage.ImageSecondaryURL)
                self.assertEqual((tile.getPosition().x, tile.getPosition().z), (7.5, 0))
                self.assertEqual(self.game.find("dz:spice").getPosition().x, 0)
                self.assertTrue(self.game.play.weather.second)

    def test_insufficient_or_ambiguous_discovery_stock_never_spends_spice(self):
        for keys, count in [(("hiereg",), 2), (("hiereg", "hiereg"), 1), (("smuggler",), 1)]:
            with self.subTest(keys=keys):
                self.setUp()
                self.board()
                self.discovery_stock(*keys)
                marker = dict(kind="discovery", key="hiereg", id="back", territory="valley", spot=[366, 244])
                self.blow(*[marker] * count)
                self.flip()
                self.assertIn("by hand", self.game.notice)
                self.assertFalse(self.game.play.weather.blow)
                self.assertEqual(self.game.find("dz:draw:discovery:1").getQuantity(), 1)
                self.assertEqual(self.game.bank.getQuantity(), 1)

    def test_custom_prints_keep_their_shape_and_leave_room_for_the_spice(self):
        self.board()
        self.blow(dict(kind="custom", type="token-plate", id="square", name="Square", spot=[244, 244],
                       territory="hill", front="/published/tiles/a/face.jpg", back="/published/tiles/a/back.jpg"),
                  single=True)
        self.flip()
        self.flip()
        square = self.game.find("dz:blow:square")
        self.assertEqual(square.data.CustomImage.CustomTile.Type, 0)
        self.assertEqual(square.data.CustomImage.ImageSecondaryURL,
                         "https://dune.zone/api/tts/v1/images/tiles/a/back.jpg")
        p = square.getPosition()
        self.assertGreater(p.x**2 + p.z**2, 1)
        self.assertEqual(self.game.find("dz:spice").getPosition().x, 0)

    def test_bad_marker_art_and_marks_on_an_unrelated_board_are_manual(self):
        self.board()
        self.blow(dict(kind="mine", id="mine4", spot=[244, 244], front="invalid", back="invalid"), mine=True)
        self.flip()
        self.assertIn("by hand", self.game.notice)
        self.assertFalse(self.game.play.weather.blow)
        self.assertEqual(self.game.bank.getQuantity(), 1)
        self.setUp()
        self.board()
        self.blow(dict(kind="custom", id="extra", spot=[366, 244],
                       front="/published/tiles/a/face.jpg", back="/published/tiles/a/back.jpg"), board="other")
        self.flip()
        self.assertIn("by hand", self.game.notice)
        self.assertEqual(self.game.bank.getQuantity(), 1)

    def test_failed_draw_cannot_replay_an_already_placed_marker(self):
        self.board()
        self.discovery_stock("hiereg")
        self.blow(dict(kind="discovery", key="hiereg", id="back", territory="valley", spot=[366, 244]))
        self.flip()
        self.lua.execute("bank.takeObject = function() error('Interrupted') end")
        self.flip()
        self.assertIn("by hand", self.game.notice)
        self.assertFalse(self.game.play.weather.blow)
        self.assertFalse(self.game.dropCoin(0, 0))
        self.assertEqual(self.game.find("dz:draw:discovery:1").getQuantity(), 0)

    def test_out_of_stock_after_reveal_can_be_skipped_without_spending_spice(self):
        self.board()
        self.discovery_stock("hiereg")
        self.blow(dict(kind="discovery", key="hiereg", id="back", territory="valley", spot=[366, 244]))
        self.flip()
        self.game.find("dz:draw:discovery:1").takeObject()
        self.flip()
        self.assertIn("discovery", self.game.notice)
        self.assertTrue(self.game.play.weather.blow)
        self.game.turnCoin()
        self.assertFalse(self.game.play.weather.blow)
        self.assertEqual(self.game.bank.getQuantity(), 1)

    def test_a_staged_effect_still_needs_a_second_flip(self):
        self.board()
        staged = self.card("peekA", SPICE + '|{"effect":{"amount":1,"territories":["hill"]}}')
        self.flip()
        self.check_card(staged, "first", down=False)
        self.assertEqual(self.game.play.weather.blow.amount, 1)
        self.assertEqual(self.game.bank.getQuantity(), 1)
        self.flip()
        self.assertEqual(self.game.bank.getQuantity(), 0)
        self.assertFalse(self.game.play.weather.blow)
        self.assertTrue(self.game.play.weather.second)

    def test_phase_changes_and_reload_keep_each_pending_effect_until_used(self):
        self.board()
        g = self.game
        self.lua.execute('play.phases = {{id="storm"}, {id="spice-blow"}}')
        storm = self.card("storm", 'dz:supply:storm|{"effect":3}')
        spice = self.card("spice", SPICE + '|{"effect":{"amount":1,"territories":["hill"]}}')
        g.phase(2)
        self.flip()
        g.phase(3)
        g.turnCoin()
        self.flip()
        self.check_card(spice, "second", down=False)
        self.lua.execute("play = JSON.decode(JSON.encode(play))")
        self.assertEqual(g.phase(2), "Move 3 sectors")
        self.assertEqual((g.moved, g.bank.getQuantity()), (0, 1))
        self.flip()
        self.assertEqual(g.phase(3), "Place 1 spice")
        self.flip()
        self.assertEqual(g.phase(2), "Return storm card")
        self.flip()
        self.check_card(storm, "storm")
        self.assertEqual(g.phase(3), "Spice blow   /   A")
        self.assertEqual(g.phase(2), "Storm deck")
        self.assertEqual((g.moved, g.bank.getQuantity()), (3, 0))

    def test_replacing_a_discard_with_an_identical_print_cancels_the_effect(self):
        old = self.card("storm", 'dz:supply:storm|{"effect":3}')
        self.game.phase(1)
        self.flip()
        self.game.phase(2)
        old.destruct()
        replacement = self.card("used", 'dz:supply:storm|{"effect":3}', down=False)
        self.game.phase(1)
        self.flip()
        self.assertIn("discard changed", self.game.notice)
        self.assertEqual(self.game.moved, 0)
        self.check_card(replacement, "used", down=False)
        self.assertFalse(self.game.play.weather.move)

    def test_card_landing_after_a_phase_change_still_needs_a_deliberate_flip(self):
        g = self.game
        self.card("storm", 'dz:supply:storm|{"effect":2}', count=3)
        g.phase(1)
        g.flipCoin()
        g.phase(2)
        g.flush()
        self.assertEqual(g.moved, 0)
        self.assertEqual(g.phase(1), "Move 2 sectors")
        self.flip()
        self.assertEqual(g.moved, 2)

    def test_card_merged_into_the_discard_must_match_by_identity_and_effect(self):
        note = SPICE + '|{"effect":{"amount":1,"territories":["hill"]}}'
        for changed in ("guid", "effect", None):
            with self.subTest(changed=changed):
                self.setUp()
                self.board()
                prior = self.card("first", down=False)
                draw = self.card("spice", note)
                self.flip()
                self.game.phase(1)
                guid = draw.getGUID()
                prior.destruct()
                draw.destruct()
                pile = self.card("first", note, down=False, count=2)
                member = pile.data.ContainedObjects[2]
                member.GUID = "other" if changed == "guid" else guid
                member.GMNotes = SPICE if changed == "effect" else note
                self.game.phase(0)
                self.flip()
                self.assertEqual(self.game.bank.getQuantity(), 1 if changed else 0)
                if changed:
                    self.assertIn("discard changed", self.game.notice)

    def test_redrawing_the_same_card_on_the_other_pile_retires_the_first_offer(self):
        self.board()
        g = self.game
        draw = self.card("spice", SPICE + '|{"effect":{"amount":1,"territories":["hill"]}}')
        self.flip()
        g.phase(2)
        p = self.location("spice")
        draw.setPosition(self.lua.table(p.x, 1, p.z))
        draw.setRotation(self.lua.table(0, 180, 180))
        g.turnCoin()
        self.flip()
        self.check_card(draw, "second", down=False)
        self.flip()
        self.assertEqual(g.bank.getQuantity(), 0)
        self.assertEqual(g.phase(0), "Spice blow   /   A")
        self.assertFalse(g.play.weather.blow)

    def test_storm_ignores_both_eyes(self):
        self.game.play.phaseStep = 1
        a, b = self.card("peekA"), self.card("peekB", count=2)
        storm = self.card("storm", 'dz:supply:storm|{"effect":3}')
        self.flip()
        self.check_card(storm, "used", down=False)
        self.assertEqual(self.game.play.weather.move, 3)
        self.check_card(a, "peekA")
        self.check_card(b, "peekB")


if __name__ == "__main__":
    unittest.main()
