/// <reference types="vite/client" />
import { convexTest } from 'convex-test';

import { registerApplicationComponents } from './components.test.fixture';
import schema from './schema';

const modules = import.meta.glob('./**/*.ts');

type ApplicationTestOptions = Omit<Parameters<typeof convexTest>[0], 'schema'>;

export function applicationTest(options: ApplicationTestOptions = {}) {
  const t = convexTest({ schema, modules, ...options });
  registerApplicationComponents(t);
  return t;
}
