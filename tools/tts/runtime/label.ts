/* Locale-sensitive Lua control patterns can remove individual bytes of UTF-8 names. */
function isControl(code: number) {
  return code < 32 || code === 127;
}

export function stripMarkup(text: string, control?: string) {
  let name = '';
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (!'[]<>'.includes(char)) {
      name += control !== undefined && isControl(text.charCodeAt(i)) ? control : char;
    }
  }
  return name;
}

/** Remove TTS markup. Peek notices preserve spacing, while spice labels fit on one line. */
export function cleanName(text: string, spacing: 'collapse' | 'preserve') {
  if (spacing === 'preserve') {
    return stripMarkup(text, '');
  }
  return stripMarkup(text, ' ')
    .split(' ')
    .filter((word) => word !== '')
    .join(' ');
}

function inRange(code: number, min: number, max: number) {
  return code >= min && code <= max;
}

/* Lua scans bytes. Restrict case folding and punctuation to ASCII to keep UTF-8 names intact. */
function separator(code: number) {
  return (
    inRange(code, 9, 13) ||
    inRange(code, 32, 47) ||
    inRange(code, 58, 64) ||
    inRange(code, 91, 96) ||
    inRange(code, 123, 126)
  );
}

export function asciiWords(text: string) {
  let name = '';
  let gap = false;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (separator(code)) {
      gap = name !== '';
    } else {
      if (gap) {
        name += ' ';
        gap = false;
      }
      name += code >= 65 && code <= 90 ? text[i].toLowerCase() : text[i];
    }
  }
  return name;
}

/** TTS places the 3DText origin above the first line of ink. */
export function nativeTextOffset(text: string, size: number, lines = 1) {
  const descender = ['f', 'g', 'j', 'p', 'q', 'y'].some((letter) => text.includes(letter));
  return size * ((descender ? 0.01095 : 0.00935) + (lines - 1) * 0.0125);
}
