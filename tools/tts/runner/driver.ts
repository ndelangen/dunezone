import { Console } from 'node:console';
import { readSync, writeSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import { Table } from './api.ts';

// stdout carries requests to the Python table. Keep normal test logs in the console artifact.
globalThis.console = new Console(process.stderr);
const buffer = Buffer.alloc(65_536);
const sleepWord = new Int32Array(new SharedArrayBuffer(4));

// Accessing process.stdin or process.stdout can switch the pipe to nonblocking mode.
// Retry just the stalled syscall so we never resend a partial request.
function pipeIO(transfer: () => number) {
  const deadline = performance.now() + 120_000;
  for (;;) {
    try {
      return transfer();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EAGAIN' || performance.now() >= deadline) {
        throw error;
      }
      Atomics.wait(sleepWord, 0, 0, 1);
    }
  }
}

function request(fields: unknown[]) {
  const line = JSON.stringify(fields, (_, value: unknown) => {
    if (typeof value === 'number' && !Number.isFinite(value)) {
      throw new TypeError('Expected a finite number');
    }
    return value;
  });
  const data = Buffer.from(`${line}\n`);
  let offset = 0;
  while (offset < data.length) {
    const written = pipeIO(() => writeSync(1, data, offset, data.length - offset));
    if (!written) {
      throw new Error('The table closed while receiving a request.');
    }
    offset += written;
  }
}

function send(operation: string, ...args: unknown[]): unknown {
  request([operation, ...args]);
  // One synchronous response per request, including large catalogues and saved states.
  const chunks: Buffer[] = [];
  for (;;) {
    const n = pipeIO(() => readSync(0, buffer, 0, buffer.length, null));
    if (n === 0) {
      throw new Error('The table closed before responding.');
    }
    chunks.push(Buffer.from(buffer.subarray(0, n)));
    if (buffer[n - 1] === 10) {
      break;
    }
  }
  const reply: { value?: unknown; error?: string } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (reply.error) {
    throw new Error(reply.error);
  }
  return reply.value;
}

try {
  const [, , file, name, engine, save] = process.argv;
  if (!file || !name || (engine !== 'tts' && engine !== 'sim')) {
    throw new Error('Missing scenario arguments');
  }
  const tests = await import(pathToFileURL(file).href);
  const result: unknown = tests[name](new Table(send, engine, save));
  if (result !== undefined) {
    throw new TypeError('A synchronous scenario must return nothing.');
  }
  request(['passed']);
} catch (error) {
  request(['failed', error instanceof Error ? (error.stack ?? error.message) : String(error)]);
  process.exitCode = 1;
}
