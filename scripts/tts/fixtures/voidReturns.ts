/* A void function with an early exit, whose result a caller still stores. */
declare function log(this: void, text: string): void;
export function reveal(label: string | undefined): void {
  if (!label) {
    return;
  }
  log(label);
}

export const revealed = reveal(undefined);
