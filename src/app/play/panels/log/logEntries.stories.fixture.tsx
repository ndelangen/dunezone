import type { LogEntry } from '@shared/play/log';

/* The log a game at its prediction step has written, newest first, as the table answers a page read: Bene Gesserit holds seat 6 and predicts, Central holds House Atreides in seat 1 and Ridwan holds Fremen in seat 5. */
export const GAME_LOG: LogEntry[] = [
  {
    sequence: 5,
    class: 'spice',
    text: 'Ridwan collected 3 spice from the table into the Fremen spice reserve.',
    context: 'Setup, Prediction',
    at: 5,
  },
  {
    sequence: 4,
    class: 'spice',
    text: 'Central withdrew 4 spice from the House Atreides spice reserve to the table.',
    context: 'Setup, Prediction',
    at: 4,
  },
  {
    sequence: 3,
    class: 'prediction',
    text: 'Bene Gesserit revealed its prediction: House Atreides, turn 6.',
    context: 'Setup, Prediction',
    at: 3,
  },
  {
    sequence: 2,
    class: 'prediction',
    text: 'Bene Gesserit locked its prediction.',
    context: 'Setup, Prediction',
    at: 2,
  },
];
/* Seat 6 changed hands during swapping: its first occupant's account was deleted, then Tautrimas took the vacancy. */
export const AUDIT_LOG: LogEntry[] = [
  {
    sequence: 8,
    class: 'vote',
    text: 'Central keeps seat 1: Krell voted remove; Jaded AF and Eichmal voted keep; Ridwan and Tautrimas did not vote.',
    context: 'Setup, Traitor selection',
    at: 8,
  },
  { sequence: 7, class: 'seat', text: 'Tautrimas took seat 6, approved by Central.', context: 'Swapping', at: 7 },
  {
    sequence: 6,
    class: 'seat',
    text: '[deleted user] left seat 6 when the account was deleted.',
    context: 'Swapping',
    at: 6,
  },
  { sequence: 1, class: 'seat', text: 'Central created the game and took seat 1.', context: 'Drafting', at: 1 },
];
