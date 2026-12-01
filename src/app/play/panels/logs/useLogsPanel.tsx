import { useContext, useState } from 'react';

import { PanelTargetContext } from '../../compass/panelTarget';
import { LogsPanel } from './LogsPanel';
import type { LogsPanelLog } from './LogsPanel';

/**
 * The Logs Panel at a live table.
 * The log on show is the place its frame is set on, as the Faction info's seat is, so a deep link, a pin and a reload all keep it;
 * outside a frame it keeps the choice itself.
 */
export function ConnectedLogsPanel({ logs }: Readonly<{ logs: readonly LogsPanelLog[] }>) {
  const frame = useContext(PanelTargetContext);
  const [own, setOwn] = useState<string>();
  return <LogsPanel logs={logs} log={frame ? frame.target : own} onLog={frame ? frame.onTarget : setOwn} />;
}
