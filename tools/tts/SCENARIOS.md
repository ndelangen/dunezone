# Play through a TTS mod in CI

Write scenarios in TypeScript. Each scenario loads a fresh table and runs the
save's Global and object scripts. Players share the pieces, hands and clock.
The GitHub Actions `test` job runs on Linux without Steam, a display or TTS.

Use trusted scenarios and saves. The runner executes code with your account's
permissions.

## Try a multiplayer scenario

Use the Node version in `.nvmrc` and install the project dependencies from the
repository root. These commands create a Python environment for the simulator.

```sh
bun install --frozen-lockfile
python3 -m venv .venv
source .venv/bin/activate
python -m pip install lupa==2.9
bun run tts:scenarios tools/tts/scenarios/multiplayer
```

On Linux x86-64 with Python 3.14 you can use the same pinned wheel as CI with
`python -m pip install --only-binary=:all: --require-hashes -r tools/tts/requirements-ci.txt`.

In the [relay](scenarios/multiplayer/relay.scenario.ts), Alice holds the baton
while Bob moves the bell. Once Alice lets go, Bob can take the baton to the
finish. The mod updates a scoreboard after each move.

Save this example as `relay.scenario.ts` in the repository root.

```ts
import { scenario } from './tools/tts/runner/api.ts';

export const test_handoff = scenario((table) => {
  const { White: alice, Red: bob } = table.seat({ White: 'Alice', Red: 'Bob' });
  table.load('tools/tts/scenarios/multiplayer/relay.json');
  const baton = table.piece({ name: 'Baton' });
  const bell = table.piece({ name: 'Bell' });
  const score = table.piece({ guid: 'c00001' });

  alice.pickUp(baton);
  bob.drag(bell, table.piece({ name: 'Finish' }));
  baton.expectHeldBy(alice);
  alice.drop(table.piece({ name: 'Exchange' }));
  score.expectName('Alice passed the baton');
  bob.drag(baton, bell);
  score.expectName('Bob finished for Alice');
  table.screenshot('Finish');
});
```

Run it with `bun run tts:scenarios relay.scenario.ts`. Pass any combination of
files and directories. The runner finds `*.scenario.ts` recursively, checks the
types and runs each exported `test_*` scenario in its own process. Scenario
functions run synchronously. A failed action stops that scenario and the
runner continues with the next one.

## Test your own save

Use `table.load()` to load a file passed with `--save`, or supply a path or save
object directly. For a table with a face-up block whose GUID is `abc123`,
save this as `moves.scenario.ts` in the repository root.

```ts
import { scenario } from './tools/tts/runner/api.ts';

export const test_flip = scenario((table) => {
  table.load();
  table.step('Flip the block');
  const block = table.piece({ guid: 'abc123' });
  table.localPlayer.flip(block);
  block.expectFaceDown(true, 120);
  table.screenshot('Face down');
});
```

```sh
bun run tts:scenarios moves.scenario.ts --save my-table.json
```

The [typed API](runner/api.ts) covers these common interactions.

- Seat players before loading so `onLoad` sees them. Use `table.seat(6)`,
  `const [alice, bob] = table.seat('White', 'Red')` or the named seats above.
  The simulator generates names after its 16 color presets. The long relay
  uses 24 players. Individual mods can have their own limits.
- Locate pieces by `name`, `guid`, `notes` (GM notes), `type`, `tag` or `locked`.
  Each action resolves the locator again and requires one match. A GUID
  follows a piece through a rename. Use `expectCount(n)` to check a group.
- Players can flip, rotate, press a number key, click a piece or a labeled
  button, and click XML controls by ID. Drag or drop onto another piece or
  an `[x, y, z]` position. Check a player's cards with `alice.expectHand(4)`
  and get the pieces with `alice.hand()`.
- Actions share a frame until you advance the clock. Use `table.advance(60)`
  to run a simulated second, or `table.settle()` to drain scheduled work.
  For repeating timers use bounded checks such as `score.expectName('Time up', 180)`.
- Use `table.expect('onSave()', '12', { frames: 60 })` for a read-only Lua
  expression. An optional `tolerance` allows numeric variation. A `label`
  names the observation in reports. `table.checkpoint(label, expression)`
  records a value for comparison across engines.
- Lua strings are checked at runtime. To use a result in TypeScript, pass
  a schema such as `table.read('#getObjects()', z.int())` with `z` imported
  from `zod`. Results can be scalars, dense arrays or tables with string keys.
  `table.run(code)` returns `unknown`.
- Use `table.reload()` to test a simulated save and restore. Supply offline
  web responses with `table.load(save, { responses })`. See the
  [Dune catalogue fixture](scenarios/dune/load.ts).

## Run the full suite

```sh
bun run tts:build > /tmp/starter.json
bun run tts:scenarios --save /tmp/starter.json --coverage
```

The first build may download project media. Keep the starter JSON to run
offline and rebuild it after changing the mod. Without `--save`, each Dune
scenario builds the starter itself. Use `--filter opening_bid` to match a
test name or path. The default simulation timeout is 90 seconds per scenario.
Set `--timeout 15` for a shorter limit.

The [six-player opening](scenarios/dune/dune.ts) returns 18 traitor cards
in one frame. In the [auction](scenarios/dune/play.scenario.ts), one player
bids and five pass. After the winner takes the card, the test checks every
hand. These scenarios use a small catalogue and seeded shuffling.

## Read the results

The command exits with a nonzero status for a failed check, a script error,
a timeout, a collection error, an empty selection or a scenario with no
observations. The default output is `test-results/tts-scenarios`. Set
`--output` to change it. GitHub shows a job summary and retains the
`tts-scenarios` artifact for seven days.

Open `report.md` in the unpacked artifact to follow links to traces, console
logs and screenshots. Each action records the player, color and target.
`report.json` includes the observations and action counts by player.
`junit.xml` contains one test case per scenario.

With `--coverage`, the simulator counts line hits in the compiled Global and
object scripts. `coverage.md` lists the busiest lines. `coverage.lcov` includes
each observed line and its count. The paths include a digest to separate
script versions. The runner does not know which unvisited lines are executable,
so percentages inferred from that file are unreliable.

### Debug a failure

Run a single scenario in a terminal with `--inspect` to pause Node before
the TypeScript runs. Attach a Node debugger to the local address it prints.
Use `--debug` to open Python's debugger at the simulator exception instead.
For a failed check try `p actual`, `p expected` and `up`. Quit with `q`.
Both modes disable the simulation timeout.

## Compare with the desktop client

Use a disposable local host session with the official TTS CLI configured.
**This temporarily replaces the active table.** The runner saves a recovery
copy in the TTS Saves folder, prints its path and tries to restore it at
the end. Leave the client on that table while it runs. If the client stops
responding or someone loads a different table, check the recovery path.

The macOS defaults are `~/.tts/tts` and `~/Library/Tabletop Simulator/Saves`.
Override them with `TTS_CLI` and `TTS_SAVES_DIR`. The real Dune mod requests
its catalogue from dune.zone. Watch for network permission prompts in TTS.

```sh
bun run tts:scenarios --engine compare --save /tmp/starter.json
```

This compares the labels and values of each observation in order. Use
`--engine tts` to run only the desktop side. Both modes default to the
[portable scenarios](scenarios/portable/). The desktop adapter uses the
current local player and supports flips and Lua observations. The multiplayer
scenarios run in the simulator.

The simulator runs Lua 5.2 callbacks on a 60-frame clock and implements part of
the TTS object API. It moves pieces directly and checks hand membership and
explicit XML visibility. A passing test cannot verify collision physics, card
settling, screen occlusion, network behavior or rendered artwork.

Simulated screenshots are top-down SVGs of object positions. Hover over a
point to read its name and GUID. Desktop captures are JPEGs from TTS. Check
screenshots, logs and traces for private information before sharing them.
