export const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function usesOnly(value: string, characters: string) {
  for (const char of value) {
    if (!characters.includes(char)) {
      return false;
    }
  }
  return value.length > 0;
}
