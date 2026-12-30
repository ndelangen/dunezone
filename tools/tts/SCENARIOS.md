# Test a TTS save

The GitHub Actions `test` job runs the mod's Lua scripts on Linux. It uses
Python 3.14 and Lupa's Lua 5.2 interpreter. Steam, a display and a running TTS
client are optional. Run only trusted saves and scenarios. Each scenario
executes Python and Lua with your account's permissions.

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

To try the runner with just Python and Lupa, run the self-contained counter
scenario. It loads a block with its own script and saved state, waits for a
callback and calls a function in Global.

```sh
python tools/tts/run_scenarios.py tools/tts/scenarios/portable/counter.scenario.py
```

Each simulation gets a fresh process. The default timeout is 90 seconds per
scenario. Use `--timeout 15` for a shorter limit or `--filter opening_bid` to
match part of a path or test name. A failure stops that scenario and the
runner continues with the next one.

## Write a scenario

Pass files or directories on the command line. In a directory the runner
looks recursively for `*.scenario.py`. Each top-level `def test_…(table)`
runs separately. For a save with a face-up block whose GUID is `abc123`,
put this in `moves.scenario.py`.

```python
def test_flip(table):
    table.load()
    table.step("Flip the block")
    table.flip("abc123")
    table.expect('getObjectFromGUID("abc123").is_face_down', True, frames=120)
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
has its own directory. `report.json` includes the observed values and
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
The other Dune scenarios use six simulated players, scripted deals and a
fixed starting deck order.

The simulator runs Lua callbacks on a 60-frame clock and implements part of
the TTS object API. It moves pieces directly. It cannot verify collision
physics, card settling in hands, network visibility or rendered artwork.
A simulated screenshot is a top-down SVG of object positions. Hover over a
point to read its name and GUID. Desktop captures are JPEGs from TTS. Review
screenshots, logs and traces for private information before sharing them.
