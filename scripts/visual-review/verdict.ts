/*
 * What a story's retake says about a first capture that differed from main.
 * When the retakes of both sides match, the first difference was noise.
 * When they still differ but either side also differs from its own first capture, part of the story moves or loads late, so it is unstable rather than changed.
 */
export function retakeVerdict(
  retakeDiffers: boolean,
  eitherSideDrifted: boolean
): 'unchanged' | 'changed' | 'unstable' {
  if (!retakeDiffers) {
    return 'unchanged';
  }
  return eitherSideDrifted ? 'unstable' : 'changed';
}
