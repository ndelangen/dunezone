/** The words a custom card draws, in paint order. Hidden layers never enter a comparison. */
export function cardLayerTexts(layers: unknown): string[] {
  if (!Array.isArray(layers)) {
    return [];
  }
  const lines: string[] = [];
  for (const layer of layers) {
    if (layer?.kind !== 'text' || layer.opacity === 0 || typeof layer.content !== 'string') {
      continue;
    }
    const text = layer.content.trim();
    if (text) {
      lines.push(text);
    }
  }
  return lines;
}
