import { usesOnly } from '../../../src/shared/ascii';

export function hasRgb(hex?: string): hex is string {
  return !!hex && hex.length >= 7 && hex.startsWith('#') && usesOnly(hex.slice(1, 7), '0123456789abcdefABCDEF');
}

export function tint(hex?: string) {
  const color = hasRgb(hex) ? Number.parseInt(hex.slice(1, 7), 16) : 0xc1_9b_66;
  return {
    r: Math.floor(color / 65_536) / 255,
    g: (Math.floor(color / 256) % 256) / 255,
    b: (color % 256) / 255,
    a: 1,
  };
}
