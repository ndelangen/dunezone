import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

import { z } from 'zod';

import type { Save, Table } from '../../runner/api.ts';

export type Edition = 'KISS' | 'GF9';

function starter(): Save {
  const raw = execFileSync('bun', ['tools/tts/build.ts'], {
    cwd: join(import.meta.dirname, '../../../..'),
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  return JSON.parse(raw);
}

export function loadDune(table: Table, edition: Edition | 'portable') {
  const save = table.save ?? starter();
  if (table.engine === 'tts') {
    table.load(save);
    return;
  }
  const python = process.env.TTS_PYTHON;
  if (!python) throw new Error('Run the Dune scenarios with run_scenarios.py.');
  const script = join(import.meta.dirname, 'catalogue.py');
  const raw = execFileSync(python, [script, edition], { encoding: 'utf8' });
  const responses = z.record(z.string(), z.unknown()).parse(JSON.parse(raw));
  table.load(save, { responses });
}
