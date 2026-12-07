/**
 * The avatar a profile carries, as far as rendering is concerned.
 * A stored avatar has our delivery `url`;
 * a pending one has only the external `source_url` its rehost will fetch.
 * Structural, so the Convex row type and any projection of it both fit.
 */
type ProfileAvatarLike = { url?: string; source_url: string };

/**
 * The one URL a page renders for a profile's avatar: the stored rendition when the rehost has landed, the external source until then, and null for no avatar.
 * Shared by the server read models and the browser, so the two cannot disagree about which URL a pending avatar shows.
 */
export function profileAvatarUrl(profile: { avatar?: ProfileAvatarLike | null }): string | null {
  const { avatar } = profile;
  if (avatar == null) {
    return null;
  }
  return avatar.url ?? avatar.source_url;
}
