// Generated after assembling the complete publisher Static Assets release.
// Run `bun run publisher:assets` after changing Renderer assets or the PDF contract.
// Generated images are identified by ingredients (media/ + rules + generator +
// sharp version), so this file is reproducible on any machine (wayfinder #269).
export const rendererManifest = {
  schemaVersion: 2,
  rendererIdentity: 'faction-sheet/sha256:1abf911b1995ccb98d3d1a8dddaccb3c899c0435540b4b92ed7758f5f4dbdcff',
  digest: '1abf911b1995ccb98d3d1a8dddaccb3c899c0435540b4b92ed7758f5f4dbdcff',
  components: {
    sources: '164864f9d6eb18e613f138621319f5b98805043540f89cbafbc27f0dedabf26d',
    toolchain: '869be94f1da3416195fb20c70856a6802d115a54c8918df41a6d72318ea7f250',
    code: '67246ac7c46b8ab2202cd2d08be6ee64b6129e8a1bba2280db1c0d1e58088a68',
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
