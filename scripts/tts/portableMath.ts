/**
 * Math functions that give the same bits on every machine.
 * JavaScriptCore passes Math.sin and its relatives to the system maths library, and macOS and Linux round differently.
 * A difference in the last bit can move a vertex across a rounding step or change the triangulation, so a model built on a Mac would get a different file name from the one the deploy publishes.
 * These ports of FreeBSD's msun (the fdlibm routines) use only IEEE arithmetic and sqrt, which every platform rounds the same way.
 * Most stay within two units in the last place of the system library.
 * Tangent reaches three, and pow with a fractional exponent about 25.
 */

/*
 * The routines below are ported from FreeBSD's msun, which carries these notices:
 *
 * Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
 * Copyright (C) 2004 by Sun Microsystems, Inc. All rights reserved.
 *
 * Developed at SunPro, a Sun Microsystems, Inc. business.
 * Permission to use, copy, modify, and distribute this
 * software is freely granted, provided that this notice
 * is preserved.
 */

const view = new DataView(new ArrayBuffer(8));

function high(x: number) {
  view.setFloat64(0, x);
  return view.getInt32(0);
}

function low(x: number) {
  view.setFloat64(0, x);
  return view.getUint32(4);
}

function withHigh(x: number, hi: number) {
  view.setFloat64(0, x);
  view.setInt32(0, hi);
  return view.getFloat64(0);
}

function fromWords(hi: number, lo: number) {
  view.setInt32(0, hi);
  view.setUint32(4, lo);
  return view.getFloat64(0);
}

/** 2^k for an exponent inside the normal range. */
function twoTo(k: number) {
  return fromWords((k + 1023) << 20, 0);
}

function kernelSin(x: number, y: number, tail: boolean) {
  if ((high(x) & 0x7f_ff_ff_ff) < 0x3e_40_00_00 && Math.trunc(x) === 0) {
    return x;
  }
  const z = x * x;
  const v = z * x;
  const r =
    8.33333333332248946124e-3 +
    z *
      (-1.98412698298579493134e-4 +
        z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10)));
  if (!tail) {
    return x + v * (-1.66666666666666324348e-1 + z * r);
  }
  return x - (z * (0.5 * y - v * r) - y - v * -1.66666666666666324348e-1);
}

function kernelCos(x: number, y: number) {
  const ix = high(x) & 0x7f_ff_ff_ff;
  if (ix < 0x3e_40_00_00 && Math.trunc(x) === 0) {
    return 1;
  }
  const z = x * x;
  const r =
    z *
    (4.16666666666666019037e-2 +
      z *
        (-1.38888888888741095749e-3 +
          z *
            (2.48015872894767294178e-5 +
              z * (-2.75573143513906633035e-7 + z * (2.0875723212981748279e-9 + z * -1.13596475577881948265e-11)))));
  if (ix < 0x3f_d3_33_33) {
    return 1 - (0.5 * z - (z * r - x * y));
  }
  const qx = ix > 0x3f_e9_00_00 ? 0.28125 : fromWords(ix - 0x00_20_00_00, 0);
  return 1 - qx - (0.5 * z - qx - (z * r - x * y));
}

/** The medium-size reduction of msun's e_rem_pio2.c stays accurate below about 2^20 · π/2, which is the high word 0x413921fb. */
const REDUCTION_LIMIT = 0x41_39_21_fb;

/** Reduce x to y0 + y1 in [-π/4, π/4] and return the quadrant. */
function reduce(x: number): [number, number, number] {
  const hx = high(x);
  const ix = hx & 0x7f_ff_ff_ff;
  if (ix >= REDUCTION_LIMIT) {
    throw new RangeError(`Portable trigonometry only reduces angles below 1,647,099 radians, not ${x}`);
  }
  const t = Math.abs(x);
  const n = Math.trunc(t * 6.36619772367581382433e-1 + 0.5);
  let r = t - n * 1.57079632673412561417;
  let w = n * 6.07710050650619224932e-11;
  let y0 = r - w;
  const j = ix >> 20;
  if (j - ((high(y0) >> 20) & 0x7_ff) > 16) {
    let s = r;
    w = n * 6.0771005063039659766e-11;
    r = s - w;
    w = n * 2.02226624879595063154e-21 - (s - r - w);
    y0 = r - w;
    if (j - ((high(y0) >> 20) & 0x7_ff) > 49) {
      s = r;
      w = n * 2.0222662487111664558e-21;
      r = s - w;
      w = n * 8.47842766036889956997e-32 - (s - r - w);
      y0 = r - w;
    }
  }
  const y1 = r - y0 - w;
  return hx < 0 ? [-n, -y0, -y1] : [n, y0, y1];
}

function sin(x: number) {
  if ((high(x) & 0x7f_ff_ff_ff) <= 0x3f_e9_21_fb) {
    return kernelSin(x, 0, false);
  }
  if (!Number.isFinite(x)) {
    return NaN;
  }
  const [n, y0, y1] = reduce(x);
  switch (n & 3) {
    case 0:
      return kernelSin(y0, y1, true);
    case 1:
      return kernelCos(y0, y1);
    case 2:
      return -kernelSin(y0, y1, true);
    default:
      return -kernelCos(y0, y1);
  }
}

function cos(x: number) {
  if ((high(x) & 0x7f_ff_ff_ff) <= 0x3f_e9_21_fb) {
    return kernelCos(x, 0);
  }
  if (!Number.isFinite(x)) {
    return NaN;
  }
  const [n, y0, y1] = reduce(x);
  switch (n & 3) {
    case 0:
      return kernelCos(y0, y1);
    case 1:
      return -kernelSin(y0, y1, true);
    case 2:
      return -kernelCos(y0, y1);
    default:
      return kernelSin(y0, y1, true);
  }
}

function tan(x: number) {
  if ((high(x) & 0x7f_ff_ff_ff) <= 0x3f_e9_21_fb) {
    return kernelSin(x, 0, false) / kernelCos(x, 0);
  }
  if (!Number.isFinite(x)) {
    return NaN;
  }
  const [n, y0, y1] = reduce(x);
  return n & 1 ? -kernelCos(y0, y1) / kernelSin(y0, y1, true) : kernelSin(y0, y1, true) / kernelCos(y0, y1);
}

const atanHigh = [
  4.63647609000806093515e-1, 7.85398163397448278999e-1, 9.82793723247329054082e-1, 1.570796326794896558,
];
const atanLow = [
  2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17,
];

function atan(value: number) {
  const hx = high(value);
  const ix = hx & 0x7f_ff_ff_ff;
  if (ix >= 0x44_10_00_00) {
    if (Number.isNaN(value)) {
      return NaN;
    }
    return hx > 0 ? atanHigh[3]! + atanLow[3]! : -atanHigh[3]! - atanLow[3]!;
  }
  let x = value;
  let id = -1;
  if (ix < 0x3f_dc_00_00) {
    if (ix < 0x3e_40_00_00) {
      return x;
    }
  } else {
    x = Math.abs(x);
    if (ix < 0x3f_f3_00_00) {
      if (ix < 0x3f_e6_00_00) {
        id = 0;
        x = (2 * x - 1) / (2 + x);
      } else {
        id = 1;
        x = (x - 1) / (x + 1);
      }
    } else if (ix < 0x40_03_80_00) {
      id = 2;
      x = (x - 1.5) / (1 + 1.5 * x);
    } else {
      id = 3;
      x = -1 / x;
    }
  }
  const z = x * x;
  const w = z * z;
  const s1 =
    z *
    (3.33333333333329318027e-1 +
      w *
        (1.42857142725034663711e-1 +
          w *
            (9.09088713343650656196e-2 +
              w * (6.66107313738753120669e-2 + w * (4.97687799461593236017e-2 + w * 1.62858201153657823623e-2)))));
  const s2 =
    w *
    (-1.99999999998764832476e-1 +
      w *
        (-1.1111110405462355788e-1 +
          w * (-7.69187620504482999495e-2 + w * (-5.83357013379057348645e-2 + w * -3.6531572744216915527e-2))));
  if (id < 0) {
    return x - x * (s1 + s2);
  }
  const result = atanHigh[id]! - (x * (s1 + s2) - atanLow[id]! - x);
  return hx < 0 ? -result : result;
}

const PI_LOW = 1.2246467991473532e-16;

function atan2(y: number, x: number) {
  if (Number.isNaN(x) || Number.isNaN(y)) {
    return NaN;
  }
  if (x === 1) {
    return atan(y);
  }
  /* Bit 0 is the sign of y and bit 1 the sign of x, as in msun. */
  const quadrant = ((high(y) >>> 31) & 1) | ((high(x) >>> 30) & 2);
  if (y === 0) {
    return quadrant === 2 ? Math.PI : quadrant === 3 ? -Math.PI : y;
  }
  if (x === 0) {
    return y < 0 ? -Math.PI / 2 : Math.PI / 2;
  }
  if (!Number.isFinite(x)) {
    const angle = Number.isFinite(y) ? 0 : Math.PI / 4;
    return [angle, -angle, Math.PI - angle, angle - Math.PI][quadrant]!;
  }
  if (!Number.isFinite(y)) {
    return y < 0 ? -Math.PI / 2 : Math.PI / 2;
  }
  const k = ((high(y) & 0x7f_ff_ff_ff) - (high(x) & 0x7f_ff_ff_ff)) >> 20;
  const z = k > 60 ? Math.PI / 2 + 0.5 * PI_LOW : x < 0 && k < -60 ? 0 : atan(Math.abs(y / x));
  switch (quadrant) {
    case 0:
      return z;
    case 1:
      return -z;
    case 2:
      return Math.PI - (z - PI_LOW);
    default:
      return z - PI_LOW - Math.PI;
  }
}

function asin(x: number) {
  return atan2(x, Math.sqrt((1 - x) * (1 + x)));
}

function acos(x: number) {
  return atan2(Math.sqrt((1 - x) * (1 + x)), x);
}

const LN2_HIGH = 6.9314718036912381649e-1;
const LN2_LOW = 1.90821492927058770002e-10;

function log(value: number) {
  let x = value;
  let hx = high(x);
  let k = 0;
  if (hx < 0x00_10_00_00) {
    if (((hx & 0x7f_ff_ff_ff) | low(x)) === 0) {
      return -Infinity;
    }
    if (hx < 0) {
      return NaN;
    }
    k -= 54;
    x *= 1.8014398509481984e16;
    hx = high(x);
  }
  if (hx >= 0x7f_f0_00_00) {
    return x + x;
  }
  k += (hx >> 20) - 1023;
  hx &= 0x00_0f_ff_ff;
  const i = (hx + 0x9_5f_64) & 0x10_00_00;
  x = withHigh(x, hx | (i ^ 0x3f_f0_00_00));
  k += i >> 20;
  const f = x - 1;
  const dk = k;
  if ((0x00_0f_ff_ff & (2 + hx)) < 3) {
    if (f === 0) {
      return k === 0 ? 0 : dk * LN2_HIGH + dk * LN2_LOW;
    }
    const r = f * f * (0.5 - 0.3333333333333333 * f);
    return k === 0 ? f - r : dk * LN2_HIGH - (r - dk * LN2_LOW - f);
  }
  const s = f / (2 + f);
  const z = s * s;
  const w = z * z;
  const t1 = w * (3.999999999940941908e-1 + w * (2.222219843214978396e-1 + w * 1.531383769920937332e-1));
  const t2 =
    z *
    (6.66666666666673513e-1 +
      w * (2.857142874366239149e-1 + w * (1.818357216161805012e-1 + w * 1.479819860511658591e-1)));
  const r = t2 + t1;
  if (((hx - 0x6_14_7a) | (0x6_b8_51 - hx)) > 0) {
    const hfsq = 0.5 * f * f;
    return k === 0 ? f - (hfsq - s * (hfsq + r)) : dk * LN2_HIGH - (hfsq - (s * (hfsq + r) + dk * LN2_LOW) - f);
  }
  return k === 0 ? f - s * (f - r) : dk * LN2_HIGH - (s * (f - r) - dk * LN2_LOW - f);
}

function log2(x: number) {
  /* A power of two has an exact answer that callers may compare or floor. */
  if (x > 0 && x < Infinity && high(x) >= 0x00_10_00_00 && (high(x) & 0x00_0f_ff_ff) === 0 && low(x) === 0) {
    return (high(x) >> 20) - 1023;
  }
  return log(x) / Math.LN2;
}

const powersOfTen = Array.from({ length: 45 }, (_, i) => Number(`1e${i - 22}`));

function log10(x: number) {
  const exact = powersOfTen.indexOf(x);
  return exact >= 0 ? exact - 22 : log(x) / Math.LN10;
}

function exp(value: number) {
  let x = value;
  const hx = high(x) & 0x7f_ff_ff_ff;
  const negative = x < 0;
  if (hx >= 0x40_86_2e_42) {
    if (Number.isNaN(x)) {
      return NaN;
    }
    if (x > 7.09782712893383973096e2) {
      return Infinity;
    }
    if (x < -7.4513321910194110842e2) {
      return 0;
    }
  }
  let hi = 0;
  let lo = 0;
  let k = 0;
  if (hx > 0x3f_d6_2e_42) {
    if (hx < 0x3f_f0_a2_b2) {
      hi = x - (negative ? -LN2_HIGH : LN2_HIGH);
      lo = negative ? -LN2_LOW : LN2_LOW;
      k = negative ? -1 : 1;
    } else {
      k = Math.trunc(1.442695040888963387 * x + (negative ? -0.5 : 0.5));
      hi = x - k * LN2_HIGH;
      lo = k * LN2_LOW;
    }
    x = hi - lo;
  } else if (hx < 0x3e_30_00_00) {
    return 1 + x;
  }
  const t = x * x;
  const c =
    x -
    t *
      (1.66666666666666019037e-1 +
        t *
          (-2.77777777770155933842e-3 +
            t * (6.61375632143793436117e-5 + t * (-1.6533902205465251539e-6 + t * 4.13813679705723846039e-8))));
  if (k === 0) {
    return 1 - ((x * c) / (c - 2) - x);
  }
  const y = 1 - (lo - (x * c) / (2 - c) - hi);
  if (k === 1024) {
    return y * 2 * twoTo(1023);
  }
  return k >= -1021 ? y * twoTo(k) : y * twoTo(k + 1000) * twoTo(-1000);
}

const nativePow = Math.pow;

function wholePower(x: number, n: number) {
  let base = x;
  let remaining = n;
  let result = 1;
  while (remaining > 0) {
    if (remaining % 2 === 1) {
      result *= base;
    }
    base *= base;
    remaining = Math.floor(remaining / 2);
  }
  return result;
}

function pow(x: number, y: number) {
  /* ECMAScript fixes these results exactly, so the native function agrees everywhere. */
  if (y === 0 || x === 0 || !Number.isFinite(x) || !Number.isFinite(y)) {
    return nativePow(x, y);
  }
  /* Repeated squaring keeps whole powers such as 10⁴ and 2⁵² exact. */
  if (Number.isInteger(y) && Math.abs(y) <= 1024) {
    const result = wholePower(x, Math.abs(y));
    if (y > 0) {
      return result;
    }
    /* When xⁿ overflows, x⁻ⁿ can still be a nonzero subnormal such as 2⁻¹⁰²⁴, so square the reciprocal instead. */
    return Number.isFinite(result) ? 1 / result : wholePower(1 / x, -y);
  }
  if (x < 0) {
    return Number.isInteger(y) ? (y % 2 === 0 ? 1 : -1) * exp(y * log(-x)) : NaN;
  }
  return exp(y * log(x));
}

function hypot(...values: number[]) {
  let largest = 0;
  for (const value of values) {
    const size = Math.abs(value);
    if (size === Infinity) {
      return Infinity;
    }
    largest = Number.isNaN(size) || Number.isNaN(largest) ? NaN : Math.max(largest, size);
  }
  if (largest === 0 || Number.isNaN(largest)) {
    return largest;
  }
  let sum = 0;
  for (const value of values) {
    const scaled = value / largest;
    sum += scaled * scaled;
  }
  return largest * Math.sqrt(sum);
}

export const portableMath = { sin, cos, tan, atan, atan2, asin, acos, log, log2, log10, exp, pow, hypot };

/** The remaining functions that call the system library. Nothing in the OBJ build uses them. */
const unported = ['sinh', 'cosh', 'tanh', 'asinh', 'acosh', 'atanh', 'expm1', 'log1p', 'cbrt'] as const;

/**
 * Replace the platform functions for the rest of this process.
 * An unported function throws, so a new dependency that needs one fails the build instead of changing file names by platform.
 */
export function installPortableMath() {
  Object.assign(Math, portableMath);
  for (const name of unported) {
    Object.defineProperty(Math, name, {
      configurable: true,
      writable: true,
      value: () => {
        throw new Error(`Math.${name} depends on the platform. Port it to scripts/tts/portableMath.ts first.`);
      },
    });
  }
}
