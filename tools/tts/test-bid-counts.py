"""Check glyphs and crest assets in the compiled treachery tray."""

import json
import unittest
from xml.etree import ElementTree

from lupa.lua52 import LuaRuntime

from compiled_table import fixture_script, static_url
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
"""


class BidCountsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.script = fixture_script() + FIXTURE

    def setUp(self):
        self.lua = LuaRuntime()
        self.game = self.lua.globals()
        self.game.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.game.encode = lambda value: json.dumps(to_python(value))
        self.lua.execute(TABLE)
        self.lua.execute(self.script)

    def controls(self):
        return ElementTree.fromstring(f"<root>{self.game.markup}</root>")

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
