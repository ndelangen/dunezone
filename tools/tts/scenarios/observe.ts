import { readFileSync } from 'node:fs';

// Each expression runs in its own scope, even after the scenario reloads a save.
const lua = readFileSync(new URL('./observe.lua', import.meta.url), 'utf8');
export const observe = `(function(require, ...)\n${lua}\nend)()`;
