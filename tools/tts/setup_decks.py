"""Visibility and arrival order of the supply decks and their trays."""

import json

from setup_fixtures import SETUP_COIN, LEADERS, SEATS, position_xz, setup_data
from test import to_python


FIRST_HILL = "dz:terrain:1"
SECOND_HILL = "dz:terrain:2"
MAP = "dz:map"
TREACHERY_DECK = "dz:supply:treachery"


SUPPLY = {"treachery", "spice", "storm"}


def supply_role(deck):
    return deck.getGMNotes().split("|")[0].split(":")[-1]


def add_draws(fixtures):
    for name, kind, slot, family in [
        ("customs", "token-tech", "techToken", "gear-tokens"),
        ("hiereg", "token-disc", "discovery", "round-tokens"),
        ("smuggler", "token-disc", "discovery", "round-tokens"),
    ]:
        asset = {"type": kind, "slug": name, "name": name, "id": name}
        fixtures["rulesets/r"]["slots"].append({"slot": slot, "asset": asset})
        art = f"/published/{family}/{name}/token.jpg"
        fixtures[f"assets/{kind}/{name}"] = {"asset": asset, "front": art, "back": art, "backMode": "same"}


class SetupDecks:
    def supply_decks(self):
        return [o for o in self.game.getObjects().values() if o.getGMNotes().startswith("dz:supply:")]

    def check_tray_tags(self, tags, trays):
        self.assertEqual(sum(tag.startswith("dz:bay:tray:") for tag in tags), trays)
        self.assertEqual(sum(tag.startswith("dz:preload:bay:tray:") for tag in tags), 12 - trays)
        for prefix in ("dz:bay:", "dz:preload:bay:"):
            self.assertNotIn(prefix + "count", tags)
            self.assertNotIn(prefix + "auction", tags)
        self.assertFalse(any(tag.startswith(("dz:bidder:", "dz:auction:")) for tag in tags))

    def check_slots(self, slots, trays):
        for piece in self.game.getObjects().values():
            tag = piece.getGMNotes()
            if not tag.startswith(("dz:bay:", "dz:preload:bay:")):
                continue
            slot = tag.split("bay:")[1]
            self.assertEqual(slots.setdefault(slot, piece.getGUID()), piece.getGUID())
            if not trays:
                self.assert_parked(piece)
        self.assertEqual(len(slots), 12)

    def check_visible_deck(self, deck, role, trays):
        self.assertEqual(to_python(deck.getScale()), {"x": 0.9, "y": 0.9, "z": 0.9})
        self.assertTrue(deck.is_face_down)
        self.assertTrue(deck.interactable)
        self.assertFalse(deck.getLock())
        self.assertNotIn("Grey", deck.hidden.values())
        self.assertGreater(deck.getPosition().y, 0)
        if role == "treachery":
            target = (-19.03, 3.34) if trays else (0, 4)
            self.assertEqual(position_xz(deck), target)

    def check_supply(self, packs, slots, visible, trays):
        g = self.game
        decks = self.supply_decks()
        self.assertCountEqual([supply_role(o) for o in decks], SUPPLY)
        self.check_tray_tags([o.getGMNotes() for o in g.getObjects().values()], trays)
        self.check_slots(slots, trays)
        for deck in decks:
            role = supply_role(deck)
            self.assertEqual(packs.setdefault(role, deck.getGUID()), deck.getGUID())
            if role not in visible:
                self.assert_parked(deck)
                self.check_hidden_pile(deck)
            else:
                self.check_visible_deck(deck, role, trays)
        for key in ("dz:case", "dz:bank"):
            self.assertGreater(g.find(key).getPosition().y, 0)

    def test_setup_decks_wait_for_their_steps_and_keep_the_same_cards_after_reload(self):
        self.check_deal()
        g = self.game
        packs, slots = {}, {}
        reserve = g.find("dz:troop:1:1")
        hill = g.find(FIRST_HILL)

        self.check_supply(packs, slots, set(), 0)
        g.turn(g.find(SETUP_COIN), 15)
        self.check_supply(packs, slots, {"treachery"}, 0)
        saved = g.onSave()
        g.interrupt()
        self.load(saved)
        g.flush()
        self.check_supply(packs, slots, {"treachery"}, 0)
        g.turn(g.find(SETUP_COIN), 15)
        self.check_supply(packs, slots, SUPPLY, 12)  # Forecast can still precede troop placement.
        for piece in (reserve, hill):
            self.assert_parked(piece)
        self.assertIsNone(g.find(TREACHERY_DECK).shuffles)  # Last card, no deck.
        g.turn(g.find(SETUP_COIN), 15)
        self.check_supply(packs, slots, SUPPLY, 12)
        for piece in (reserve, hill):
            self.assertEqual(g.find(piece.getGMNotes()).getGUID(), piece.getGUID())
            self.assertFalse(list(piece.hidden.values()))
            self.assertGreater(piece.getPosition().y, 0)

    def check_hidden_pile(self, deck):
        # A Hotseat switch can drop the visibility mask. The pile must
        # still fit inside the table, clear of the felt and the rim.
        p = deck.getPosition()
        self.assertLess(p.x**2 + p.z**2, 27**2)
        self.assertTrue(-2 < p.y < 0)
        self.assertLessEqual(max(deck.getScale().values()), 0.001)

    def reload_unmasked_decks(self, decks):
        g = self.game
        saved = g.onSave()
        g.interrupt()
        for deck in decks.values():
            deck.setInvisibleTo({})
            deck.interactable = True
        self.load(saved)
        g.flush()
        for deck in decks.values():
            self.assert_parked(deck)
            deck.setInvisibleTo({})
            self.check_hidden_pile(deck)

    def test_reload_moves_old_off_table_decks_inside_without_losing_their_scale(self):
        fixtures = setup_data()
        wells = {"treachery": (-19.03, 3.34), "storm": (19.03, -3.34), "spice": (19.03, 6.68)}
        for role in wells:
            fixtures["assets/deck/" + role]["members"][0]["count"] = 4
        self.new_table(fixtures)
        self.check_deal()
        g = self.game
        decks = {supply_role(d): d for d in self.supply_decks()}
        self.assertCountEqual(decks, wells)
        for role, deck in decks.items():
            self.check_hidden_pile(deck)
            deck.memo = "dz:stowed:" + json.dumps([1.15, False, "", *wells[role]])
            deck.setPosition({1: 42, 2: -5, 3: 42})
            deck.setScale({1: 0.8, 2: 0.9, 3: 1.0})

        for _ in range(2):
            self.reload_unmasked_decks(decks)

        g.turn(g.find(SETUP_COIN), 15)
        draw = decks["treachery"]
        self.assertEqual(to_python(draw.getScale()), {"x": 0.8, "y": 0.9, "z": 1.0})
        self.assertEqual(position_xz(draw), (0, 4))
        for role in ("storm", "spice"):
            self.check_hidden_pile(decks[role])
        self.check_deck_wells(decks, wells)

    def check_deck_wells(self, decks, wells):
        g = self.game
        g.turn(g.find(SETUP_COIN), 15)
        for role, deck in decks.items():
            self.assertFalse(deck.isDestroyed())
            self.assertFalse(deck.getLock())
            self.assertTrue(deck.interactable)
            self.assertTrue(deck.is_face_down)
            self.assertEqual(deck.getQuantity(), 4)
            self.assertEqual(to_python(deck.getScale()), {"x": 0.8, "y": 0.9, "z": 1.0})
            self.assertEqual(position_xz(deck), wells[role])

    def prepare_draw(self, draws):
        fixtures = setup_data()
        if draws:
            add_draws(fixtures)
        fixtures["assets/deck/treachery"]["members"][0]["count"] = 8
        self.new_table(fixtures)
        self.check_deal()
        g = self.game
        cases = [o for o in g.getObjects().values() if o.getGMNotes().startswith("dz:draw:")]
        for case in cases:
            self.assert_parked(case)
        g.turn(g.find(SETUP_COIN), 15)
        for case in cases:
            self.assert_parked(case)
        g.dealHands()
        self.deal("treachery")

    def start_draw_flight(self, *, draws=False):
        self.prepare_draw(draws)
        g = self.game
        deck, = [piece for piece in g.getObjects().values()
                 if piece.getGMNotes() == TREACHERY_DECK and piece.type == "Deck"]
        case = g.find("More decks and tokens")
        self.assertEqual((deck.getQuantity(), case.getPosition().x), (7, 0))
        before = deck.shuffles or 0
        g.enableClock()
        g.rotate(g.find(SETUP_COIN), 15, False, "White", 40)
        self.assertEqual(json.loads(g.onSave())["opening"]["shuffleOnArrival"], deck.getGUID())
        self.assertLess(-19.03, deck.getPosition().x)
        self.assertLess(deck.getPosition().x, 0)
        self.assertEqual(case.getPosition().x, 0)
        self.assertAlmostEqual(case.getPosition().z, -18.795 * (14.58 / 19.59))
        self.assert_parked(g.find("dz:tanks:rim"))
        tray = g.find("dz:bay:tray:treachery")
        self.assertGreater(tray.getPosition().x, -19.03)
        for piece in (deck, tray):
            self.assertTrue(piece.getLock())
            self.assertFalse(piece.interactable)
        self.assertEqual(deck.shuffles or 0, before)
        return deck, case, tray, before

    def check_arrival(self, deck, case, tray, before):
        g = self.game
        self.assertNotIn("shuffleOnArrival", json.loads(g.onSave())["opening"])
        self.assertEqual(deck.shuffles, before + 1)
        self.assertFalse(deck.getLock())
        self.assertTrue(deck.is_face_down)
        self.assertTrue(deck.interactable)
        self.assertEqual(deck.getQuantity(), 7)
        self.assertEqual(len(g.hands.White), 1)
        self.assertGreater(case.getPosition().x, 10)
        self.assertLess(case.getPosition().z, -10)
        self.assertEqual((case.getScale().x, case.getScale().y, case.getScale().z), (1, 1, 1))
        self.assertTrue(case.interactable)
        self.assertTrue(case.getLock())
        self.assertTrue(tray.getLock())
        self.assertFalse(tray.interactable)
        for piece in (deck, tray):
            self.assertEqual(position_xz(piece), (-19.03, 3.34))

    def wait_for_case(self, case):
        g = self.game
        for _ in range(120):
            self.assertEqual(case.getPosition().x, 0)
            self.assertAlmostEqual(case.getPosition().z, -18.795 * (14.58 / 19.59))
            g.flush(1)
            if case.getPosition().x > 0:
                break

    def test_trays_land_before_the_tanks_then_the_case_moves_and_the_draw_shuffles_once(self):
        flight = self.start_draw_flight()
        deck, case, tray, before = flight
        g = self.game
        rim, symbol = g.find("dz:tanks:rim"), g.find("dz:tanks:1")
        for _ in range(120):
            g.flush(1)
            if rim.getPosition().y > -5:
                break
        self.assertGreater(rim.getPosition().y, -5)
        self.assertLess(rim.getPosition().y, -0.5)
        self.assertEqual(tray.getPosition().x, -19.03)
        self.assertEqual(deck.shuffles, before + 1)
        self.assertFalse(deck.getLock())
        self.assertTrue(all(o.getPosition().y == -0.5 for o in g.getObjects().values()
                            if o.getGMNotes().startswith("dz:bay:tray:")))
        self.wait_for_case(case)
        self.assertTrue(0 < case.getPosition().x < 10)
        self.assertTrue(14.58 / 19.59 < case.getScale().x < 1)
        self.assertEqual(case.getScale().x, case.getScale().z)
        self.assertTrue(case.getLock())
        self.assertFalse(case.interactable)
        for piece in (rim, symbol):
            self.assertEqual(piece.getPosition().y, -0.5)
        self.assertEqual(deck.shuffles, before + 1)
        self.assert_parked(g.find(FIRST_HILL))
        g.flush()
        self.check_arrival(*flight)
        g.turn(g.find(SETUP_COIN), 15)
        self.check_arrival(*flight)

    def test_reload_during_the_draw_flight_finishes_one_shuffle(self):
        flight = self.start_draw_flight()
        g = self.game
        for _ in range(2):
            saved = g.onSave()
            g.interrupt()
            self.load(saved)
            g.flush()
            self.check_arrival(*flight)

    def wait_for_draws(self, case, draws):
        g = self.game
        for _ in range(300):
            if case.getPosition().x > 10 and case.interactable:
                break
            for draw in draws:
                self.assert_parked(draw)
            g.flush(1)
        self.assertGreater(case.getPosition().x, 10)
        self.assertTrue(case.interactable)

    def test_discovery_and_tech_cases_rise_together_when_the_deck_case_docks(self):
        _, case, _, _ = self.start_draw_flight(draws=True)
        g = self.game
        draws = [g.find(tag) for tag in ("dz:draw:tech", "dz:draw:discovery:1", "dz:draw:discovery:2")]
        self.wait_for_draws(case, draws)
        for draw in draws:
            self.assertFalse(list(draw.hidden.values()))
            self.assertAlmostEqual(draw.getPosition().y, case.getPosition().y - 0.08)
        g.flush(10)
        self.assertLess(draws[0].getPosition().y, case.getPosition().y)
        for draw in draws:
            self.assertAlmostEqual(draw.getPosition().y, draws[0].getPosition().y)
        saved = g.onSave()
        g.interrupt()
        self.load(saved)
        g.flush()
        for draw in draws:
            self.assertEqual(g.find(draw.getGMNotes()).getGUID(), draw.getGUID())
            self.assertTrue(draw.interactable)
            self.assertTrue(draw.getLock())
            p, center = draw.getPosition(), case.getPosition()
            self.assertGreater(p.x**2 + p.z**2, center.x**2 + center.z**2)
            self.assertAlmostEqual(p.y, center.y)

    def test_reload_before_new_trays_and_existing_draw_register_their_guids(self):
        flight = self.start_draw_flight()
        deck, _, tray, _ = flight
        g = self.game
        waiting = g.find("dz:bay:tray:waiting")
        saved = json.loads(g.onSave())
        for piece in (tray, waiting):
            saved["moving"].pop(piece.getGUID(), None)
        g.interrupt()
        self.execute("""
            local get = getObjectFromGUID
            function getObjectFromGUID(id) if id ~= delayed then return get(id) end end
        """)
        g.delayed = deck.getGUID()
        self.load(json.dumps(saved))
        g.delayed = None
        g.flush()
        self.check_arrival(*flight)
        self.assertEqual((waiting.getPosition().x, waiting.getPosition().z), (-21.36, 0))
        self.assertTrue(waiting.getLock())
        self.assertFalse(waiting.interactable)

    def test_fast_skip_waits_for_the_draw_to_finish_coming_to_center(self):
        self.check_deal()
        g = self.game
        g.enableClock()
        self.execute('find("dz:supply:treachery").isSmoothMoving = function() return true end')
        g.rotate(g.find(SETUP_COIN), 15, False, "White", 100)
        deck = g.find(TREACHERY_DECK)
        self.assertTrue(deck.getLock())
        g.rotate(g.find(SETUP_COIN), 15, False, "White", 40)
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)
        g.flush()
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 3)
        self.assertEqual(deck.getPosition().x, -19.03)
        self.assertFalse(deck.getLock())

    def test_treachery_appears_above_the_deal_spot_before_it_descends(self):
        self.check_deal()
        g = self.game
        g.enableClock()
        deck = g.find(TREACHERY_DECK)
        self.assert_parked(deck)
        # Native smooth moves need several frames. Check the first public
        # frame, before the draw could have crossed from its future slot.
        self.execute("""
            local deck = find("dz:supply:treachery")
            deck.setPositionSmooth = function(target)
                deck.isSmoothMoving = function() return true end
                Wait.frames(function()
                    deck.setPosition(target)
                    deck.isSmoothMoving = function() return false end
                end, 8)
            end
        """)
        g.rotate(g.find(SETUP_COIN), 15, False, "White", 0)
        for _ in range(300):
            g.flush(1)
            if not list(deck.hidden.values()):
                break
        self.assertFalse(list(deck.hidden.values()))
        p = deck.getPosition()
        self.assertEqual((p.x, p.z), (0, 4))
        self.assertTrue(deck.getLock())
        self.assertFalse(deck.interactable)
        g.flush()
        self.assertGreater(p.y, deck.getPosition().y)
        self.assertEqual(g.find(TREACHERY_DECK).getGUID(), deck.getGUID())
        self.assertTrue(deck.interactable)
        self.assertFalse(deck.getLock())

    def record_reveals(self, parts, first, frame):
        for piece in parts:
            tag = piece.getGMNotes()
            if list(piece.hidden.values()):
                self.assertNotIn(tag, first, "A visible part vanished during placement")
            else:
                first.setdefault(tag, frame)

    def test_placement_without_a_prediction_waits_for_the_case_then_reveals_the_map_once(self):
        fixtures = setup_data()
        fixtures["factions/" + "a" * 32]["data"]["extraPhases"] = []
        self.new_table(fixtures)
        g = self.game
        g.enableClock()
        self.check_deal()
        case = g.find("More decks and tokens")
        parts = [g.find(tag) for tag in (FIRST_HILL, SECOND_HILL, MAP, "dz:letters:1")]
        g.turn(g.find(SETUP_COIN), 15)
        for piece in parts:
            self.assert_parked(piece)
        g.rotate(g.find(SETUP_COIN), 15, False, "White", 0)
        first = {}
        for frame in range(720):
            g.flush(1)
            if case.getPosition().x > 10 and case.interactable:
                first.setdefault("docked", frame)
            self.record_reveals(parts, first, frame)
        for piece in parts:
            self.assertEqual(g.find(piece.getGMNotes()).getGUID(), piece.getGUID())
        self.assertLessEqual(first["docked"], first[FIRST_HILL])
        self.assertLess(first[FIRST_HILL], first[SECOND_HILL])
        self.assertLess(first[SECOND_HILL], first[MAP])
        self.assertLessEqual(first[MAP], first["dz:letters:1"])

    def test_skip_respects_a_private_or_ambiguous_draw(self):
        for mode in ("Fog", "Hand", "overlap"):
            with self.subTest(mode=mode):
                self.new_table(setup_data())
                self.check_deal()
                g = self.game
                g.turn(g.find(SETUP_COIN), 15)
                deck = g.find(TREACHERY_DECK)
                if mode == "overlap":
                    self.execute("""
                        second = spawnObjectData({data={Name="CardCustom", GMNotes="dz:supply:treachery",
                            Transform={posX=0,posY=1.6,posZ=4,rotZ=180}}})
                    """)
                else:
                    deck.zones[1] = self.execute(f'return {{type="{mode}"}}')
                g.turn(g.find(SETUP_COIN), 15)
                self.assertEqual(deck.getPosition().x, 0)
                if mode == "overlap":
                    self.assertEqual(g.second.getPosition().x, 0)

    def test_old_forces_first_opening_keeps_both_sides_out_during_treachery(self):
        self.check_deal()
        g = self.game
        saved = json.loads(g.onSave())
        setup = saved["opening"]
        saved["queue"] = saved.pop("later")
        setup.pop("cardsFirst", None)
        phases = {step["kind"]: step for step in setup["steps"]}
        setup["steps"] = [phases[key] for key in ("forces", "treachery", "storm")]
        setup["index"] = 1
        g.interrupt()
        self.load(json.dumps(saved))
        g.flush()
        tray = g.find("dz:bay:tray:storm")
        deck = g.find(TREACHERY_DECK)
        self.assertGreater(deck.getPosition().y, 0)
        g.turn(g.find(SETUP_COIN), 15)
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)
        self.assertEqual(tray.getGUID(), g.find("dz:bay:tray:storm").getGUID())
        self.assertFalse(deck.getLock())

    def test_completed_setup_removes_only_the_old_traitor_outline_and_caption(self):
        self.check_deal()
        game = self.game
        self.execute("""
            outline = spawnObjectData({data={Name="BlockSquare", GMNotes="dz:setup:slot"}})
            label = spawnObjectData({data={Name="3DText", GMNotes="dz:setup:label"}})
            note = spawnObjectData({data={Name="3DText", Nickname="Traitors"}})
        """)
        deck = game.find("dz:traitors")
        deck.setPosition({1: 13.95, 2: 1.15, 3: 13.95})
        position = to_python(deck.getPosition())
        saved = json.loads(game.onSave())
        saved["opening"]["index"] = len(saved["opening"]["steps"]) + 1
        saved["phaseStep"] = next(i for i, phase in enumerate(saved["phases"]) if phase["id"] == "bidding")
        game.interrupt()
        self.load(json.dumps(saved))
        game.flush()
        self.assertTrue(game.outline.isDestroyed())
        self.assertTrue(game.label.isDestroyed())
        self.assertFalse(game.note.isDestroyed())
        self.assertFalse(deck.isDestroyed())
        self.assertEqual(to_python(deck.getPosition()), position)
        self.assertEqual(deck.getQuantity(), len(LEADERS) * len(SEATS))
