from dune_table import draft, select_factions


def test_incomplete_draft_keeps_selection(table):
    players = draft(table, "KISS")
    table.step("Try to start a six-seat game with five factions")
    select_factions(table, players[:5])
    table.expect("JSON.decode(onSave()).stage", "draft")
    table.expect("#JSON.decode(onSave()).picks", 0)
    table.screenshot("incomplete-draft")

    table.step("Save and reload the unfinished draft")
    choices = table.eval("JSON.decode(onSave()).draft")
    table.reload()
    table.settle()
    table.expect("JSON.decode(onSave()).draft", choices)

    table.step("Purple adds the missing faction and starts the game")
    purple = table.player("Purple")
    purple.flip(table.piece(notes="dz:draft:crest:6"))
    table.settle()
    purple.click(table.piece(notes="dz:draft:start"))
    table.settle()
    table.expect("JSON.decode(onSave()).stage", "swap")
    table.expect("#JSON.decode(onSave()).picks", 6)
    table.screenshot("six-seat-swap")
