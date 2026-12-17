import { PANEL_INFO } from '../panelInfo';

/** The Logs Panel's key; opened with a log's key beside it, it opens at that log: `openPanel(LOGS, 'battles')`. */
export const LOGS = PANEL_INFO.logs.key;

/** The four logs, each under the key it is opened at, in the order they stand in its select. */
export const LOG_INFO = [PANEL_INFO.gameLog, PANEL_INFO.audit, PANEL_INFO.battles, PANEL_INFO.transfers] as const;
export type LogKey = (typeof LOG_INFO)[number]['key'];
