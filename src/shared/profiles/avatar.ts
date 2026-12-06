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
export function profileAvatarUrl(profile: {
  avatar?: ProfileAvatarLike | null;
  avatar_url?: string | null;
}): string | null {
  const { avatar } = profile;
  if (avatar == null) {
    /*
     * Until `profile_avatar_source_v1` has run, a legacy row keeps its pending external URL in `avatar_url` beside `avatar: null` (or no `avatar` at all), and an empty string there meant no avatar.
     * A migrated or newly cleared row has no `avatar_url`, so this falls through to null. The narrow release removes this fallback.
     */
    return profile.avatar_url || null;
  }
  return avatar.url ?? avatar.source_url;
}
