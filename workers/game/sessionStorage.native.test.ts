import { DatabaseSync } from 'node:sqlite';

import { describe, expect, test } from 'vite-plus/test';

import { initializeSessionStorage } from '../../src/shared/play/engine/sessionStorage';

/* The part of a Durable Object's SqlStorage the initializer uses, over an in-memory SQLite database. */
function sqlStorage(database: DatabaseSync) {
  return {
    exec<Row extends Record<string, SqlStorageValue>>(query: string, ...bindings: SqlStorageValue[]) {
      const statement = database.prepare(query);
      const rows = statement.columns().length
        ? (statement.all(
            ...bindings.map((value) => (value instanceof ArrayBuffer ? new Uint8Array(value) : value))
          ) as Row[])
        : (statement.run(...bindings.map((value) => (value instanceof ArrayBuffer ? new Uint8Array(value) : value))),
          []);
      return { toArray: () => rows };
    },
  };
}

function actorColumns(database: DatabaseSync) {
  return database
    .prepare('PRAGMA table_info(actors)')
    .all()
    .map((column) => column.name);
}

describe('initializeSessionStorage', () => {
  test('a new game creates its actors with profile links', () => {
    const database = new DatabaseSync(':memory:');
    initializeSessionStorage(sqlStorage(database));
    expect(actorColumns(database)).toContain('profile_slug');
  });
});
