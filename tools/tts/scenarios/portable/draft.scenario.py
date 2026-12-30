"""Compare player-visible outcomes on the built Dune starter."""

import json

from compiled_table import fresh_save
from smoke_table import responses


def catalogue(lua):
    fixtures = responses()
    fixtures["rulesets/r"]["board"]["skins"] = []
    lua.globals().fetch = lambda key: json.dumps(fixtures[key])


def test_ruleset_flip(table):
    table.setup = catalogue
    table.step("Wait for the KISS ruleset book to be ready")
    table.load(table.save or fresh_save())
    player = table.local_player
    book = table.piece(name="KISS", locked=False)
    book.expect_present(frames=1200)
    table.expect("JSON.decode(onSave()).stage", "welcome")
    table.screenshot("Before choosing KISS")
    table.step("Flip the book to start a new draft")
    player.flip(book)
    table.expect("JSON.decode(onSave()).stage", "draft", frames=1200)
    table.expect("JSON.decode(onSave()).rule", "kiss")
    table.checkpoint("Starting seat count", "JSON.decode(onSave()).count")
    table.advance(90)
    table.screenshot("KISS draft")

    table.step("Add one faction and remove it again")
    crest = table.piece(notes="dz:draft:crest:1", locked=False)
    selected = """(function()
        local count = 0
        for _, choice in ipairs(JSON.decode(onSave()).draft) do
            if choice.enabled then count = count + 1 end
        end
        return count
    end)()"""
    table.expect(selected, 0, label="An empty draft")
    crest.expect_present(frames=600)
    player.flip(crest)
    table.expect(selected, 1, frames=120, label="One faction selected")
    table.advance(60)
    table.screenshot("Selected faction")
    player.flip(crest)
    table.expect(selected, 0, frames=120, label="Selection cleared")
