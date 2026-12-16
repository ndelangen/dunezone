import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

/*
 * SHA-256 that answers synchronously, as Convex queries and the browser's engine host need: Web Crypto's digest is
 * async. Text is hashed as UTF-8 and the digest is lowercase hex, the same strings crypto-js gave, so stored hashes keep
 * matching.
 */

/** The SHA-256 of the text's UTF-8 bytes, as lowercase hex. */
export function sha256Hex(text: string): string {
  return bytesToHex(sha256(utf8ToBytes(text)));
}

/** The HMAC-SHA-256 of the message under the key, both as UTF-8, as lowercase hex. */
export function hmacSha256Hex(key: string, message: string): string {
  return bytesToHex(hmac(sha256, utf8ToBytes(key), utf8ToBytes(message)));
}
