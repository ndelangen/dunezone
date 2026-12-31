/** The starter serializes these fields as JSON before the table calls createSession. */
export type StarterSettings = {
  defaultCovers: readonly string[];
  planetArt: Partial<Record<string, { path: string; aspect: number }>>;
  bidPointer: { tip: number; depth: number; start: number; slope: number; timerArcs: readonly number[] };
  rimTints: { body: string; bevel: string; brass: string; seat: string };
  stormArt: { radial: number; tangent: number; tint: string; alpha: number };
  wellTints: { bed: string; ink: string; inlay: string };
  tanksPad: {
    inner: number;
    outer: number;
    halfAngle: number;
    decksAngle: number;
    decksRadius: number;
    revivalAngle: number;
    revivalHeight: number;
    drawRadius: number;
    drawStep: number;
  };
  ringRadius: number;
  ringTop: number;
  bankRadius: number;
  spiceSpawnMax: number;
  setupAxis: number;
  bankX: number;
  bankZ: number;
  boardFrameSize: number;
  crestTurnSeconds: number;
  strongholdFootprints: Partial<Record<string, [number, number][]>>;
  bidLetters: Record<'title' | 'price' | 'action', Record<string, { image: string; ratio: number }>>;
  letters: Record<string, number>;
  guidePages: Record<string, number>;
  setupTargets: readonly string[];
  lastTurn: number;
  battleSeconds: number;
  openingRules: {
    traitorsPerPlayer: number;
    priority: number;
    symbols: { traitors: string; forces: string; storm: string };
  };
};
