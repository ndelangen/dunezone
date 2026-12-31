import { cleanName } from './label';

export function xmlLabel(value: string) {
  return cleanName(value, 'preserve').split('&').join('&amp;');
}

export function bidHint(value: string) {
  return xmlLabel(value).split('"').join('&quot;');
}

/* A transparent outer panel catches clicks. History leaves the dial free for bidding. */
export function frame(id: string, color: PlayerColor, width: number, height: number, side?: boolean) {
  const placement = side
    ? `rectAlignment="MiddleRight" offsetXY="-18 0" width="${width}" height="${height}"`
    : 'rectAlignment="MiddleCenter" width="100%" height="100%"';
  const xml = [
    `<Panel id="${id}" visibility="${color}" ${placement} color="#00000000" raycastTarget="true">
    <Panel width="${width}" height="${height}" color="#201A15">
`,
  ];

  function mark(x: number, y: number, w: number, h: number, ink: string, angle = 0) {
    xml.push(`        <Panel position="${Math.trunc(x)} ${Math.trunc(y)} 0" width="${w}" height="${h}" rotation="0 0 ${angle}" color="${ink}" raycastTarget="false"/>
`);
  }

  mark(0, 0, width - 4, height - 4, '#C6A16B');
  mark(0, 0, width - 8, height - 8, '#171514');
  mark(0, 0, width - 16, height - 16, '#6E5536');
  mark(0, 0, width - 18, height - 18, '#191716');
  for (const sign of [-1, 1]) {
    const y = sign * (height / 2 - 8);
    for (const edge of [-1, 1]) {
      const x = edge * (width / 2 - 8);
      mark(x - edge * 13, y, 26, 2, '#DEB77A');
      mark(x, y - sign * 13, 2, 26, '#DEB77A');
      mark(x, y, 6, 6, '#F2CE91', 45);
      mark(edge * 13, y, 4, 4, '#C6A16B', 45);
    }
    mark(0, y, 9, 9, '#DDB574', 45);
    mark(0, y, 5, 5, '#241D17', 45);
  }
  return xml;
}

export function heading(xml: string[], width: number, y: number, label: string, size: number) {
  const gap = size === 21 ? 78 : 114;
  const span = width / 2 - gap - 32;
  const baseline = Math.trunc(y);
  for (const sign of [-1, 1]) {
    const x = sign * Math.trunc(gap + span / 2);
    xml.push(`        <Panel position="${x} ${baseline} 0" width="${Math.trunc(span)}" height="1" color="#85643F" raycastTarget="false"/>
        <Panel position="${sign * gap} ${baseline} 0" width="6" height="6" rotation="0 0 45" color="#D9B477" raycastTarget="false"/>
`);
  }
  xml.push(`        <Text position="0 ${baseline} 0" width="${2 * gap - 10}" height="38" fontSize="${size}" fontStyle="Bold"
            resizeTextForBestFit="true" resizeTextMinSize="10" resizeTextMaxSize="${size}"
            color="#F6CF8D" raycastTarget="false">${label}</Text>
`);
}

export function finish(xml: string[]) {
  xml.push('</Panel></Panel>');
  return xml.join('');
}
