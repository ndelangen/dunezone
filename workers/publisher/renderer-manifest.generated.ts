// Generated after assembling the complete publisher Static Assets release.
// Run `bun run publisher:assets` after changing Renderer assets or the PDF contract.
// Generated images are identified by ingredients (media/ + rules + generator +
// sharp version), so this file is reproducible on any machine (wayfinder #269).
export const rendererManifest = {
  schemaVersion: 2,
  rendererIdentity: 'faction-sheet/sha256:8efa4bd4b0384e1580ec21a1cf225cc64d8b06e34fcde1f180a0d4e4f08abd7c',
  digest: '8efa4bd4b0384e1580ec21a1cf225cc64d8b06e34fcde1f180a0d4e4f08abd7c',
  components: {
    sources: '8ee74980a8e7211da4f6de391ffc430cde779ae540843e5df917f9503aa6cf44',
    toolchain: 'bbd6a8a1058682b689d47ab86055db86207fccc0fc54a6c50a1656f3e2ebf761',
    code: 'af612416ed80791d225c1bf8fd481fd4b9af8dd96199e28ba20ba82955c3cf8b',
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
