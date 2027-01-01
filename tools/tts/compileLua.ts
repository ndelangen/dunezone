import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';
import {
  createNilLiteral,
  LuaLibImportKind,
  LuaPrinter,
  LuaTarget,
  Transpiler,
  type CompilerOptions,
  type VariableDeclarationStatement,
} from 'typescript-to-lua';

/* The runtime includes helpers from TypeScriptToLua. Include its license once in Global. */
const license = createRequire(import.meta.url).resolve('typescript-to-lua/LICENSE');
export const luaLicense = readFileSync(license, 'utf8').replace(/^/gm, '-- ');

// Desktop TTS can reuse a previous loop's value for a bare local. In the draft
// that put a crest table in the animation delay. Reset every new binding explicitly.
class TablePrinter extends LuaPrinter {
  override printVariableDeclarationStatement(statement: VariableDeclarationStatement) {
    return super.printVariableDeclarationStatement(
      statement.right ? statement : { ...statement, right: statement.left.map(() => createNilLiteral()) }
    );
  }
}

export function runtimeLua() {
  return compileLua(new URL('./runtime/index.ts', import.meta.url), 'bundle');
}

function runtimeCompilerOptions(entry: string): CompilerOptions {
  const config = fileURLToPath(new URL('./runtime/tsconfig.json', import.meta.url));
  const parsed = ts.getParsedCommandLineOfConfigFile(config, {}, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
      throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
    },
  });
  if (!parsed) {
    throw new Error(`Missing TTS configuration at ${config}`);
  }
  if (parsed.errors.length) {
    throw new Error(ts.formatDiagnostics(parsed.errors, ts.createCompilerHost(parsed.options)));
  }
  return {
    ...parsed.options,
    luaLibImport: LuaLibImportKind.RequireMinimal,
    luaBundle: 'runtime.lua',
    luaBundleEntry: entry,
    noEmit: false,
    removeComments: true,
    /* Lua 5.2 preserves the upper bound when unpacking sparse tuples from older saves.
     * Avoid continue in the runtime because this target emits jumps for it.
     */
    luaTarget: LuaTarget.Lua52,
    noImplicitSelf: true,
    noHeader: true,
  };
}

/** Tests can import the mod's types without embedding its code in every observation. */
export function compileLua(source: URL, mode: 'bundle' | 'single') {
  const entry = fileURLToPath(source);
  const options = runtimeCompilerOptions(entry);
  const host = ts.createCompilerHost(options);
  const program = ts.createProgram([entry], options, host);
  const modules: string[] = [];
  const result = new Transpiler().emit({
    program,
    sourceFiles: mode === 'single' ? [program.getSourceFile(entry)!] : undefined,
    plugins: [{ printer: (program, host, name, file) => new TablePrinter(host, program, name).print(file) }],
    writeFile: (_name, text) => modules.push(text),
  });
  const diagnostics = [...ts.getPreEmitDiagnostics(program), ...result.diagnostics];
  if (diagnostics.length) {
    throw new Error(ts.formatDiagnostics(diagnostics, host));
  }
  const [lua] = modules;
  if (modules.length !== 1 || !lua) {
    throw new Error(`Expected one Lua script for ${entry}.`);
  }
  return lua;
}

if (import.meta.main) {
  process.stdout.write(runtimeLua());
}
