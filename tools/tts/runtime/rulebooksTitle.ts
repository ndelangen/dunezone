import { stripMarkup } from './label';

// The catalogue keeps leading and trailing spaces. PDF titles also remove control characters.
export function singleLine(name: string, pdf = false) {
  const clean = stripMarkup(name, pdf ? '' : undefined);
  let title = '';
  let gap = false;
  for (let i = 0; i < clean.length; i++) {
    if (' \t\r\n\v\f'.includes(clean[i])) {
      if (!gap) {
        title += ' ';
      }
      gap = true;
    } else {
      title += clean[i];
      gap = false;
    }
  }
  return title;
}

// Preserve the saved table's byte cutoff. Drop the last UTF-8 sequence before appending the ellipsis.
export function abridge(name: string, limit: number) {
  if (name.length <= limit) {
    return name;
  }
  let end = limit - 1;
  let pos = end - 1;
  while (pos >= 0 && name.charCodeAt(pos) >= 128 && name.charCodeAt(pos) <= 191) {
    pos--;
  }
  if (pos >= 0 && name.charCodeAt(pos) >= 194 && name.charCodeAt(pos) <= 244) {
    end = pos;
  }
  return name.slice(0, end) + '…';
}

export function coverLabel(name: string) {
  const title = singleLine(name).split('’').join("'");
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
