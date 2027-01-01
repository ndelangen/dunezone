import { stripMarkup } from './label';

// The catalogue keeps leading and trailing spaces. PDF titles also remove control characters.
export function singleLine(name: string, pdf = false) {
  const clean = stripMarkup(name, pdf ? '' : undefined);
  let title = '';
  let gap = false;
  for (const char of clean) {
    if (' \t\r\n\v\f'.includes(char)) {
      if (!gap) {
        title += ' ';
      }
      gap = true;
    } else {
      title += char;
      gap = false;
    }
  }
  return title;
}

/* The old table drops the last multibyte sequence before the ellipsis, even when it fits exactly. */
function byteCutoff(name: string, end: number) {
  for (let pos = end - 1; pos >= 0; pos--) {
    const byte = name.charCodeAt(pos);
    if (byte < 128 || byte > 191) {
      return byte >= 194 && byte <= 244 ? pos : end;
    }
  }
  return end;
}

export function abridge(name: string, limit: number) {
  if (name.length <= limit) {
    return name;
  }
  return name.slice(0, byteCutoff(name, limit - 1)) + '…';
}

export function coverLabel(name: string) {
  const title = singleLine(name).replaceAll('’', "'");
  if (title.length <= 17) {
    return { title, size: Math.min(56, Math.floor(655 / Math.max(1, title.length))) };
  }
  const middle = title.length / 2;
  let split: number | undefined;
  for (let i = 0; i < title.length; i++) {
    // The old layout measured the space at its one-based character position.
    if (title[i] === ' ' && (split === undefined || Math.abs(middle - (i + 1)) < Math.abs(middle - (split + 1)))) {
      split = i;
    }
  }
  if (split === undefined) {
    return { title: abridge(title, 20), size: 32 };
  }
  return { title: abridge(title.slice(0, split), 20) + '\n' + abridge(title.slice(split + 1), 20), size: 29 };
}
