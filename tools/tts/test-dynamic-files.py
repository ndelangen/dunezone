"""Use the compiled starter with different publications sharing the same file."""

import json
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fresh_save
from test import TABLE, finish_setup, responses, to_python


SITE = "https://dune.zone"
API = "/api/tts/v1/"
FIRST, SECOND = "a" * 32, "b" * 32


def file(letter, extension="jpg"):
    return "/published/files/" + letter * 64 + "." + extension


class TableFilesTest(unittest.TestCase):
    def setUp(self):
        self.data = responses()
        self.save = fresh_save()
        self.lua = lua = LuaRuntime()
        self.game = game = lua.globals()
        game.fetch = lambda key: json.dumps(self.data[key])
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE)
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))

    def load(self, saved=""):
        self.modules = self.lua.execute(self.save["LuaScript"] + """
            return {pieces=Pieces, leaders=Leaders, bids=BidCounts, plan=Plan, weather=Weather,
                view=PredictionView, get=get}
        """)
        self.game.onLoad(saved)
        self.game.flush()

    def test_slow_catalogue_falls_back_once_and_still_opens_the_game(self):
        url = SITE + API + "catalogue.json"
        for code in (0, 408, 503):
            with self.subTest(code=code):
                requests = []

                def read(path, done):
                    requests.append(path)
                    if path == url:
                        done(self.lua.table(response_code=200, text=json.dumps(self.data["catalogue"])))
                    else:
                        done(self.lua.table(response_code=code, is_error=code == 0))

                self.game.WebRequest.get = read
                self.load()
                self.assertEqual(requests, [url + "?files=1", url])
                self.assertEqual(self.game.find("dz:welcome:book:1").getName(), "KISS")

    def test_plain_catalogue_failure_and_missing_publications_stop_retrying(self):
        url = SITE + API + "catalogue.json"
        for code in (404, 502):
            with self.subTest(code=code):
                requests = []

                def read(path, done):
                    requests.append(path)
                    done(self.lua.table(response_code=code, is_error=True))

                self.game.WebRequest.get = read
                self.load()
                expected = [url + "?files=1"]
                if code == 502:
                    expected.append(url)
                self.assertEqual(requests, expected)

    def test_large_catalogue_keeps_the_first_response_and_collects_only_increasing_pages(self):
        self.load()
        url = SITE + API + "rulesets/r.json?files="
        paths = [f"/published/cards/{letter}/card.jpg" for letter in "abc"]
        for last in (2, 33, 2.5, None):
            with self.subTest(last=last):
                requests, results = [], []
                pages = [
                    dict(title="Original", files={paths[0]: file("a")}, nextFilePage=2),
                    dict(title="Other", files={paths[1]: file("b")}, nextFilePage=3),
                    dict(files={paths[2]: file("c")}, nextFilePage=last),
                ]

                def read(path, done):
                    requests.append(path)
                    done(self.lua.table(response_code=200, text=json.dumps(pages[len(requests) - 1])))

                self.game.WebRequest.get = read
                self.modules.get("rulesets/r", lambda data, code: results.append((data.title, code)))
                self.assertEqual(requests, [url + str(i) for i in (1, 2, 3)])
                self.assertEqual(results, [("Original", 200)])
                for path, letter in zip(paths, "abc"):
                    self.assertEqual(self.modules.pieces.image(path), SITE + file(letter))

    def test_failed_extra_page_keeps_the_catalogue_and_its_first_file_map(self):
        cover = "/user-images/" + "a" * 64 + ".jpg"
        data = self.data["catalogue"]
        data["rulesets"][0]["cover"] = cover
        data.update(files={cover: file("b")}, nextFilePage=2)
        requests = []

        def read(path, done):
            requests.append(path)
            if len(requests) == 1:
                done(self.lua.table(response_code=200, text=json.dumps(data)))
            else:
                done(self.lua.table(response_code=503))

        self.game.WebRequest.get = read
        self.load()
        self.assertEqual(requests, [SITE + API + "catalogue.json?files=" + i for i in "12"])
        book = self.game.find("dz:welcome:book:1")
        self.assertEqual(book.data.ChildObjects[1].CustomMesh.DiffuseURL, SITE + file("b"))

    def test_followup_pages_use_the_first_catalogue_snapshot_or_keep_the_original_links(self):
        self.load()
        base = SITE + API + "rulesets/r.json?files="
        snapshot = "1" * 64
        for scenario in ("changed", "expired", "same"):
            with self.subTest(scenario=scenario):
                requests, results = [], []
                path = "/published/cards/" + scenario + "/card.jpg"

                def read(url, done):
                    requests.append(url)
                    if len(requests) == 1:
                        data = dict(title="First", nextFilePage=2, fileSnapshot=snapshot)
                    elif scenario == "expired":
                        return done(self.lua.table(response_code=409))
                    else:
                        data = dict(files={path: file("b")}, fileSnapshot=snapshot if scenario == "same" else "2" * 64)
                    done(self.lua.table(response_code=200, text=json.dumps(data)))

                self.game.WebRequest.get = read
                self.modules.get("rulesets/r", lambda data, code: results.append((data.title, code)))
                self.assertEqual(requests, [base + "1", base + "2&snapshot=" + snapshot])
                self.assertEqual(results, [("First", 200)])
                expected = file("b") if scenario == "same" else path.replace("/published/", API + "images/")
                self.assertEqual(self.modules.pieces.image(path), SITE + expected)

    def test_cover_uses_an_original_or_repaired_file_and_rejects_bad_addresses(self):
        covers = ["/user-images/" + digit * 64 + ".jpg" for digit in "12345"]
        rows = [dict(id=str(i), slug=f"rule-{i}", name=f"Rule {i}", ready=True, cover=cover)
                for i, cover in enumerate(covers)]
        targets = [covers[0], file("a"), file("b", "obj"), "https://elsewhere.test/cover.jpg", "/published/files/a.jpg"]
        self.data["catalogue"].update(rulesets=rows, files=dict(zip(covers, targets)))
        self.load()
        for i, path in enumerate(covers):
            cover = self.game.find(f"dz:welcome:book:{i+1}").data.ChildObjects[1]
            expected = targets[i] if i < 2 else path.replace("/user-images/", API + "covers/")
            self.assertEqual(cover.CustomMesh.DiffuseURL, SITE + expected)

    def test_preview_uses_the_rounded_version_even_when_the_flat_file_is_cached(self):
        prediction = "/published/cards/test/prediction.jpg?v=two"
        token = "/published/faction-tokens/Amber/token.jpg?v=rev.jpg"
        shading = "skins/" + "1" * 64 + ".gf9.png"
        self.data["catalogue"]["files"] = {
            prediction: file("a"), token: file("b"), API + shading: file("c", "png"),
            API + "images/cards/test/prediction.png?v=two&shape=plan": file("d", "png"),
            API + "images/faction-tokens/Amber/token.png?v=rev.jpg&shape=plan": file("e", "png"),
        }
        self.load()
        self.assertEqual(self.modules.pieces.skin(self.lua.table(shading=shading)), SITE + file("c", "png"))
        card = self.lua.eval('{UI={setXml=function(xml, assets) cardAssets=assets end}}')
        roster = self.lua.table(self.lua.table(token=token))
        self.modules.view.peek(card, roster, self.lua.table(owner="White", front=prediction))
        urls = {entry.name: entry.url for entry in self.game.cardAssets.values()}
        self.assertEqual(urls["predictionBase"], SITE + file("d", "png"))
        self.assertEqual(urls["token1"], SITE + file("e", "png"))

    def add_faction_files(self):
        faction = self.data["factions/" + FIRST]
        faction["data"].update(extraPhases=[], leaders=[dict(memberId=name, name=name) for name in "AB"])
        leaders = [dict(memberId=name, front=f"/published/leaders/a/{name}.jpg?v=one") for name in "AB"]
        faction["leaders"] = leaders
        troops = faction["troops"][0]["front"]
        faction["files"] = {
            leaders[0]["front"]: file("a"), leaders[1]["front"]: file("a"),
            faction["token"]: file("b"), troops: file("c"),
            API + "images/faction-tokens/Amber/token.png?shape=plan": file("d", "png"),
            API + "images/faction-troops/v/t.png?shape=plan": file("e", "png"),
            API + "shield.obj": file("d", "obj"), API + "shield-foot.obj": file("e", "obj"),
            API + "shields/" + FIRST + ".png?v=" + faction["shieldRevision"]: file("f", "png"),
        }

    def add_treachery_files(self):
        deck = self.data["assets/deck/treachery"]
        faces = [f"/published/cards/{key}/card.jpg?v=two" for key in "12"]
        deck["members"] = [dict(front=front, count=1, asset=dict(type="card-treachery", data=dict(battlePriority=i)))
                           for i, front in enumerate(faces, 1)]
        deck["files"] = {faces[0]: file("1"), faces[1]: file("1"), deck["back"]: file("2")}
        return faces

    def check_terrain_and_shield(self):
        hill = self.game.find("dz:terrain:1").data.CustomMesh
        self.assertEqual(hill.MeshURL, SITE + file("c", "obj"))
        self.assertEqual(hill.DiffuseURL, SITE + file("b", "png"))
        shield = self.game.find("dz:shield:1").data.CustomMesh
        self.assertEqual(shield.MeshURL, SITE + file("d", "obj"))
        self.assertEqual(shield.ColliderURL, SITE + file("e", "obj"))
        self.assertEqual(shield.DiffuseURL, SITE + file("f", "png"))

    def check_leader_slots_and_dials(self):
        game = self.game
        for i, name in enumerate("AB", 1):
            leader = game.find(name)
            self.assertEqual(leader.data.CustomImage.ImageURL, SITE + file("a"))
            self.assertEqual(self.modules.leaders.slotFor(leader).index, i)

        crest = game.find("dz:faction:1")
        self.assertEqual(crest.data.CustomImage.ImageURL, SITE + file("b"))
        assets, _, _ = self.modules.bids.assets(self.lua.table(self.lua.table(faction=crest)))
        self.assertEqual(assets[1].url, SITE + file("d", "png"))
        wheel = self.lua.eval('{UI={setXml=function(xml, assets) dialAssets=assets end}}')
        ink = self.modules.plan.troop("White", 1, 0, 0)
        self.modules.plan.paint(wheel, "White", None, ink)
        self.assertEqual(game.dialAssets[1].url, SITE + file("e", "png"))

    def check_redeal(self, source, faces):
        self.assertEqual([card["front"] for card in source], faces)
        fresh = self.modules.pieces.deck("Treachery", self.lua.table_from(source, recursive=True))
        self.assertNotEqual(fresh.DeckIDs[1], fresh.DeckIDs[2])
        for card in fresh.ContainedObjects.values():
            sheet, = card.CustomDeck.values()
            self.assertEqual(sheet.FaceURL, SITE + file("1"))
            self.assertEqual(sheet.BackURL, SITE + file("2"))
            front, _ = self.modules.pieces.cardFaces(card, sheet)
            rank = self.modules.pieces.battlePriority(self.lua.table(memo=card.Memo))
            self.assertIn(f"/{rank}/card.jpg?v=two", front)

    def test_dials_leader_slots_and_redeals_survive_a_reload_without_catalogue_access(self):
        self.add_faction_files()
        faces = self.add_treachery_files()
        self.data["boards/plain"]["files"] = {API + "boards/b/0-skin.obj": file("c", "obj")}
        self.data["rulesets/r"]["files"] = {API + "images/custom-board-skins/x/skin.png?v=one": file("b", "png")}
        picks = [dict(id=key, seat=i, ready=True) for i, key in enumerate((FIRST, SECOND), 1)]
        self.load(json.dumps(dict(stage="swap", count=2, rule="kiss", picks=picks, skin="custom")))
        self.game.flip(self.game.find("dz:swap:start"))
        finish_setup(self.game)
        self.check_terrain_and_shield()

        saved = self.game.onSave()
        self.data.clear()
        self.load(saved)
        self.check_leader_slots_and_dials()
        self.check_redeal(json.loads(saved)["opening"]["treacherySource"], faces)

    def test_shared_storm_art_keeps_each_cards_own_effect_after_shuffling(self):
        faces = [f"/published/cards/{key}/card.jpg" for key in "36"]
        self.data["catalogue"]["files"] = {front: file("a") for front in faces}
        self.load()
        deck = self.data["assets/deck/storm"]
        deck["members"] = [dict(front=front, count=1, asset=dict(type="card-storm", data=dict(sectors=i)))
                           for i, front in zip((3, 6), faces)]
        supply = self.lua.table_from(deck, recursive=True)
        pile = self.modules.pieces.asset(supply)
        self.modules.weather.annotate(pile, supply, "storm")
        for card in pile.ContainedObjects.values():
            sheet, = card.CustomDeck.values()
            self.assertEqual(sheet.FaceURL, SITE + file("a"))
            front, _ = self.modules.pieces.cardFaces(card, sheet)
            effect = json.loads(card.GMNotes.split("|")[1])["effect"]
            self.assertIn(f"/{effect}/card.jpg", front)


if __name__ == "__main__":
    unittest.main()
