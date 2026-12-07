import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { parseAst } from 'vite-plus';
import type { Alias, Plugin } from 'vite-plus';

/**
 * drei's WebGPU entry imports the plain `@react-three/fiber` entry and one class from three's source tree, which three marks as having side effects.
 * Both kept a second fiber and a second copy of three's src-tree node classes next to the `@react-three/fiber/webgpu` and `three/webgpu` builds the table runs on.
 * As aliases they apply to the build, the dev server's dependency optimizer and Storybook alike, so every runtime loads one graph.
 */
export const threeRendererStackAliases: Alias[] = [
  /* A regular expression, so `@react-three/fiber/webgpu` itself is left alone. */
  { find: /^@react-three\/fiber$/u, replacement: '@react-three/fiber/webgpu' },
  {
    find: 'three/src/nodes/functions/PhysicalLightingModel.js',
    replacement: fileURLToPath(new URL('../../src/app/routes/_app/play/physicalLightingModel.ts', import.meta.url)),
  },
];

const STATIC_ASSIGNMENT_BUNDLES = /\/@react-three\/(?:fiber\/dist\/shared\/[^/]+|drei\/webgpu\/index)\.mjs$/u;

/** Fiber's WebGPU entry forwards Canvas and createRoot to its hashed shared module. */
export function fiberWebGpuCore(): URL {
  /* Vite's bundled dev config rewrites import.meta.resolve to a virtual module. */
  const manifest = createRequire(import.meta.url).resolve('@react-three/fiber/package.json');
  const packageJson = JSON.parse(readFileSync(manifest, 'utf8')) as {
    exports?: { './webgpu'?: { import?: string } };
  };
  const webGpuExport = packageJson.exports?.['./webgpu']?.import;
  if (!webGpuExport) {
    throw new Error('Fiber no longer exposes an ESM WebGPU entry.');
  }
  const entry = new URL(webGpuExport, pathToFileURL(manifest));
  const source = readFileSync(entry, 'utf8');
  const shared = /^import \{[^\n]+ as createRoot\$1,[^\n]+ as Canvas\$1 \} from '([^']+)';$/mu.exec(source)?.[1];
  if (!shared) {
    throw new Error('Fiber no longer forwards its WebGPU Canvas from the shared core.');
  }
  return new URL(shared, entry);
}

type Node = { type: string; start: number; end: number; [key: string]: unknown };

/** A parsed module and the text insertions planned for it. */
type Bundle = { code: string; body: Node[]; edits: { at: number; text: string }[] };

/** `name.property = …` with no further member access before the `=`. */
const STATIC_ASSIGNMENT = /^([A-Za-z_$][\w$]*)\.[A-Za-z_$][\w$]*\s*=(?!=)/u;

/** `name.property = value;` at the top level of a module, as the name it assigns to. */
function staticAssignmentTarget(bundle: Bundle, statement: Node): string | undefined {
  const text = statement.type === 'ExpressionStatement' ? bundle.code.slice(statement.start, statement.end) : '';
  return STATIC_ASSIGNMENT.exec(text)?.[1];
}

/** The names a declaration binds, with an empty name for a destructuring pattern. */
function declaredNames(statement: Node): string[] {
  if (statement.type === 'FunctionDeclaration') {
    return [((statement.id as Node | null)?.name as string | undefined) ?? ''];
  }
  const declarators = statement.type === 'VariableDeclaration' ? (statement.declarations as Node[]) : [];
  return declarators.map((declarator) => ((declarator.id as Node).name as string | undefined) ?? '');
}

/** Whether the bundle names `binding` as a whole identifier outside `body[first]` to `body[last]`. */
function namedOutside(bundle: Bundle, range: { first: number; last: number }, binding: string): boolean {
  const outside = bundle.code.slice(0, bundle.body[range.first].start) + bundle.code.slice(bundle.body[range.last].end);
  const escaped = binding.replace(/[\\^$.*+?()[\]{}|]/gu, '\\$&');
  return new RegExp(`(?<![\\w$.])${escaped}(?![\\w$])`, 'u').test(outside);
}

/** The index of the last `name.property = …;` that follows `body[index]`, past nothing but declarations. */
function lastStaticAssignment(bundle: Bundle, index: number, name: string): number {
  let last = index;
  for (let next = index + 1; next < bundle.body.length; next += 1) {
    if (staticAssignmentTarget(bundle, bundle.body[next]) === name) {
      last = next;
    } else if (declaredNames(bundle.body[next]).length === 0) {
      break;
    }
  }
  return last;
}

/**
 * Wraps `function name() {}` at `body[index]` and its statics in one pure call, and returns the index of the last statement it took.
 * fiber and drei declare `preloadDefaultOptions` between `useEnvironment` and its statics;
 * such a declaration moves into the call only when nothing else names it.
 */
function wrapHookStatics(bundle: Bundle, index: number): number {
  const statement = bundle.body[index];
  const name = ((statement.id as Node | null)?.name as string | undefined) ?? '';
  const range = { first: index, last: name ? lastStaticAssignment(bundle, index, name) : index };
  const enclosed = bundle.body.slice(index + 1, range.last).flatMap(declaredNames);
  const movable = (binding: string) => binding !== '' && !namedOutside(bundle, range, binding);
  if (range.last === index || !enclosed.every(movable)) {
    return index;
  }
  bundle.edits.push({ at: statement.start, text: `const ${name} = /* @__PURE__ */ (() => { ` });
  bundle.edits.push({ at: bundle.body[range.last].end, text: `; return ${name}; })();` });
  return range.last;
}

/**
 * drei: `const KTX2LoaderService = globalThis[SERVICE_KEY] || (globalThis[SERVICE_KEY] = new KTX2LoaderServiceImpl());` becomes a pure call.
 * Only that one: fiber's `context` and `catalogue` use the same pattern to share state across copies, and that registration must stay.
 */
function wrapGlobalSingletons(bundle: Bundle, statement: Node): void {
  const declarators = statement.type === 'VariableDeclaration' ? (statement.declarations as Node[]) : [];
  for (const declarator of declarators) {
    const init = declarator.init as Node | null;
    if ((declarator.id as Node).name === 'KTX2LoaderService' && init?.type === 'LogicalExpression') {
      bundle.edits.push({ at: init.start, text: '/* @__PURE__ */ (() => ' });
      bundle.edits.push({ at: init.end, text: ')()' });
    }
  }
}

/**
 * Rewrites a module so its hook statics and lazy singletons drop out when nothing uses them.
 * Fiber's shared core and drei's WebGPU bundle assign statics at module scope.
 * The bundler keeps a top-level `useGLTF.preload = …` whether or not `useGLTF` is used, because a property write counts as a side effect.
 * Those statics keep the GLTF, FBX, KTX2, EXR, HDR and gain-map loaders alive, and gain-map's decoder brings three's whole WebGL renderer with it, about 330 KB the table never runs.
 * Each `function useX() {}` followed directly by its `useX.property = …;` statements becomes a pure call that returns the function with the same properties, and drei's KTX2 service singleton becomes a pure call too.
 * The code only gains text around existing statements, so it still runs in the same order when it is used.
 */
export function pureStaticAssignments(code: string): string {
  const bundle: Bundle = { code, body: (parseAst(code) as unknown as { body: Node[] }).body, edits: [] };
  for (let index = 0; index < bundle.body.length; index += 1) {
    if (bundle.body[index].type === 'FunctionDeclaration') {
      index = wrapHookStatics(bundle, index);
    } else {
      wrapGlobalSingletons(bundle, bundle.body[index]);
    }
  }
  if (bundle.edits.length === 0) {
    throw new Error(
      'pureStaticAssignments found nothing to rewrite; the bundle changed shape, so check whether its loaders still drop out.'
    );
  }
  let rewritten = code;
  for (const { at, text } of bundle.edits.sort((a, b) => b.at - a.at)) {
    rewritten = rewritten.slice(0, at) + text + rewritten.slice(at);
  }
  return rewritten;
}

const CANVAS_BACKGROUND = 'backgroundProps && /* @__PURE__ */ jsx(Environment, { ...backgroundProps })';

/**
 * Cuts fiber's `<Canvas background>` support out of the shared Canvas module.
 * `<Canvas>` renders `<Environment>` for a `background` prop, and `<Environment>` reaches every loader `useEnvironment` can pick, so the statics rewrite alone leaves the gain-map decoder and three's WebGL renderer in the table chunk.
 * No canvas here passes `background` (scenes set `scene.background` themselves), so the prop now fails loudly instead of loading an environment.
 * The text is matched exactly, so an upgrade that moves it fails the build rather than quietly bringing the loaders back.
 */
export function withoutCanvasBackground(code: string): string {
  if (!code.includes(CANVAS_BACKGROUND)) {
    throw new Error(
      'withoutCanvasBackground: fiber no longer renders <Environment> for <Canvas background> the way it did; check whether its loaders still drop out of the table chunk.'
    );
  }
  return (
    code.replace(CANVAS_BACKGROUND, 'backgroundProps && canvasBackgroundIsNotBundled()') +
    '\nfunction canvasBackgroundIsNotBundled() {\n  throw new Error("<Canvas background> is not bundled in Dune Zone; set scene.background instead (scripts/lib/threeRendererStack.ts).");\n}\n'
  );
}

const INSPECTOR_SETTINGS = `if (typeof window !== "undefined") {
  await import('three/examples/jsm/inspector/tabs/Settings.js');
}`;

/**
 * Cuts drei's top-level `await import()` of three's Inspector Settings tab out of its WebGPU entry.
 * In a browser that import ran on every page with the table, fetching three's whole Inspector devtool (about 170 KB, 38 KB gzipped) and holding drei's module evaluation until it arrived.
 * Only drei's `<Inspector>` needs that tab registered, and no scene here renders it.
 * The text is matched exactly, so an upgrade that moves it fails the build rather than quietly bringing the Inspector back.
 */
export function withoutInspectorSettings(code: string): string {
  if (!code.includes(INSPECTOR_SETTINGS)) {
    throw new Error(
      "withoutInspectorSettings: drei no longer imports the Inspector Settings tab the way it did; check whether three's Inspector still loads with the table."
    );
  }
  /* The two newlines keep the three lines it replaces, so later lines keep their numbers for the map-less transform. */
  return code.replace(
    INSPECTOR_SETTINGS,
    "/* drei's Inspector Settings tab is not bundled (scripts/lib/threeRendererStack.ts). */\n\n"
  );
}

const DREI_WEBGPU = /\/@react-three\/drei\/webgpu\/index\.mjs$/u;

/**
 * Applies {@link pureStaticAssignments} to fiber's and drei's WebGPU entries, {@link withoutCanvasBackground} to fiber's and {@link withoutInspectorSettings} to drei's.
 */
export function threeRendererStackTreeShaking() {
  const fiberCore = `/@react-three/fiber/dist/shared/${basename(fileURLToPath(fiberWebGpuCore()))}`;
  return {
    name: 'dunezone:three-renderer-stack-tree-shaking',
    transform: {
      filter: { id: STATIC_ASSIGNMENT_BUNDLES },
      handler(code: string, id: string) {
        /* Only text is inserted or replaced within a line, so every original line keeps its number. */
        if (id.endsWith(fiberCore)) {
          return { code: withoutCanvasBackground(pureStaticAssignments(code)), map: null };
        }
        if (DREI_WEBGPU.test(id)) {
          return { code: withoutInspectorSettings(pureStaticAssignments(code)), map: null };
        }
      },
    },
  } satisfies Plugin;
}
