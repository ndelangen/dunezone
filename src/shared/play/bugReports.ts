import { z } from 'zod';

export const BUG_REPORT_LABEL = 'reported-bug';
export const BUG_REPORT_REPOSITORY = 'ndelangen/dunezone';
export const bugReportIdSchema = z.uuid();
export const bugReportDescriptionSchema = z.strictObject({
  description: z.string().trim().min(1, 'Describe what went wrong.').max(8000),
});
export const bugReportDiagnosticsSchema = z.strictObject({
  clientRevision: z.number().int().nonnegative(),
  connection: z
    .enum(['connecting', 'authorized', 'suspended', 'reconnecting', 'denied', 'offline', 'closed'])
    .catch('offline'),
  viewport: z.tuple([z.number().int().min(0).max(32_768), z.number().int().min(0).max(32_768)]),
  pixelRatio: z.number().min(0).max(16),
  language: z.string().max(80),
  userAgent: z.string().max(1024),
  online: z.boolean(),
});
const label = z.string().max(200);
/** What the reporter's browser and table look like: enough to reproduce a rendering or input problem, never who they are. */
export const bugReportEnvironmentSchema = z.strictObject({
  browser: label,
  os: label,
  screen: z.tuple([z.number().int().min(0).max(32_768), z.number().int().min(0).max(32_768)]),
  colorScheme: z.enum(['light', 'dark']),
  reducedMotion: z.boolean(),
  pointer: z.enum(['fine', 'coarse', 'none']),
  touchPoints: z.number().int().min(0).max(64),
  cores: z.number().int().min(0).max(1024).nullable(),
  memoryGb: z.number().min(0).max(1024).nullable(),
  timeZone: label,
  webgl: z.strictObject({ version: label, vendor: label, renderer: label }).nullable(),
  build: label,
  page: z.string().max(400),
  /** The viewer's own table choices from the game menu, by their menu label. */
  settings: z
    .record(label, z.union([z.string().max(80), z.number(), z.boolean()]))
    .refine((settings) => Object.keys(settings).length <= 40, 'Too many settings.'),
});
/** The log levels a report counts as errors, in the Panel before sending and in the issue after. */
export const BUG_REPORT_ERROR_LEVELS: ReadonlySet<string> = new Set([
  'error',
  'uncaught',
  'unhandledrejection',
  'resource',
]);

const bugReportBrowserSchema = z.strictObject({
  snapshot: z.json(),
  conversations: z.json(),
  logs: z
    .array(
      z.strictObject({
        at: z.string().max(40),
        level: z.enum([
          'log',
          'info',
          'warn',
          'error',
          'debug',
          'trace',
          'console',
          'uncaught',
          'unhandledrejection',
          'resource',
        ]),
        text: z.string().max(8192),
      })
    )
    .max(500),
  droppedLogs: z.number().int().nonnegative(),
  diagnostics: bugReportDiagnosticsSchema,
  environment: bugReportEnvironmentSchema.optional(),
});
export const bugReportRequestSchema = z.discriminatedUnion('operation', [
  bugReportDescriptionSchema.extend({
    operation: z.literal('send'),
    requestId: bugReportIdSchema,
    pass: z.string().min(1).max(4096),
    browser: bugReportBrowserSchema,
  }),
  z.strictObject({ operation: z.literal('status'), requestId: bugReportIdSchema, pass: z.string().min(1).max(4096) }),
]);
export const bugReportProgressSchema = z.strictObject({
  requestId: bugReportIdSchema,
  stage: z.enum(['collecting', 'creating', 'complete', 'failed', 'uncertain']),
  issueUrl: z
    .string()
    .regex(/^https:\/\/github\.com\/ndelangen\/dunezone\/issues\/\d+$/u)
    .optional(),
  message: z.string().max(600).optional(),
});
export type BugReportDescription = z.infer<typeof bugReportDescriptionSchema>;
export type BugReportEnvironment = z.infer<typeof bugReportEnvironmentSchema>;
export type BugReportBrowser = z.infer<typeof bugReportBrowserSchema>;
export type BugReportRequest = z.infer<typeof bugReportRequestSchema>;
export type BugReportProgress = z.infer<typeof bugReportProgressSchema>;

export const BUG_REPORT_DISCLOSURE = [
  'This public GitHub issue includes the full game state:',
  'all hidden cards, deck order, predictions and battle plans.',
  'It adds your browser state, logs and errors.',
  'The Game log records this export.',
  'Chat messages are replaced by their original length. Sign-in credentials are excluded.',
] as const;

/** How the Game log words a report's request, after the requester's name; the table reads it back to tell every other player. */
export const BUG_REPORT_REQUESTED =
  " requested a bug report that exports the full game state, including every player's hidden information.";

/* A report's request as a Game log row records it. */
type LoggedReportRequest = { requester: string; requestId: string };

/** Reads a report's request back from its Game log row (who asked, and the request id the asking page chose), or null for any other row, the published one included. */
export function bugReportRequest(text: string): LoggedReportRequest | null {
  const at = text.indexOf(BUG_REPORT_REQUESTED);
  const requestId = /Report (\S+)\.$/u.exec(text.slice(at + BUG_REPORT_REQUESTED.length))?.[1];
  return at > 0 && requestId ? { requester: text.slice(0, at), requestId } : null;
}
