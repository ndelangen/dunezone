import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

import { z } from 'zod';

import type { Table } from '../../runner/api.ts';

export type Edition = 'KISS' | 'GF9';

function fixture(name: Edition | 'portable' | 'starter'): unknown {
  const python = process.env.TTS_PYTHON;
  if (!python) throw new Error('Run the Dune scenarios with run_scenarios.py.');
  const script = join(import.meta.dirname, 'catalogue.py');
  const raw = execFileSync(python, [script, name], {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  return JSON.parse(raw);
}

export function loadDune(table: Table, edition: Edition | 'portable') {
  const save = table.save ?? z.record(z.string(), z.json()).parse(fixture('starter'));
  if (table.engine === 'tts') {
    table.load(save);
    return;
  }
  const responses = z.record(z.string(), z.unknown()).parse(fixture(edition));
  table.load(save, { responses });
}
