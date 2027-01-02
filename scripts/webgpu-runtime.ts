import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { version as osVersion } from 'node:os';

import { required, setOutput } from './lib/github-actions';

function version(file: string) {
  return execFileSync(file, ['--version'], { encoding: 'utf8' }).trim();
}

export function nodeVersion() {
  const node = Bun.which('node');
  if (!node) {
    throw new Error('Node is missing from the runner');
  }
  return version(node);
}

export function recordRuntime(node: string, browserVersion = version) {
  const values = [
    required(process.env, 'ImageOS'),
    required(process.env, 'ImageVersion'),
    required(process.env, 'RUNNER_ARCH'),
    node,
    process.versions.bun ?? process.version,
    osVersion(),
    browserVersion(required(process.env, 'CHROMIUM')).trim(),
  ];
  if (values.some((value) => !value)) {
    throw new Error('Missing WebGPU runner version');
  }
  setOutput('digest', createHash('sha256').update(JSON.stringify(values)).digest('hex'));
}

if (import.meta.main) {
  recordRuntime(nodeVersion());
}
