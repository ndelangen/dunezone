import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';
import { LuaLibImportKind, LuaTarget, Transpiler, type CompilerOptions } from 'typescript-to-lua';

/* The runtime includes helpers from TypeScriptToLua. Include its license once in Global. */
const license = createRequire(import.meta.url).resolve('typescript-to-lua/LICENSE');
export const luaLicense = readFileSync(license, 'utf8').replace(/^/gm, '-- ');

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
  const options: CompilerOptions = {
    ...parsed.options,
    luaLibImport: LuaLibImportKind.RequireMinimal,
    luaBundle: 'runtime.lua',
    luaBundleEntry: entry,
    noEmit: false,
    removeComments: true,
    luaTarget: LuaTarget.Lua52,
    noImplicitSelf: true,
    noHeader: true,
  };
  const host = ts.createCompilerHost(options);
  const program = ts.createProgram([entry], options, host);
  const modules: string[] = [];
  const result = new Transpiler().emit({
    program,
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
