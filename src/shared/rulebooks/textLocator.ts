/** The longest selected-text locator a Rulebook link may carry, in base64url characters. */
export const MAX_ENCODED_LOCATOR_LENGTH = 4096;

/** Whether a `loc` value is spelled as the reader writes one: base64url, within the length limit. */
export function isEncodedTextLocator(value: string): boolean {
  return value.length > 0 && value.length <= MAX_ENCODED_LOCATOR_LENGTH && /^[A-Za-z0-9_-]+$/.test(value);
}
