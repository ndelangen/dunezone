import type { SocialCardInput } from '../../src/shared/socialCard';
import { renderCardPng } from './card-renderer';
import { socialCard } from './social-card';

export async function renderSocialCard(input: SocialCardInput, artwork: ArrayBuffer | null) {
  return renderCardPng(socialCard({ ...input, artwork }));
}
