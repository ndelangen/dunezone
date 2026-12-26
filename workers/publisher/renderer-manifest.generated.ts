// Generated after assembling the complete publisher Static Assets release.
// Run `bun run publisher:assets` after changing Renderer assets or the PDF contract.
// Generated images are identified by ingredients (media/ + rules + generator +
// sharp version), so this file is reproducible on any machine (wayfinder #269).
export const rendererManifest = {
  schemaVersion: 2,
  rendererIdentity: 'faction-sheet/sha256:53af4039fe631e166dc39dea003110c0a58521ca0e14cf18f089112b874a6cab',
  digest: '53af4039fe631e166dc39dea003110c0a58521ca0e14cf18f089112b874a6cab',
  components: {
    sources: '164864f9d6eb18e613f138621319f5b98805043540f89cbafbc27f0dedabf26d',
    toolchain: '869be94f1da3416195fb20c70856a6802d115a54c8918df41a6d72318ea7f250',
    code: 'f3721d4d483dc39c595d236d8b751ab2ebd418c6838e9f01d50bade9483ae641',
    contract: '2920714c87493d104342355dda2b956202259513c78ce6195670034f31a656a6',
  },
  contract: {
    viewport: {
      width: 2100,
      height: 2970,
      deviceScaleFactor: 1,
    },
    pdf: {
      pageCount: 2,
      pageWidthMm: 210,
      pageHeightMm: 297,
      pageSizeToleranceMm: 0.5,
      displayHeaderFooter: false,
      marginMm: {
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
      },
      preferCssPageSize: true,
      printBackground: true,
    },
  },
} as const;
