from dune_table import draft, flip
from smoke_table import pick_factions, start_draft


def test_incomplete_draft_keeps_selection(table):
    game = draft(table, "KISS")
    table.step("Try to start a six-seat game with five factions")
    pick_factions(game, 5)
    start_draft(game)
    table.expect("JSON.decode(onSave()).stage", "draft")
    table.expect("#JSON.decode(onSave()).picks", 0)
    table.screenshot("incomplete-draft")

    table.step("Save and reload the unfinished draft")
    choices = table.eval("JSON.decode(onSave()).draft")
    table.reload()
    game = table.lua.globals()
    game.flush()
    table.expect("JSON.decode(onSave()).draft", choices)

    table.step("Add only the missing faction and start again")
    flip(table, "dz:draft:crest:6")
    start_draft(game)
    table.expect("JSON.decode(onSave()).stage", "swap")
    table.expect("#JSON.decode(onSave()).picks", 6)
    table.screenshot("six-seat-swap")
