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
    book = """(function()
        for _, piece in ipairs(getObjects()) do
            if piece.getName() == "KISS" and not piece.getLock() then return piece.getGUID() end
        end
    end)()"""
    table.expect(f"({book}) ~= nil", True, frames=1200, label="KISS can be flipped")
    table.expect("JSON.decode(onSave()).stage", "welcome")
    table.screenshot("Before choosing KISS")
    table.step("Flip the book to start a new draft")
    table.flip(table.eval(book))
    table.expect("JSON.decode(onSave()).stage", "draft", frames=1200)
    table.expect("JSON.decode(onSave()).rule", "kiss")
    table.checkpoint("Starting seat count", "JSON.decode(onSave()).count")
    table.advance(90)
    table.screenshot("KISS draft")

    table.step("Add one faction and remove it again")
    crest = """(function()
        for _, piece in ipairs(getObjects()) do
            if piece.getGMNotes() == "dz:draft:crest:1" and not piece.getLock() then
                return piece.getGUID()
            end
        end
    end)()"""
    selected = """(function()
        local count = 0
        for _, choice in ipairs(JSON.decode(onSave()).draft) do
            if choice.enabled then count = count + 1 end
        end
        return count
    end)()"""
    table.expect(selected, 0, label="An empty draft")
    table.expect(f"({crest}) ~= nil", True, frames=600, label="First crest is ready")
    first = table.eval(crest)
    table.flip(first)
    table.expect(selected, 1, frames=120, label="One faction selected")
    table.advance(60)
    table.screenshot("Selected faction")
    table.flip(first)
    table.expect(selected, 0, frames=120, label="Selection cleared")
