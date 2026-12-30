import { PUBLICATION_TARGETS } from '../../src/shared/asset-publishing/publicationTargets';
import type { PublicationAssetType } from '../../src/shared/asset-publishing/publicationTargets';

export type JpegEncoder = (png: Uint8Array, assetType: PublicationAssetType) => Promise<Uint8Array>;
export type PieceShape = 'card' | 'disc';

export function pieceShape(assetType: PublicationAssetType): PieceShape | null {
  switch (PUBLICATION_TARGETS[assetType].file) {
    case 'card.jpg':
    case 'cardback.jpg':
      return 'card';
    case 'leader.jpg':
    case 'token.jpg':
    case 'troop.jpg':
      return 'disc';
    default:
      return null;
  }
}

export function pieceCapture(assetType: PublicationAssetType) {
  const { capture } = PUBLICATION_TARGETS[assetType];
  return capture.output === 'image' && pieceShape(assetType) ? capture : null;
}

export function imagesJpegEncoder(images: ImagesBinding): JpegEncoder {
  return async (png, assetType) => {
    const { capture } = PUBLICATION_TARGETS[assetType];
    if (capture.output !== 'image') {
      throw new Error('Expected an image capture.');
    }
    /* The binding can sample Cb and Cr differently. Use explicit sampling for
     * cards and counters. Keep large board textures out of the Worker heap. */
    if (pieceShape(assetType)) {
      const { encodePieceJpeg } = await import('./piece-jpeg');
      return await encodePieceJpeg(png, capture);
    }
    const input = new Response(png).body;
    if (!input) {
      throw new Error('Captured PNG produced no readable stream');
    }
    const result = await images.input(input).output({ format: 'image/jpeg', quality: capture.jpegQuality });
    return new Uint8Array(await new Response(result.image()).arrayBuffer());
  };
}
