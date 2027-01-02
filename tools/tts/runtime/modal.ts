import { cleanName } from './label';

const background = '#191716';
const ink = '#FFE9BE';
const accent = '#F6CF8D|#FFE0A6|#CE9E5B|#645642';

function button(colors: string, textColor: string) {
  return { colors, textColor, xml: `colors="${colors}" textColor="${textColor}"` };
}

export const modal = {
  backdrop: '#100B0791',
  background,
  line: '#85643F',
  ink,
  muted: '#D9C6AA',
  gold: '#F6CF8D',
  neutral: button('#403529|#765536|#322720|#332923', ink),
  selected: button('#E0B97B|#F0CB8A|#C9A063|#DCB475', background),
  accent: button(accent, background),
  disabledAccent: button(accent, ink),
};

export function xmlLabel(value: string) {
  return cleanName(value, 'preserve').replaceAll('&', '&amp;');
}

function mark(x: number, y: number, width: number, height: number, color: string, angle = 0) {
  const rotation = angle === 0 ? '' : ` rotation="0 0 ${angle}"`;
  return `<Panel position="${x} ${y} 0" width="${width}" height="${height}"${rotation} color="${color}" raycastTarget="false"/>`;
}

/* The caller owns the outer panel, including which players can see and interact with it. */
export function modalFrame(width: number, height: number, content: string) {
  const brass = '#C6A16B';
  const frame = [
    mark(0, 0, width - 4, height - 4, brass),
    mark(0, 0, width - 8, height - 8, '#171514'),
    mark(0, 0, width - 16, height - 16, '#6E5536'),
    mark(0, 0, width - 18, height - 18, modal.background),
  ];
  for (const side of [-1, 1]) {
    const y = side * (height / 2 - 8);
    for (const edge of [-1, 1]) {
      const x = edge * (width / 2 - 8);
      frame.push(
        mark(x - edge * 13, y, 26, 2, '#DEB77A'),
        mark(x, y - side * 13, 2, 26, '#DEB77A'),
        mark(x, y, 6, 6, '#F2CE91', 45),
        mark(edge * 13, y, 4, 4, brass, 45)
      );
    }
    frame.push(mark(0, y, 9, 9, '#DDB574', 45), mark(0, y, 5, 5, '#241D17', 45));
  }
  return `<Panel width="${width}" height="${height}" color="${modal.background}" raycastTarget="true">
    ${frame.join('')}${content}</Panel>`;
}

export function modalRule(width: number, y: number) {
  return mark(0, y, width, 1, modal.line);
}

type HeaderLine = string | { text: string; id: string };

function line(value: HeaderLine, width: number, y: number, size: number, bold: boolean) {
  const text = typeof value === 'string' ? value : value.text;
  const id = typeof value === 'string' ? undefined : value.id;
  return `<Text ${id ? 'id="' + id + '"' : ''} position="0 ${y} 0" width="${width}" height="38"
    alignment="MiddleCenter" fontSize="${size}" fontStyle="${bold ? 'Bold' : 'Normal'}"
    color="${bold ? modal.gold : modal.muted}" resizeTextForBestFit="true"
    resizeTextMinSize="12" resizeTextMaxSize="${size}" raycastTarget="false">${xmlLabel(text)}</Text>`;
}

const headings = {
  title: { size: 26, minGap: 114 },
  section: { size: 21, minGap: 78 },
};

// Lua counts UTF-8 bytes. Let TTS fit non-ASCII names to the full width in either runtime.
function needsFullWidth(text: string) {
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) > 127) {
      return true;
    }
  }
  return false;
}

export function modalHeading(width: number, y: number, title: HeaderLine, kind: keyof typeof headings = 'title') {
  const { size, minGap } = headings[kind];
  const text = typeof title === 'string' ? title : title.text;
  const gap = Math.max(minGap, Math.ceil(text.length * size * 0.3));
  const span = Math.floor(width / 2) - gap - 4;
  /* Give long skin names and the narrow history panel the full title width. */
  if (span < 24 || needsFullWidth(text)) {
    return line(title, width, y, size, true);
  }
  const marks = [];
  for (const sign of [-1, 1]) {
    marks.push(
      mark(sign * (gap + Math.floor(span / 2)), y, span, 1, modal.line),
      mark(sign * gap, y, 6, 6, '#D9B477', 45)
    );
  }
  return marks.join('') + line(title, 2 * gap - 10, y, size, true);
}

export function modalHeader(width: number, top: number, title: HeaderLine, hint?: HeaderLine) {
  return modalHeading(width, top - 35, title) + (hint ? line(hint, width, top - 64, 16, false) : '');
}
