import type { BugReportEnvironment } from '@shared/play/bugReports';
import { useMemo } from 'react';

import { useBoardSkinChoice, usePlanetShading } from '../../widgets/tabletop/boardSkinPreference';
import { BOARD_SKIN_LABELS } from '../../widgets/tabletop/boardSkins';
import { useCameraFollowsPhase } from '../../widgets/tabletop/cameraFollowsPhase';
import { usePointerNames } from '../../widgets/tabletop/pointerNames';
import { useTableLighting } from '../../widgets/tabletop/tableLighting';
import { useTablePanSpeed } from '../../widgets/tabletop/tablePanSpeed';
import { useTableVolume } from '../../widgets/tabletop/tableSounds';
import { usePanelDock } from '../compass/panelDockChoice';
import { useShortcutsButton } from '../compass/shortcutsButton';
import { useAutoClearChats } from '../notices/autoClearChats';
import { useChatNotices } from '../notices/chatNotices';
import { playUiScale } from './playUiScale';
import { usePlayUiSize } from './playUiScale';

type Settings = BugReportEnvironment['settings'];

const percent = (value: number) => `${Math.round(value * 100)}%`;

/** This viewer's game menu choices, by their menu labels, as a report carries them. */
export function useReportSettings(): Settings {
  const size = usePlayUiSize();
  const skin = useBoardSkinChoice();
  const planet = usePlanetShading();
  const follows = useCameraFollowsPhase();
  const names = usePointerNames();
  const lighting = useTableLighting();
  const pan = useTablePanSpeed();
  const volume = useTableVolume();
  const dock = usePanelDock();
  const shortcuts = useShortcutsButton();
  const chatNotices = useChatNotices();
  const autoClear = useAutoClearChats();
  return useMemo(
    () => ({
      'Interface size': percent(size),
      /* A custom skin is named by its id, which says exactly which one it was. */
      'Board skin': (BOARD_SKIN_LABELS as Record<string, string>)[skin] ?? skin,
      'Planet shading': planet,
      'Camera follows phase': follows,
      'Pointer names': names,
      'Table lighting': percent(lighting),
      'Pan speed': percent(pan),
      Volume: percent(volume),
      'Panel dock': dock,
      'Keyboard shortcuts button': shortcuts,
      'Chat notifications': chatNotices,
      'Clear chats each new turn': autoClear,
    }),
    [size, skin, planet, follows, names, lighting, pan, volume, dock, shortcuts, chatNotices, autoClear]
  );
}

const clip = (text: string, limit = 200) => (text.length > limit ? text.slice(0, limit) : text);

type Brand = Readonly<{ brand: string; version: string }>;
type UserAgentData = Readonly<{ brands?: readonly Brand[]; platform?: string }>;

/* The browser by name and major version, from client hints where the browser offers them, else from the user agent. */
export function browserName(userAgent: string, hints?: UserAgentData): string {
  const branded = hints?.brands?.find((entry) => !/not.?a.?brand|chromium/iu.test(entry.brand));
  if (branded) {
    return `${branded.brand} ${branded.version}`;
  }
  const patterns: readonly [string, RegExp][] = [
    ['Edge', /Edg\/(\d+)/u],
    ['Opera', /OPR\/(\d+)/u],
    ['Firefox', /Firefox\/(\d+)/u],
    ['Chrome', /Chrome\/(\d+)/u],
    ['Safari', /Version\/(\d+(?:\.\d+)?).*Safari/u],
  ];
  for (const [name, pattern] of patterns) {
    const match = pattern.exec(userAgent);
    if (match) {
      return `${name} ${match[1]}`;
    }
  }
  return 'Unknown browser';
}

export function osName(userAgent: string, hints?: UserAgentData): string {
  const patterns: readonly [string, RegExp][] = [
    ['Windows', /Windows NT/u],
    ['iPadOS', /iPad/u],
    ['iOS', /iPhone/u],
    ['macOS', /Mac OS X/u],
    ['Android', /Android/u],
    ['ChromeOS', /CrOS/u],
    ['Linux', /Linux/u],
  ];
  return hints?.platform || patterns.find(([, pattern]) => pattern.test(userAgent))?.[0] || 'Unknown OS';
}

type DebugInfo = Readonly<{ UNMASKED_VENDOR_WEBGL: number; UNMASKED_RENDERER_WEBGL: number }>;

/* The graphics the browser gives WebGL, read from a throwaway context so the table's own is never touched. */
function webgl(): BugReportEnvironment['webgl'] {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (!gl) {
      return null;
    }
    const debug = gl.getExtension('WEBGL_debug_renderer_info') as DebugInfo | null;
    const info = {
      version: clip(String(gl.getParameter(gl.VERSION))),
      vendor: clip(String(gl.getParameter(debug ? debug.UNMASKED_VENDOR_WEBGL : gl.VENDOR))),
      renderer: clip(String(gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER))),
    };
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return info;
  } catch {
    return null;
  }
}

const media = (query: string) => window.matchMedia(query).matches;

/** What the reporter's browser and table look like, collected when they send; nothing here names them. */
export function collectReportEnvironment(settings: Settings): BugReportEnvironment {
  const nav = navigator as Navigator & { userAgentData?: UserAgentData; deviceMemory?: number };
  let pointer: BugReportEnvironment['pointer'] = 'none';
  if (media('(pointer: fine)')) {
    pointer = 'fine';
  } else if (media('(pointer: coarse)')) {
    pointer = 'coarse';
  }
  return {
    browser: clip(browserName(nav.userAgent, nav.userAgentData)),
    os: clip(osName(nav.userAgent, nav.userAgentData)),
    screen: [Math.round(screen.width), Math.round(screen.height)],
    colorScheme: media('(prefers-color-scheme: dark)') ? 'dark' : 'light',
    reducedMotion: media('(prefers-reduced-motion: reduce)'),
    pointer,
    touchPoints: Math.min(64, nav.maxTouchPoints || 0),
    cores: nav.hardwareConcurrency || null,
    memoryGb: nav.deviceMemory ?? null,
    timeZone: clip(Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown'),
    webgl: webgl(),
    build: clip(clientBuild(import.meta.url)),
    page: clip(location.pathname, 400),
    settings: { ...settings, 'Interface scale (with screen)': percent(playUiScale()) },
  };
}

/**
 * The Play client a report came from, named by the hashed chunk this code shipped in, which changes with every release of the table.
 * A commit id would serve too, but writing it into the bundle would change the publisher's renderer identity on every commit.
 */
export function clientBuild(moduleUrl: string): string {
  const file = new URL(moduleUrl).pathname.split('/').pop() ?? '';
  return /-[\w-]{6,}\.js$/u.test(file) ? file : 'development';
}
