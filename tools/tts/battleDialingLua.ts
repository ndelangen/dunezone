import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';
import { LuaLibImportKind, LuaTarget, Transpiler, type CompilerOptions } from 'typescript-to-lua';

function compileDialing() {
  const file = fileURLToPath(new URL('../../src/shared/play/battleDialing.ts', import.meta.url));
  const options: CompilerOptions = {
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    types: [],
    skipLibCheck: true,
    removeComments: true,
    luaTarget: LuaTarget.Lua52,
    luaLibImport: LuaLibImportKind.Inline,
    noImplicitSelf: true,
    noHeader: true,
  };
  const program = ts.createProgram([file], options);
  const source = program.getSourceFile(file);
  if (!source) {
    throw new Error(`Missing battle rules at ${file}`);
  }
  const modules: string[] = [];
  const result = new Transpiler().emit({
    program,
    sourceFiles: [source],
    writeFile: (_name, text) => modules.push(text),
  });
  const diagnostics = [...ts.getPreEmitDiagnostics(program, source), ...result.diagnostics];
  if (diagnostics.length) {
    throw new Error(ts.formatDiagnostics(diagnostics, ts.createCompilerHost(options)));
  }
  return modules;
}

/** TTS loads the shared arithmetic as a single chunk without a module loader. */
export function battleDialingLua(): string {
  const modules = compileDialing();
  if (modules.length !== 1) {
    throw new Error(`Expected one battle rules module, received ${modules.length}.`);
  }
  const [lua] = modules;
  const standalone = lua && !/\brequire\b/.test(lua);
  if (!standalone) {
    throw new Error('Battle rules must compile to a single self-contained Lua module.');
  }

  /* The save carries inline array helpers from TypeScriptToLua. */
  const license = createRequire(import.meta.url).resolve('typescript-to-lua/LICENSE');
  return readFileSync(license, 'utf8').replace(/^/gm, '-- ') + '\n' + lua;
}
