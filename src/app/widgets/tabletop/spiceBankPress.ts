/** A press on the Spice Bank disc, sent to the canvas for whoever carries spice out of the bank. */
export const SPICE_BANK_PRESS = 'dune-spice-bank-press';

export type SpiceBankPress = Readonly<{ pointerId: number; clientX: number; clientY: number }>;
