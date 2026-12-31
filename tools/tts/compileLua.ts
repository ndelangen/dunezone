import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';
import { LuaLibImportKind, LuaTarget, Transpiler, type CompilerOptions } from 'typescript-to-lua';

/* Both outputs use helpers from TypeScriptToLua. Include its license once in Global. */
const license = createRequire(import.meta.url).resolve('typescript-to-lua/LICENSE');
export const luaLicense = readFileSync(license, 'utf8').replace(/^/gm, '-- ');

function scriptOutput(modules: string[], entry: string, standalone: boolean) {
  const [lua] = modules;
  if (modules.length !== 1 || !lua) {
    throw new Error(`Expected one Lua script for ${entry}.`);
  }
  if (standalone && /\brequire\b/.test(lua)) {
    throw new Error(`Unexpected module dependency in ${entry}.`);
  }
  return lua;
}

function compile(entry: string, settings: CompilerOptions) {
  const options: CompilerOptions = {
    ...settings,
    noEmit: false,
    removeComments: true,
    luaTarget: LuaTarget.Lua52,
    noImplicitSelf: true,
    noHeader: true,
  };
  const host = ts.createCompilerHost(options);
  const program = ts.createProgram([entry], options, host);
  const source = program.getSourceFile(entry);
  if (!source) {
    throw new Error(`Missing TTS entry at ${entry}`);
  }
  /* A standalone Play rule can import types from the browser game. Only emit that rule. */
  const standalone = !options.luaBundle;
  const modules: string[] = [];
  const result = new Transpiler().emit({
    program,
    sourceFiles: standalone ? [source] : undefined,
    writeFile: (_name, text) => modules.push(text),
  });
  const diagnostics = [...ts.getPreEmitDiagnostics(program, standalone ? source : undefined), ...result.diagnostics];
  if (diagnostics.length) {
    throw new Error(ts.formatDiagnostics(diagnostics, host));
  }
  return scriptOutput(modules, entry, standalone);
}

export function battleDialingLua() {
  const file = fileURLToPath(new URL('../../src/shared/play/battleDialing.ts', import.meta.url));
  return compile(file, {
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    types: [],
    skipLibCheck: true,
    luaLibImport: LuaLibImportKind.Inline,
  });
}

/** Only the table runtime gets the TTS globals. Its imports resolve inside the save. */
export function runtimeLua() {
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
  const entry = fileURLToPath(new URL('./runtime/index.ts', import.meta.url));
  return compile(entry, {
    ...parsed.options,
    luaLibImport: LuaLibImportKind.RequireMinimal,
    luaBundle: 'runtime.lua',
    luaBundleEntry: entry,
  });
}
