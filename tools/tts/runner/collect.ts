import { resolve } from 'node:path';

import ts from 'typescript';

import config from '../tsconfig.json' with { type: 'json' };

/* Collect the entire suite from source. Only an isolated worker imports a test module. */
const paths = process.argv.slice(2).map((path) => resolve(path));
const api = resolve(import.meta.dirname, 'api.ts');
const { options, errors } = ts.convertCompilerOptionsFromJson(
  config.compilerOptions,
  resolve(import.meta.dirname, '..')
);
const host = ts.createCompilerHost(options);
host.getCurrentDirectory = () => resolve(import.meta.dirname, '../../..');
const program = ts.createProgram([api, ...paths.filter(host.fileExists)], options, host);
const checker = program.getTypeChecker();
const diagnostics = [...errors, ...ts.getPreEmitDiagnostics(program)];

function exportsOf(file: ts.SourceFile | undefined) {
  const symbol = file && checker.getSymbolAtLocation(file);
  return symbol ? checker.getExportsOfModule(symbol) : [];
}

const apiFile = program.getSourceFile(api);
const scenario = exportsOf(apiFile).find((symbol) => symbol.name === 'Scenario');
const expected = scenario && checker.getDeclaredTypeOfSymbol(scenario);

/* An invalid shared fixture should fail its consumers without hiding unrelated tests. */
const consumers = new Map<ts.SourceFile, Set<ts.SourceFile>>();
function traceImports(file: ts.SourceFile, root: ts.SourceFile) {
  const users = consumers.get(file) ?? new Set<ts.SourceFile>();
  if (users.has(root)) return;
  consumers.set(file, users.add(root));
  if (file.isDeclarationFile) return;
  /* The scanner includes literal import() calls, import types and re-exports. */
  for (const entry of ts.preProcessFile(file.text, true, true).importedFiles) {
    const { resolvedModule } = ts.resolveModuleName(entry.fileName, file.fileName, options, host);
    const target = resolvedModule && program.getSourceFile(resolvedModule.resolvedFileName);
    if (target) traceImports(target, root);
  }
}

if (diagnostics.length) {
  for (const path of paths) {
    const root = program.getSourceFile(path);
    if (!root) continue;
    if (apiFile) traceImports(apiFile, root);
    traceImports(root, root);
  }
}

function errorsFor(root: ts.SourceFile) {
  /* If a compiler error cannot be traced to a particular test, report it suite-wide. */
  const relevant = diagnostics.filter(({ file }) => !file || consumers.get(file)?.has(root) !== false);
  return ts.formatDiagnostics(relevant, host).trim();
}

function isTest(symbol: ts.Symbol) {
  if (!symbol.name.startsWith('test_')) return false;
  if (symbol.declarations?.some(ts.isTypeOnlyExportDeclaration)) return false;
  const value = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  const declaration = value.valueDeclaration;
  return declaration && !(ts.getCombinedModifierFlags(declaration) & ts.ModifierFlags.Ambient);
}

function signatureError(file: ts.SourceFile, tests: ts.Symbol[]) {
  if (!expected) return `Missing Scenario type in ${api}`;
  if (!tests.length) return `${file.fileName} must export at least one test_* scenario.`;
  for (const test of tests) {
    const type = checker.getTypeOfSymbol(test);
    if (type.getCallSignatures().length && checker.isTypeAssignableTo(type, expected)) continue;
    const declaration = test.declarations?.[0] ?? file;
    const source = declaration.getSourceFile();
    const { line, character } = source.getLineAndCharacterOfPosition(declaration.getStart());
    const location = `${source.fileName}(${line + 1},${character + 1})`;
    return `${location}: ${test.name} must be a Scenario. Got ${checker.typeToString(type)}.`;
  }
}

function collect(path: string) {
  const file = program.getSourceFile(path);
  if (!file) return { path, names: [], error: `Cannot read scenario file ${path}` };
  const tests = exportsOf(file).filter(isTest);
  // Keep the names when type checking fails so a filtered run reports the affected file.
  const error = errorsFor(file) || signatureError(file, tests);
  return { path, names: tests.map((test) => test.name), error };
}

process.stdout.write(JSON.stringify(paths.map(collect)));
