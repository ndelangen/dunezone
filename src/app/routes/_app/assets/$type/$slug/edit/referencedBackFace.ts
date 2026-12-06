import { TokenAsset } from '@shared/assets/schema';

/**
 * The face a referenced token contributes to the picker's proof: its authored BACK, never its front («A referenced back shows the other token's back»).
 * The target's data is another asset's, so it gets the same distrust as our own;
 * null covers a row that no longer parses and a back that stopped being authored alike, and the routes show a note for both rather than a crash.
 */
export function referencedTokenBackFace(data: unknown) {
  const parsed = TokenAsset.safeParse(data);
  return parsed.success && parsed.data.back.mode === 'custom' ? parsed.data.back.face : null;
}
