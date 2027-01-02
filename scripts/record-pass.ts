/*
 * Stages the record prior-pass restores: each file in $FILES at its workspace path, beside the address of this run.
 * `.github/actions/record-pass` runs it as a job's last step and uploads the directory.
 */
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { required } from './lib/github-actions';
import { RUN_URL_FILE } from './prior-pass';

export function stagePass(files: readonly string[], run: string, workspace: string, record: string): void {
  rmSync(record, { recursive: true, force: true });
  mkdirSync(path.join(record, path.dirname(RUN_URL_FILE)), { recursive: true });
  writeFileSync(path.join(record, RUN_URL_FILE), `${run}\n`);
  for (const file of files) {
    /* A report the run did not write is left out, as its own coverage upload left it out, so a reuse uploads what this run did. */
    if (existsSync(path.join(workspace, file))) {
      cpSync(path.join(workspace, file), path.join(record, file));
    } else {
      console.log(`::warning::${file} was to be recorded but does not exist, so the record carries no copy of it.`);
    }
  }
}

if (import.meta.main) {
  const files = (process.env.FILES ?? '').split('\n').filter((file) => file !== '');
  const record = path.join(required(process.env, 'RUNNER_TEMP'), 'ci-pass-record');
  stagePass(files, required(process.env, 'RUN_URL'), process.cwd(), record);
}
