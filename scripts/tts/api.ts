import { deepStrictEqual } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';

import ts from 'typescript';
import { z } from 'zod';

/** Read the fork in isolation. Its globals include self and JSON, which the web app also declares. */
export function declaredApi() {
  const entry = createRequire(import.meta.url).resolve('tts-types/index.d.ts');
  const program = ts.createProgram([entry], { types: [], lib: ['lib.es2023.d.ts'], strict: true, noEmit: true });
  const errors = ts.getPreEmitDiagnostics(program);
  if (errors.length) {
    throw new Error(ts.formatDiagnostics(errors, ts.createCompilerHost(program.getCompilerOptions())));
  }
  const checker = program.getTypeChecker();
  function named(name: string, kind: ts.SymbolFlags) {
    const symbol = checker.resolveName(name, undefined, kind, false);
    if (!symbol) {
      throw new Error(`Missing TTS declaration for ${name}.`);
    }
    return kind === ts.SymbolFlags.Type ? checker.getDeclaredTypeOfSymbol(symbol) : checker.getTypeOfSymbol(symbol);
  }
  function colors(name: string) {
    const type = named(name, ts.SymbolFlags.Type);
    if (!type.isUnion()) {
      throw new Error(`Expected a color union for ${name}.`);
    }
    return type.types
      .map((member) => {
        if (!member.isStringLiteral()) {
          throw new Error(`Expected a color literal in ${name}.`);
        }
        return member.value;
      })
      .sort();
  }
  const manager = named('Player', ts.SymbolFlags.Value);
  const player = named('Player', ts.SymbolFlags.Type);
  const methods = (type: ts.Type) =>
    type
      .getProperties()
      .filter((member) => checker.getTypeOfSymbol(member).getCallSignatures().length > 0)
      .map((member) => member.name)
      .sort();
  const addressable = manager
    .getProperties()
    .filter((member) => {
      const type = checker.getTypeOfSymbol(member);
      return !(type.flags & ts.TypeFlags.Any) && checker.isTypeAssignableTo(type, player);
    })
    .map((member) => member.name)
    .sort();
  const medium = manager.getProperty('Medium');
  if (!medium) {
    throw new Error('Missing Player.Medium.');
  }
  const devices = Object.fromEntries(
    checker
      .getTypeOfSymbol(medium)
      .getProperties()
      .map((key) => {
        const type = checker.getTypeOfSymbol(key);
        if (!type.isNumberLiteral()) {
          throw new Error(`Expected a numeric Player.Medium.${key.name}.`);
        }
        return [key.name, type.value];
      })
  );
  return {
    seats: colors('PlayerSeatColor'),
    colors: colors('PlayerColor'),
    addressable,
    devices,
    methods: {
      manager: methods(manager),
      player: methods(player),
      visualUI: methods(named('VisualUI', ts.SymbolFlags.Value)),
    },
  };
}

export function inspectScript(api: ReturnType<typeof declaredApi>) {
  const source = readFileSync(new URL('../../tools/tts/inspect-api.lua', import.meta.url), 'utf8');
  return `local methods = JSON.decode(${JSON.stringify(JSON.stringify(api.methods))})\n${source}`;
}

function inspectTable(api: ReturnType<typeof declaredApi>) {
  const cli = process.env.TTS_CLI || join(homedir(), '.tts', 'tts');
  function run(args: string[], input?: string) {
    const output = execFileSync(cli, ['--json', ...args], { input, encoding: 'utf8', timeout: 15_000 });
    return z.object({ state: z.literal('succeeded'), result: z.unknown() }).parse(JSON.parse(output)).result;
  }
  const { tableId } = z.object({ tableId: z.string().min(1), ready: z.literal(true) }).parse(run(['status']));
  const response = run(['--expect-table', tableId, 'lua', 'run', '--stdin'], inspectScript(api));
  const { value } = z.object({ value: z.string() }).parse(response);
  const observed: unknown = JSON.parse(value);
  console.log(JSON.stringify(observed, null, 2));
  deepStrictEqual(observed, api);
}

if (import.meta.main) {
  const api = declaredApi();
  if (process.argv.includes('--lua')) {
    process.stdout.write(inspectScript(api));
  } else {
    inspectTable(api);
  }
}
