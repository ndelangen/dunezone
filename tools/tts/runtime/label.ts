/* Locale-sensitive Lua control patterns can remove individual bytes of UTF-8 names. */
function isControl(code: number) {
  return code < 32 || code === 127;
}

function plainName(text: string, control: string) {
  let name = '';
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (!'[]<>'.includes(char)) {
      name += isControl(text.charCodeAt(i)) ? control : char;
    }
  }
  return name;
}

/** Remove TTS markup. Peek notices preserve spacing, while spice labels fit on one line. */
export function cleanName(text: string, spacing: 'collapse' | 'preserve') {
  if (spacing === 'preserve') {
    return plainName(text, '');
  }
  return plainName(text, ' ')
    .split(' ')
    .filter((word) => word !== '')
    .join(' ');
}
