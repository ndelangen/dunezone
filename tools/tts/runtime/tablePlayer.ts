// Player.Grey throws. A colour-only callback identifies a spectator only when there is one.
export function tablePlayer(color?: PlayerColor) {
  if (color === 'Grey') {
    const spectators = Player.getSpectators?.();
    return spectators?.length === 1 ? spectators[0] : undefined;
  }
  return color ? Player[color] : undefined;
}

/* Public controls identify the faction by its piece, even in hotseat. */
export function participating(color?: PlayerColor) {
  const player = tablePlayer(color);
  return !!(player?.seated || player?.host);
}
