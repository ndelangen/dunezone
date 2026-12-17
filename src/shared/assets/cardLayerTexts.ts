/** The words a custom card draws, in paint order. Hidden layers never enter a comparison. */
export function cardLayerTexts(layers: unknown): string[] {
  if (!Array.isArray(layers)) {
    return [];
  }
  const lines: string[] = [];
  for (const layer of layers) {
    if (layer?.kind === 'text' && layer.opacity !== 0 && typeof layer.content === 'string' && layer.content.trim()) {
      lines.push(layer.content.trim());
    }
  }
  return lines;
}
