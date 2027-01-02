import { modal, modalFrame, xmlLabel } from './modal';

export function bidHint(value: string) {
  return xmlLabel(value).replaceAll('"', '&quot;');
}

/* History leaves the dial free for bidding. Payment and Options catch clicks over the whole table. */
export function frame(id: string, color: PlayerColor, width: number, height: number, content: string, side?: boolean) {
  const placement = side
    ? `rectAlignment="MiddleRight" offsetXY="-18 0" width="${width}" height="${height}" color="#00000000"`
    : `rectAlignment="MiddleCenter" width="100%" height="100%" color="${modal.backdrop}"`;
  return `<Panel id="${id}" visibility="${color}" ${placement} raycastTarget="true">
    ${modalFrame(width, height, content)}</Panel>`;
}
