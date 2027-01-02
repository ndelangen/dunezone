import { cleanName } from './label';

export const modal = {
  backdrop: '#04081091',
  background: '#151B25',
  line: '#394249',
  ink: '#FFF4DC',
  muted: '#B1C3C4',
  gold: '#E9BF7F',
  grey: '#41494E|#58646B|#303A41|#262E36',
  selected: '#285851|#366F65|#244940|#262E36',
  accent: '#E7BC79|#FFE0A6|#CE9E5B|#645642',
};

export function xmlLabel(value: string) {
  return cleanName(value, 'preserve').replaceAll('&', '&amp;');
}

/* The caller owns the outer panel, including which players can see and interact with it. */
export function modalFrame(width: number, height: number, content: string) {
  return `<Panel width="${width}" height="${height}" color="${modal.background}" raycastTarget="true">
    <Panel rectAlignment="UpperCenter" width="${width}" height="3" color="${modal.gold}" raycastTarget="false"/>
    ${content}</Panel>`;
}

export function modalRule(width: number, y: number) {
  return `<Panel position="0 ${y} 0" width="${width}" height="1" color="${modal.line}" raycastTarget="false"/>`;
}

type HeaderLine = string | { text: string; id: string };

export function modalHeader(width: number, top: number, title: HeaderLine, hint?: HeaderLine) {
  function line(value: HeaderLine, y: number, size: number, color: string) {
    const text = typeof value === 'string' ? value : value.text;
    const id = typeof value === 'string' ? undefined : value.id;
    return `<Text ${id ? 'id="' + id + '"' : ''} position="0 ${y} 0" width="${width}" height="38"
        alignment="MiddleCenter" fontSize="${size}" color="${color}" resizeTextForBestFit="true"
        resizeTextMinSize="12" resizeTextMaxSize="${size}" raycastTarget="false">${xmlLabel(text)}</Text>`;
  }
  return line(title, top - 35, 26, modal.gold) + (hint ? line(hint, top - 64, 16, modal.muted) : '');
}
