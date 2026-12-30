"""Check the compact treachery grid at every table size in the TTS build."""

import json
import unittest
from itertools import combinations
from xml.etree import ElementTree

from lupa.lua52 import LuaRuntime

from compiled_table import fresh_save, static_url
from test import TABLE, to_python


FIXTURE = """
maxSeats = #available
loads, renders, reads = 0, 0, 0
anchor = {isDestroyed=function() return false end, UI={setXml=function(xml, assets)
    if assets then loads = loads + 1; catalogue = assets end
    renders, markup = renders+1, xml
end}}
function layout(count)
    play = {count=count, storm=1, tanks={}}
    stations = {}
    for seat=1,count do
        local face = Pieces.image("/published/faction-tokens/" .. seat .. "/token.jpg?v=one")
        local crest = {getData=function() reads=reads+1; return {CustomImage={ImageURL=face}} end}
        stations[tostring(seat)] = {faction=crest, held=seat, limit=20}
        play.tanks[seat] = {seat=seat, name="Faction " .. seat}
    end
    BidCounts.show(anchor, play, stations)
end
function refreshCounts() BidCounts.show(anchor, play, stations) end
function closeCounts() BidCounts.show(anchor, play, nil) end
function dialFaces() return BidCounts.show(nil, play, stations) end
function showSale()
    play.phaseStep = 3
    play.auction = {current="sold", nextOpener={seat=2, step=3, lot="sold"}}
    play.bidder = {opener=1, high=1, lot="sold", amount=10}
    BidNeedle.show = function() return anchor end
    BidBoard.show(anchor, play, stations, false, true)
end
function showPayees()
    seats = {"White"}
    showSale()
    Bidder.sync(play, {}, "pay", "White", nil, stations)
    BidBoard.show(anchor, play, stations, false, true)
end
function choice(id) return BidBoard.action(id, play.bidder) end
"""


class BidCountsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        save = fresh_save()
        cls.script = save["LuaScript"] + FIXTURE

    def setUp(self):
        self.lua = LuaRuntime()
        self.game = self.lua.globals()
        self.game.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.game.encode = lambda value: json.dumps(to_python(value))
        self.lua.execute(TABLE)
        self.lua.execute(self.script)

    def controls(self):
        return ElementTree.fromstring(f"<root>{self.game.markup}</root>")

    def test_next_opener_crests_fit_the_dial_and_select_their_own_seats(self):
        for count in range(2, self.game.maxSeats + 1):
            with self.subTest(count=count):
                self.game.layout(count)
                self.game.showSale()
                buttons = self.controls().findall("Image[@onClick]")
                self.assertEqual(len(buttons), count)
                bounds = []
                for button in buttons:
                    seat = self.game.choice(button.get("id"))
                    self.assertEqual(button.get("image"), f"bidCrest{seat}")
                    self.assertEqual(button.get("tooltip"), f"Start bid at Faction {seat}")
                    x, y, _ = map(float, button.get("position").split())
                    radius = float(button.get("width")) / 2
                    # The XML rounds the centre and diameter independently.
                    self.assertLessEqual(abs(x) + radius, 250.01)
                    self.assertGreaterEqual(y - radius, -140)
                    self.assertLessEqual(y + radius, -22)
                    bounds.append((x, y, radius))
                for (x, y, radius), (a, b, other) in combinations(bounds, 2):
                    self.assertGreaterEqual(max(abs(x - a), abs(y - b)), radius + other)

    def test_payment_buttons_fit_and_identify_every_other_faction(self):
        for count in range(2, self.game.maxSeats + 1):
            with self.subTest(count=count):
                self.game.layout(count)
                self.game.showPayees()
                modal = ElementTree.fromstring(self.game.stormXml)
                self.assertEqual(modal.get("visibility"), "White")
                self.assertEqual(modal.get("color"), "#00000000")
                frame = modal.find("./Panel")
                boxes, seats = [], []
                for row in frame.findall("Panel"):
                    button = row.find("Button")
                    if button is None:
                        continue
                    seat = self.game.choice(button.get("id")).payee
                    seats.append(seat)
                    self.assertEqual(row.find("Image").get("image"), f"bidCrest{seat}")
                    self.assertEqual(row.find("Text").text, f"Faction {seat}")
                    x, y, _ = map(float, row.get("position").split())
                    w, h = int(button.get("width")), int(button.get("height"))
                    self.assertLessEqual(abs(x) + w/2, int(frame.get("width"))/2)
                    self.assertLessEqual(abs(y) + h/2, int(frame.get("height"))/2 - 60)
                    boxes.append((x, y, w, h))
                self.assertEqual(sorted(seats), list(range(2, count+1)))
                for (x, y, w, h), (a, b, c, d) in combinations(boxes, 2):
                    self.assertTrue(abs(x-a) >= (w+c)/2 or abs(y-b) >= (h+d)/2)

    def check_counts_controls(self, controls, count):
        background = controls.find("Image[@image='bidCounts']")
        self.assertEqual(background.get("position"), "233 0 -105")
        self.assertEqual((background.get("width"), background.get("height")), ("224", "310"))
        self.assertEqual(background.get("raycastTarget"), "false")
        crests = controls.findall("Image[@tooltip]")
        self.assertEqual(len(crests), count)
        self.assertEqual([item.get("id") for item in controls if item.get("onClick")],
                         ["bidHistoryOpen"])
        history = controls.find("Text[@id='bidHistoryOpen']")
        self.assertEqual(history.get("onClick"), "Global/bidHistory")
        self.assertEqual(history.get("width"), "184")
        for seat in range(1, count+1):
            label = controls.find(f"Text[@id='bidHeld{seat}']")
            self.assertEqual(label.text, str(seat))
            crest = controls.find(f"Image[@image='bidCrest{seat}']")
            self.assertTrue(crest.get("tooltip"))
            self.assertEqual(crest.get("tooltip"), label.get("tooltip"))
            self.assertEqual(crest.get("position").split()[1], label.get("position").split()[1])
        return crests, history

    def check_hit_targets(self, items, history):
        boxes = []
        for item in items:
            self.assertEqual(item.get("raycastTarget"), "true")
            x, y, _ = map(float, item.get("position").split())
            w, h = int(item.get("width")), int(item.get("height"))
            self.assertLessEqual(abs(x-233) + w/2, 94)
            self.assertGreaterEqual(y-h/2, -140 if item is history else -80)
            self.assertLessEqual(y+h/2, -86 if item is history else 135)
            boxes.append((x, y, w, h))
        for (x,y,w,h), (a,b,c,d) in combinations(boxes, 2):
            self.assertTrue(abs(x-a) >= (w+c)/2 - 0.1 or abs(y-b) >= (h+d)/2 - 0.1)

    def test_sizes_and_hit_targets(self):
        for count in range(2, self.game.maxSeats + 1):
            with self.subTest(count=count):
                self.game.layout(count)
                controls = self.controls()
                crests, history = self.check_counts_controls(controls, count)
                self.check_hit_targets(crests + controls.findall("Text"), history)
                if count == 6:
                    self.assertEqual(len({item.get("position").split()[1] for item in crests}), 3)

    def check_glyph_bounds(self, item, glyphs):
        x, y, _ = map(float, item.get("position").split())
        self.assertTrue(item.get("color").endswith("00"))
        self.assertEqual(len(glyphs), 1 if item.text == "History" else len(item.text))
        for glyph in glyphs:
            a, b, _ = map(float, glyph.get("position").split())
            self.assertLessEqual(abs(a-x) + float(glyph.get("width"))/2, int(item.get("width"))/2+.02)
            self.assertLessEqual(abs(b-y) + float(glyph.get("height"))/2, int(item.get("height"))/2+.02)

    def test_digits_and_history_fit_their_targets_even_at_the_largest_table(self):
        self.game.layout(self.game.maxSeats)
        assets = {asset.name for asset in self.game.catalogue.values()}
        glyphs = []
        for item in self.controls():
            if item.tag == "Image":
                self.assertIn(item.get("image"), assets)
                if item.get("image").startswith("dzBid"):
                    self.assertEqual(item.get("raycastTarget"), "false")
                    glyphs.append(item)
            elif item.tag == "Text":
                self.check_glyph_bounds(item, glyphs)
                glyphs.clear()
        self.assertFalse(glyphs)

    def test_assets_reused_after_count_or_storm_change(self):
        self.game.layout(6)
        self.assertEqual(len(self.game.catalogue), 6 + 10 + 2)  # crests, digits, History and tray
        self.assertTrue(self.game.catalogue[1].url.endswith("/token.png?v=one&shape=plan"))
        urls = {asset.name: asset.url for asset in self.game.catalogue.values()}
        self.assertEqual(urls["bidCounts"], static_url("/obj/wells/counts.png"))
        for i in range(10):
            self.assertEqual(urls[f"dzBidprice{i}"], static_url(f"/obj/bidtype/price{i}.png"))
        first = self.controls().find("Image[@tooltip]").get("image")
        self.game.refreshCounts()
        self.assertEqual(self.game.renders, 1)
        self.lua.execute('stations["1"].held = 4; play.storm = 10; refreshCounts()')
        self.assertEqual(self.game.renders, 2)
        self.assertNotEqual(first, self.controls().find("Image[@tooltip]").get("image"))
        self.assertEqual(self.game.loads, 1)
        self.assertEqual(self.game.reads, 6)
        self.game.closeCounts()
        self.assertFalse(self.game.markup)
        self.game.refreshCounts()
        self.assertEqual(self.controls().find("Text[@id='bidHeld1']").text, "4")
        self.assertEqual(self.game.reads, 12)

    def test_old_and_new_tokens_use_transparent_pngs_on_the_dial(self):
        self.game.layout(2)
        root = "https://dune.zone/api/tts/v1/images/faction-tokens/"
        self.game.oldFace = root + "old/token.png?v=rev.jpg"
        self.lua.execute("""
            stations["1"].faction = {getData=function() return {CustomImage={ImageURL=oldFace}} end}
        """)
        assets, _, _ = self.game.dialFaces()
        self.assertEqual(assets[1].url, root + "old/token.png?v=rev.jpg&shape=plan")
        self.assertEqual(assets[2].url, root + "2/token.png?v=one&shape=plan")

    def test_only_the_replaced_token_is_read_again(self):
        self.game.layout(6)
        self.lua.execute('stations["1"].faction=stations["2"].faction; refreshCounts()')
        self.assertEqual(self.game.reads, 7)
        self.assertEqual(self.game.loads, 2)
        self.assertEqual(self.game.catalogue[1].url, self.game.catalogue[2].url)

    def test_full_hands_get_a_bar_and_manual_skips_only_dim(self):
        self.game.layout(6)
        self.lua.execute("""
            stations["1"].down=true
            stations["2"].down=true
            stations["2"].full=true
            stations["2"].limit=2
            play.tanks[1].name='Ash & "Dust"'
            refreshCounts()
        """)
        entries = self.controls()
        left, right = (entries.find(f"Image[@image='bidCrest{n}']") for n in (1, 2))
        self.assertEqual(left.get("color"), right.get("color"))
        self.assertEqual(left.get("tooltip"), 'Ash & "Dust"   1/20   Sitting out')
        self.assertEqual(right.get("tooltip"), "Faction 2   2/2   Full")
        self.assertEqual([panel.get("id") for panel in entries.findall("Panel")], ["bidFull2"])
        self.assertEqual(entries.find("Panel").get("raycastTarget"), "false")

    def test_dial_shares_the_same_fronts_if_the_tray_or_a_token_is_missing(self):
        self.game.layout(6)
        assets, faces, key = self.game.dialFaces()
        self.assertEqual(len(assets), 6)
        self.assertEqual(faces[1], "bidCrest1")
        self.lua.execute('stations["1"].faction=nil; stations["2"].down=true; refreshCounts()')
        assets, faces, updated = self.game.dialFaces()
        self.assertNotEqual(updated, key)
        self.assertEqual(len(assets), 5)
        self.assertIsNone(faces[1])
        self.assertEqual(faces[2], "bidCrest2")
        self.assertEqual(self.controls().find("Text[@id='bidMark1']").text, "FA")


if __name__ == "__main__":
    unittest.main()
