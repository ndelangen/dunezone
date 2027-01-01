/* A void function with an early exit and a last statement that returns nothing. */
declare function log(this: void, text: string): void;
export function reveal(label: string | undefined): void {
  if (!label) {
    return;
  }
  log(label);
}

