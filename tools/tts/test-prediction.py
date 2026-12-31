"""Exercise private predictions and physical reveals in the compiled save."""

import json
import math
import unittest
from xml.etree import ElementTree

from lupa.lua52 import LuaRuntime

from compiled_table import fixture_script, fresh_save, static_url
from test import TABLE, choose_prediction, finish_setup, prediction_buttons, responses, to_python


def prediction_seats(fixtures, count, faction_name):
    rows = fixtures["rulesets/r"]["factions"]
    rows[2:] = []
    for letter in "efghijklmnopqr"[:count-2]:
        row = dict(rows[1], id=letter * 32, name=letter, slug=letter, familyId=letter)
        rows.append(row)
        fixtures["factions/" + row["id"]] = fixtures["factions/" + rows[1]["id"]]
    # Rotate the predicting chair as well as changing the size of the table.
    rows[0], rows[-1] = rows[-1], rows[0]
    if faction_name:
        rows[0]["name"] = faction_name
    return rows


def prediction_cards(faction, leaders):
    faction["prediction"] = "/published/cards/test/prediction.jpg"
    back = "/published/cards/test/back.jpg"
    faction["cardbacks"] = dict(prediction=back, traitor=back)
    names = [str(i) for i in range(leaders)]
    faction["data"]["leaders"] = [dict(memberId=name, name=name) for name in names]
    for kind in ("leaders", "traitors"):
        faction[kind] = [dict(memberId=name, front=f"/published/{kind}/test/{name}.jpg") for name in names]
    forecast = faction["data"]["extraPhases"][0]
    faction["data"]["extraPhases"] = [dict(forecast, id="first", before="traitors"), forecast]
    return forecast


class PredictionTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.save = fresh_save()

    def deal(self, count, leaders, paired=False, faction_name=None):
        fixtures = responses()
        rows = prediction_seats(fixtures, count, faction_name)
        faction = fixtures["factions/" + rows[-1]["id"]]
        forecast = prediction_cards(faction, leaders)
        if paired:
            faction["emblemObj"] = "/obj/emblem/bene-gesserit.obj"
            other = fixtures["factions/" + rows[0]["id"]]
            other["emblemObj"] = "/obj/emblem/atreides.obj"
            other["prediction"], other["cardbacks"] = faction["prediction"], faction["cardbacks"]
            other["data"]["extraPhases"] = [dict(forecast, id="first", before="traitors"),
                                            dict(forecast, id="manual", type="instruction")]

        self.lua = lua = LuaRuntime()
        game = lua.globals()
        game.fetch = lambda key: json.dumps(fixtures[key])
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE)
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))
        self.table = lua.execute(fixture_script(self.save) + "\nreturn Tabletop")
        picks = [dict(id=row["id"], seat=i, ready=True) for i, row in enumerate(rows, 1)]
        game.onLoad(json.dumps(dict(stage="swap", count=count, rule="kiss", picks=picks)))
        game.flush()
        game.flip(game.find("dz:swap:start"))
        return game

    def seat_predictor(self, game):
        owner = json.loads(game.onSave())["seats"][-1]
        game.Player[owner].seated = True
        game.Player[owner].steam_id = "predictor"
        game.onPlayerChangeColor(owner)
        game.flush()
        return owner

    def test_only_the_predictor_can_lock_a_choice(self):
        game = self.deal(2, 5)
        self.assertFalse(game.stormXml)
        owner = self.seat_predictor(game)
        panel = ElementTree.fromstring(game.stormXml)
        self.assertEqual(panel.get("visibility"), owner)
        self.assertEqual(set(prediction_buttons(game)), {"pick1", "pick2", "minus", "plus", "confirm"})
        for button in panel.iter("Button"):
            self.assertEqual(button.get("onClick"), "choosePrediction")
        self.assertEqual(panel.find(".//Button[@interactable='false']").text, "Lock prediction")
        # A player watching asset requests sees the same choices for every answer.
        assets = to_python(game.uiAssets)
        urls = {asset["name"]: asset["url"] for asset in assets}
        self.assertTrue(urls["predictionBase"].endswith("/prediction.png?shape=plan"))
        for name in ("token1", "token2", "mark1", "mark2"):
            self.assertTrue(urls[name].endswith("/token.png?shape=plan"))
        for i in range(10):
            self.assertEqual(urls[f"digit{i}"], static_url(f"/obj/prediction/digit-{i}.png"))
        choose_prediction(game, "White", "pick1", "plus", "confirm")
        choose_prediction(game, owner, "minus", "confirm")
        self.assertIn("Choose a faction", game.stormXml)
        self.assertIn("Turn 1", game.stormXml)
        choose_prediction(game, owner, "pick2", "plus", "plus", "minus")
        self.assertIn('image="mark2"', game.stormXml)
        self.assertIn('image="digit2"', game.stormXml)
        self.assertEqual(to_python(game.uiAssets), assets)
        choose_prediction(game, "White", "confirm")
        game.flip(game.find("dz:setup:coin"))
        row = json.loads(game.onSave())["predictions"]["rows"][0]
        self.assertNotIn("choice", row)
        self.assertFalse(row.get("sealed"))
        self.assertFalse(any(o.getGMNotes().startswith("dz:prediction:") for o in game.getObjects().values()))
        choose_prediction(game, owner, "confirm")
        self.assertFalse(game.stormXml)
        row = json.loads(game.onSave())["predictions"]["rows"][0]
        self.assertEqual((row["choice"], row["turn"], row["sealed"]), (2, 2, True))
        card = game.find("dz:prediction:1:seal")
        self.assertTrue(card.is_face_down)
        self.assertEqual(card.type, "Card")
        self.assertFalse(card.data.Hands)
        self.assertEqual(card.data.Nickname, f"{owner} prediction")
        self.assertFalse(card.xml)

    def test_hotseat_redraw_preserves_the_owners_draft(self):
        game = self.deal(2, 5)
        owner = self.seat_predictor(game)
        choose_prediction(game, owner, "pick1", "plus")
        for active, previous in ((game.Player.White, game.Player[owner]), (game.Player[owner], game.Player.White)):
            game.stormXml = ""
            game.onPlayerTurn(active, previous)
            game.flush(2)
            self.assertEqual(ElementTree.fromstring(game.stormXml).get("visibility"), owner)
            self.assertIn('image="mark1"', game.stormXml)
            self.assertIn("Turn 2", game.stormXml)
        choose_prediction(game, owner, "confirm")
        game.onPlayerTurn(game.Player.White, game.Player[owner])
        game.flush()
        self.assertFalse(game.stormXml)

    def test_homebrew_name_in_both_tooltip_and_selection(self):
        name = 'House "Blue" & Co.'
        game = self.deal(2, 5, faction_name=name)
        owner = self.seat_predictor(game)
        button = prediction_buttons(game)["pick1"]
        panel = ElementTree.fromstring(game.stormXml)
        self.assertEqual(panel.find(f".//Button[@id='{button}']").get("tooltip"), name)
        choose_prediction(game, owner, "pick1")
        self.assertIn(name, [t.text for t in ElementTree.fromstring(game.stormXml).iter("Text")])

    def test_replacement_cannot_inherit_or_confirm_the_previous_draft(self):
        game = self.deal(2, 5)
        owner = self.seat_predictor(game)
        player = game.Player[owner]
        choose_prediction(game, owner, "pick2", "plus")
        old = prediction_buttons(game)
        player.steam_id = "new-player"
        game.onPlayerChangeColor(owner)
        # An in-flight click can land before the delayed redraw.
        game.choosePrediction(player, "", old["confirm"])
        game.flush(2)
        self.assertIn("Choose a faction", game.stormXml)
        self.assertIn("Turn 1", game.stormXml)
        self.assertNotEqual(old, prediction_buttons(game))
        choose_prediction(game, owner, "pick1")
        game.choosePrediction(player, "", old["confirm"])
        self.assertTrue(game.stormXml)
        player.seated = False
        game.onPlayerDisconnect(player)
        game.flush()
        self.assertFalse(game.stormXml)
        player.seated = True
        game.onPlayerConnect()
        game.flush()
        self.assertIn("Choose a faction", game.stormXml)

    def test_disconnect_clears_an_anonymous_draft_before_the_roster_changes(self):
        game = self.deal(2, 5)
        owner = json.loads(game.onSave())["seats"][-1]
        player = game.Player[owner]
        player.seated, player.steam_id = True, "0"
        game.onPlayerChangeColor(owner)
        game.flush()
        choose_prediction(game, owner, "pick2", "plus")
        previous = prediction_buttons(game)
        game.onPlayerDisconnect(player)
        game.choosePrediction(player, "", previous["confirm"])
        self.assertFalse(game.stormXml)
        self.assertFalse(json.loads(game.onSave())["predictions"]["rows"][0].get("sealed"))

        # A new guest can occupy the same color before TTS refreshes the roster.
        game.onPlayerChangeColor(owner)
        game.flush(2)
        self.assertIn("Choose a faction", game.stormXml)
        self.assertIn("Turn 1", game.stormXml)
        self.assertNotEqual(previous, prediction_buttons(game))
        choose_prediction(game, owner, "pick1", "confirm")
        game.onPlayerDisconnect(player)
        game.flush(2)
        row = json.loads(game.onSave())["predictions"]["rows"][0]
        self.assertEqual((row["choice"], row["turn"], row["sealed"]), (1, 1, True))

    def test_private_peek_and_public_reveal_survive_reload(self):
        game = self.deal(2, 5)
        owner = self.seat_predictor(game)
        choose_prediction(game, owner, "pick1", "plus")
        game.onLoad(game.onSave())
        game.flush()
        self.assertIn("Choose a faction", game.stormXml)
        self.lua.execute("broadcasts = {}; function printToAll(message) table.insert(broadcasts, message) end")
        choose_prediction(game, owner, "pick1", *(["plus"] * 11), "confirm")
        self.assertEqual(to_python(game.broadcasts), [f"{owner} sealed a prediction."])
        card = game.find("dz:prediction:1:seal")
        guid = card.getGUID()
        game.onLoad(game.onSave())
        game.flush()
        self.assertFalse(game.stormXml)
        self.assertEqual(game.find("dz:prediction:1:seal").getGUID(), guid)
        game.turn(card, 15, "White")
        self.assertFalse(card.xml)
        game.rotate(card, 15, False, owner, 1)
        self.assertEqual(ElementTree.fromstring(card.xml).get("visibility"), owner)
        self.assertIn('image="mark1"', card.xml)
        self.assertIn('image="digit1"', card.xml)
        self.assertIn('image="digit2"', card.xml)
        game.flush()
        self.assertFalse(card.xml)
        card.zones[1] = next(o for o in game.getObjects().values()
                             if o.getGMNotes() == "dz:private" and o.data.FogColor == owner)
        game.rotate(card, 0, True, owner)
        game.flip(card)
        self.assertTrue(card.is_face_down)
        self.assertFalse(card.xml)
        # Anyone can flip the card in public. The prediction still belongs
        # to its author, and a previous peek timer cannot clear the face.
        card.zones[1] = None
        game.rotate(card, 15, False, owner, 1)
        game.flip(card)
        self.assertFalse(card.is_face_down)
        self.assertTrue(card.data.Nickname.startswith(f"{owner} predicted "))
        self.assertIn("Blue / Gold", card.data.Nickname)
        self.assertTrue(card.data.Nickname.endswith("turn 12"))
        self.assertIn(card.data.Nickname, game.broadcasts[len(game.broadcasts)])
        public = card.xml
        self.assertNotIn("visibility", public)
        self.assertIn('image="mark1"', public)
        self.assertIn('image="digit1"', public)
        self.assertIn('image="digit2"', public)
        card.UI.setXml("")
        game.onLoad(game.onSave())
        game.flush()
        self.assertEqual(game.find("dz:prediction:1:seal").xml, public)

    def test_old_dials_resume_in_the_picker(self):
        game = self.deal(2, 5)
        owner = self.seat_predictor(game)
        saved = json.loads(game.onSave())
        saved["predictions"]["rows"][0].update(choice=1, turn=8)
        self.lua.execute("""
            for _, kind in ipairs({"faction", "turn"}) do
                spawnObjectData({data={Name="backgammon_piece_white", GMNotes="dz:prediction:1:" .. kind}})
            end
        """)
        game.onLoad(json.dumps(saved))
        game.flush()
        self.assertFalse(any(o.getGMNotes().startswith("dz:prediction:") for o in game.getObjects().values()))
        self.assertIn('image="mark1"', game.stormXml)
        self.assertIn("Turn 8", game.stormXml)
        choose_prediction(game, owner, "confirm")
        self.assertTrue(game.find("dz:prediction:1:seal").is_face_down)

    def test_prediction_medallions_follow_the_declaring_seat_after_reload(self):
        game = self.deal(2, 5, paired=True)
        emblems = {1: "/obj/emblem/atreides.obj", 2: "/obj/emblem/bene-gesserit.obj"}
        saved = json.loads(game.onSave())
        steps = saved["opening"]["steps"]
        self.assertEqual([s.get("id") for s in steps[:2]], ["first", "first"])
        def face(tag):
            attachments = game.find(tag).getAttachments()
            self.assertEqual(len(attachments), 1)
            return attachments[1].gm_notes
        for i, step in enumerate(steps, 1):
            if step["kind"] == "prediction":
                self.assertEqual(face(f"dz:phase:{i}"), emblems[step["seat"]])
                step["symbol"] = "/vector/icon/mentat.svg"
            if step["kind"] == "instruction":
                self.assertEqual(face(f"dz:phase:{i}"), "/obj/icon/mentat.obj")
        self.assertEqual(face("dz:setup:coin"), emblems[steps[0]["seat"]])
        saved["inlays"].reverse()
        game.onLoad(json.dumps(saved))
        game.flush()
        self.seat_predictor(game)
        for i, step in enumerate(steps[:2]):
            self.assertEqual(face("dz:setup:coin"), emblems[step["seat"]])
            self.assertEqual(face(f"dz:phase:{i+1}"), emblems[step["seat"]])
            owner = saved["seats"][step["seat"] - 1]
            self.assertEqual(ElementTree.fromstring(game.stormXml).get("visibility"), owner)
            choose_prediction(game, owner, "pick1", "confirm")
            game.flip(game.find("dz:setup:coin"))

    def test_slow_mesh_cannot_cover_the_next_predictor(self):
        lua = LuaRuntime()
        lua.globals().decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        lua.execute(TABLE)
        lua.execute(fixture_script(self.save) + """
            local coin = spawnObjectData({data={Name="backgammon_piece_white",Transform={posX=0,posY=1,posZ=1}}})
            Phase.style(coin, {symbol="/obj/emblem/atreides.obj", before="traitors"})
            Phase.style(coin, {symbol="/obj/emblem/bene-gesserit.obj", before="traitors"})
            flush()
            local faces = coin.getAttachments()
            assert(#faces == 1 and faces[1].gm_notes == "/obj/emblem/bene-gesserit.obj")
        """)

    def check_seal_clearance(self, game, owner, count, seals):
        first, second = seals
        zone = next(o for o in game.getObjects().values()
                    if o.getGMNotes() == "dz:private" and o.data.FogColor == owner)
        hand = next(o for o in game.Hands.getHands().values() if o.data.FogColor == owner)
        angle = math.radians(zone.getRotation().y)

        def local_offset(card, piece):
            p, origin = card.getPosition(), piece.getPosition()
            dx, dz = p.x - origin.x, p.z - origin.z
            return (dx * math.cos(angle) - dz * math.sin(angle),
                    dx * math.sin(angle) + dz * math.cos(angle))

        def offset(card, piece):
            return tuple(map(abs, local_offset(card, piece)))

        # The native card measures 2.5 by 3.5 inches at full scale.
        self.assertGreater(offset(first, second)[1], 3.5 * first.getScale().z)
        for card in (first, second):
            w, h = 1.25 * card.getScale().x, 1.75 * card.getScale().z
            x, z = offset(card, zone)
            self.assertLess(x + w, zone.getScale().x / 2)
            self.assertLess(z + h, zone.getScale().z / 2)
            self.assertGreater(offset(card, hand)[1], h + hand.getScale().z / 2)
            scale = self.table.scale(count)
            # A returned card and the traitor deck both use full-size cards.
            for center, half_width in ((-3.48, 1.17), (-5.04, 1.25)):
                self.assertGreater(x - w, (abs(center) + half_width) * scale)
            # The items case and spice reserve share the leader rail.
            local_x, local_z = local_offset(card, zone)
            local_z -= zone.getScale().z / 2 - 5.7 * scale
            self.assertLess(local_x, 0)
            self.assertGreater(3.48 * scale - local_z - h, 0.90 * scale)
            wheel = game.find(f"dz:wheel:{owner}:advanced")
            wheel_x, wheel_z = offset(card, wheel)
            self.assertGreater(math.hypot(max(0, wheel_x - w), max(0, wheel_z - h)),
                               2.25 * wheel.getScale().x)
            for piece in (game.find(f"dz:dial:{owner}:0"), game.find(f"dz:dial:{owner}:1")):
                x, z = offset(card, piece)
                clearance = math.hypot(max(0, x - w), max(0, z - h))
                self.assertGreater(clearance, piece.getScale().x, piece.getGMNotes())

    def test_two_seals_clear_each_other_and_fit_behind_the_shield(self):
        for count, leaders in ((2, 5), (6, 6), (16, 8)):
            with self.subTest(count=count, leaders=leaders):
                game = self.deal(count, leaders)
                owner = self.seat_predictor(game)
                coin = game.find("dz:setup:coin")
                buttons = prediction_buttons(game)
                self.assertIn(f"pick{count}", buttons)
                choose_prediction(game, owner, "pick1", "confirm")
                first = game.find("dz:prediction:1:seal")
                game.flip(coin)
                game.flip(coin)
                case = game.find("More decks and tokens")
                self.assertTrue(any(deck.GMNotes == "dz:traitors" for deck in case.data.ContainedObjects.values()))
                self.assertFalse(any(piece.getGMNotes() == "dz:traitors" for piece in game.getObjects().values()))
                choose_prediction(game, owner, f"pick{count}", *(["plus"] * 8))
                game.choosePrediction(game.Player[owner], "", buttons["confirm"])
                self.assertTrue(game.stormXml)
                choose_prediction(game, owner, "confirm")
                self.assertFalse(first.isDestroyed())
                second = game.find("dz:prediction:2:seal")
                finish_setup(game, owner)
                rows = json.loads(game.onSave())["predictions"]["rows"]
                self.assertEqual([(r["turn"], r["choice"]) for r in rows if r["sealed"]], [(1, 1), (9, count)])
                self.check_seal_clearance(game, owner, count, (first, second))


if __name__ == "__main__":
    unittest.main()
