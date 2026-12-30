"""Two players exchange a baton while setting up the finish line."""

from pathlib import Path


def test_relay(table):
    alice, bob = table.seat(White="Alice", Red="Bob")
    table.load(Path(__file__).with_name("relay.json"))
    baton = table.piece(name="Baton")
    bell = table.piece(name="Bell")
    score = table.piece(guid="c00001")

    alice.pick_up(baton)
    bob.pick_up(bell)
    baton.expect_held_by(alice)
    bell.expect_held_by(bob)

    bob.drop(table.piece(name="Finish"))
    bell.expect_held_by(None)
    baton.expect_held_by(alice)
    score.expect_name("Bell ready")

    alice.drop(table.piece(name="Exchange"))
    baton.expect_held_by(None)
    score.expect_name("Alice passed the baton")

    bob.drag(baton, bell)
    score.expect_name("Bob finished for Alice")
    table.screenshot("Relay finish")


def test_hotseat_relay(table):
    """Replay the two turns from a local TTS hotseat session."""
    first, second = table.seat(Yellow="Player 1", Green="Player 2")
    table.load(Path(__file__).with_name("relay.json"))
    bell = table.piece(name="Bell")
    baton = table.piece(name="Baton")
    score = table.piece(guid="c00001")

    first.drag(bell, table.piece(name="Finish"))
    score.expect_name("Bell ready")
    first.drag(baton, table.piece(name="Exchange"))
    score.expect_name("Player 1 passed the baton")
    second.drag(baton, bell)
    score.expect_name("Player 2 finished for Player 1")
    table.screenshot("Hotseat finish")


def test_long_relay(table):
    runners = table.seat(24)
    table.load(Path(__file__).with_name("relay.json"))
    baton = table.piece(name="Baton")
    score = table.piece(guid="c00001")
    bell = table.piece(name="Bell")
    runners[-1].drag(bell, table.piece(name="Finish"))
    score.expect_name("Bell ready")
    for player in runners[:-1]:
        player.drag(baton, table.piece(name="Exchange"))
        score.expect_name(f"{player.name} passed the baton")
    runners[-1].drag(baton, bell)
    score.expect_name(f"{runners[-1].name} finished for {runners[-2].name}")
