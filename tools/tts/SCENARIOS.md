# Play through a TTS mod in CI

Each scenario starts a fresh table. Seat players, load a save, have the players
act on the same pieces, then check the outcome. The GitHub Actions `test` job runs
the save's Global and object scripts with Python 3.14 and Lupa's Lua 5.2 interpreter.
It needs no Steam account, display or TTS installation.

Run only trusted saves and scenarios. Each scenario executes Python and Lua with
your account's permissions.

## Try a multiplayer game

From the repository root, install `lupa==2.9` in a Python virtual environment and run
the [relay scenarios](scenarios/multiplayer/relay.scenario.py).

```sh
python tools/tts/run_scenarios.py tools/tts/scenarios/multiplayer
```

In the first scenario Alice holds the baton while Bob moves the bell to the
finish line. Bob can pick up the baton once Alice lets go. The mod updates a
scoreboard in response to their moves. Here is a shorter version you can save
as `relay.scenario.py` in the repository root.

```python
def test_handoff(table):
    alice, bob = table.seat(White="Alice", Red="Bob")
    table.load("tools/tts/scenarios/multiplayer/relay.json")
    baton = table.piece(name="Baton")
    bell = table.piece(name="Bell")
    score = table.piece(guid="c00001")

    alice.pick_up(baton)
    bob.drag(bell, table.piece(name="Finish"))
    baton.expect_held_by(alice)
    alice.drop(table.piece(name="Exchange"))
    score.expect_name("Alice passed the baton")
    bob.drag(baton, bell)
    score.expect_name("Bob finished for Alice")
    table.screenshot("Finish")
```

Run it with `python tools/tts/run_scenarios.py relay.scenario.py`.

- Call `table.seat(6)` or `table.seat("White", "Red")` before loading so
  `onLoad` sees the seated players. Look them up by name or color with
  `table.player("Alice")` or iterate over `table.players`. The simulator
  generates additional seat names beyond its 16 color presets. A mod may
  support fewer players. The long relay exercises 24.
- Locate pieces by `name`, `guid`, `notes` (GM notes), `type`, `tag` or `locked`.
  The runner looks for matches again on every action. Use a GUID to track
  a piece through a rename. Actions require one match. Use `expect_count(n)`
  to check a group.
- Players can `flip(piece)`, `rotate(piece, degrees)`, `number(piece, n)`,
  `click(piece)`, `click(piece, label)` and `click_ui(id)`. A drop can target
  a piece or an `(x, y, z)` position. Check a piece with `expect_quantity(n)`,
  `expect_name(text)`, `expect_position(xyz)` or `expect_face_down(True)`.
- Use `alice.expect_hand(4)` and `alice.flip(alice.hand()[0])` to play a card
  in hand. Players share a clock. Actions run in order in the same frame
  until the scenario advances time. `table.settle()` drains scheduled work.
  For repeating timers use `table.advance(frames)` or a bounded check such as
  `score.expect_name("Time up", frames=180)`.

The [Dune opening](scenarios/dune/dune_table.py) has six players return
18 traitors in one frame. In the [auction](scenarios/dune/play.scenario.py),
one player bids and the other five pass. After the winner takes the card,
the scenario checks every hand.

## Run the suite

From the repository root, install the project's Bun dependencies and use a Python
virtual environment. On Linux x86-64 with Python 3.14, install the same wheel as CI.

```sh
bun install --frozen-lockfile
python -m pip install --only-binary=:all: --require-hashes -r tools/tts/requirements-ci.txt
bun run tts:build > /tmp/starter.json
python tools/tts/run_scenarios.py --save /tmp/starter.json
```

On other platforms install `lupa==2.9` in the virtual environment. The first
Dune build may need to download the project media. Keep the starter JSON to
run the suite offline. Rebuild it after changing the mod. Without `--save`,
the Dune scenarios build the current starter themselves.

Each simulation gets a fresh process. The default timeout is 90 seconds per
scenario. Use `--timeout 15` for a shorter limit or `--filter opening_bid` to
match part of a path or test name. A failure stops that scenario and the
runner continues with the next one.

## Run a scenario against your own save

Pass files or directories on the command line. In a directory the runner
looks recursively for `*.scenario.py`. Each top-level `def test_…(table)`
runs separately. For a save with a face-up block whose GUID is `abc123`,
put this in `moves.scenario.py`.

```python
def test_flip(table):
    table.load()
    table.step("Flip the block")
    block = table.piece(guid="abc123")
    table.local_player.flip(block)
    block.expect_face_down(True, frames=120)
    table.screenshot("Face down")
```

```sh
python tools/tts/run_scenarios.py moves.scenario.py --save my-table.json
```

- `table.load()` reads `--save`. Pass a path or a save dictionary to load a
  specific table instead. Keep object scripts and their saved states in the JSON.
- `table.run(code)` runs Lua in Global. `table.eval(expression)` returns a value.
  Return a GUID or property when inspecting a game object.
- `table.expect(expression, expected, frames=0)` checks immediately, then polls
  for up to the requested number of frames. Use a read-only expression.
  Use `table.approx(2, 0.01)` for a value within 0.01 of 2. `label=` names the observation.
- `table.checkpoint(label, expression)` records a value for comparison between
  engines. Use `expect` for checks that must fail on their own in CI. Return
  scalars, dense arrays or tables with string keys.
- `table.advance(frames)` runs scheduled work. Advance far enough to observe
  delayed errors. The test ends when its function returns.
- `table.reload()` captures the simulated objects and script states and loads
  them in a fresh interpreter. `table.setup` can install offline fixtures before
  each load. See [the six-seat setup](scenarios/dune/dune_table.py).

## Read a failure

The command exits with a nonzero status for a failed check, a script error,
a timeout, a collection error, an empty selection or a scenario with no
observations. GitHub shows the results in the job summary and keeps the
`tts-scenarios` artifact for seven days. Download and unpack it to follow
links from `report.md` to step traces, console output and images. Each run
has its own directory. The report counts players who acted. The trace lists
each gesture with the player's name, color and target. `report.json` includes
action counts by player and the observed values, and
`junit.xml` contains one test case per scenario. The local output defaults
to `test-results/tts-scenarios`. Set `--output` to change it.

To debug the example, run
`python tools/tts/run_scenarios.py moves.scenario.py --save my-table.json --filter test_flip --debug`.
Python's debugger opens at the exception. After a failed expectation, try `p actual`,
`p expected`, then `up` and `p table.eval('#getObjects()')`. Quit with `q`.
Debug mode disables process isolation and the simulation timeout.

## Compare with the desktop client

Use a disposable local host session with the official TTS CLI configured.
The runner replaces the active table. It saves a recovery copy in the TTS
Saves folder, prints the path and tries to restore it at the end. Leave the
client on that table while it runs. If the client stops responding or someone
loads a different table, check the recovery path before continuing.

The defaults are `~/.tts/tts` and `~/Library/Tabletop Simulator/Saves` on macOS.
Set `TTS_CLI` and `TTS_SAVES_DIR` to override them. The real Dune mod requests
its catalogue from dune.zone. Watch for a network permission prompt in TTS.

```sh
python tools/tts/run_scenarios.py tools/tts/scenarios/portable --engine compare --save /tmp/starter.json
```

The runner compares each observation in order, including its label and value.
Use `--engine tts` to run only the desktop side. Both modes default to
[the portable scenarios](scenarios/portable/). The draft compares player
actions and saved choices across a small fixture catalogue and the live one.
The desktop adapter uses the current local player and supports flips and Lua
observations. The multiplayer scenarios run in the simulator. The Dune games
use a small catalogue and seeded shuffling.

The simulator runs Lua callbacks on a 60-frame clock and implements part of
the TTS object API. It moves pieces directly. It cannot verify collision
physics, card settling in hands, network visibility or rendered artwork.
It checks explicit XML button visibility and hand-zone membership. It does
not simulate screen occlusion or client connections.
A simulated screenshot is a top-down SVG of object positions. Hover over a
point to read its name and GUID. Desktop captures are JPEGs from TTS. Review
screenshots, logs and traces for private information before sharing them.
