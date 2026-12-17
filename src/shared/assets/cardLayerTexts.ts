/** The words a custom card draws, in paint order. Hidden layers never enter a comparison. */
export function cardLayerTexts(layers: unknown): string[] {
  if (!Array.isArray(layers)) {
    return [];
  }
  const lines: string[] = [];
  for (const layer of layers) {
    if (layer?.kind !== 'text' || layer.opacity === 0) {
      continue;
    }
    const text = typeof layer.content === 'string' ? layer.content.trim() : '';
    if (text) {
      lines.push(text);
    }
  }
  return lines;
}
