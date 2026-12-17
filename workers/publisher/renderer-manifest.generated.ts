// Generated after assembling the complete publisher Static Assets release.
// Run `bun run publisher:assets` after changing Renderer assets or the PDF contract.
// Generated images are identified by ingredients (media/ + rules + generator +
// sharp version), so this file is reproducible on any machine (wayfinder #269).
export const rendererManifest = {
  schemaVersion: 2,
  rendererIdentity: 'faction-sheet/sha256:928cebb18dcab2cac47237e1c133c1ff3ba4764c13140ab4b95dab1df67bd1db',
  digest: '928cebb18dcab2cac47237e1c133c1ff3ba4764c13140ab4b95dab1df67bd1db',
  components: {
    sources: '6b541a92ccd3f8b5fbdef1c601772ca846d0f6337c8b26396b5aaaa5892edfa4',
    toolchain: '67ad00c8c99d48a0882a69ae162434248e4cdf0959217b3844c4c55287e95a88',
    code: '99d127b5970eeefaea299bbffd2f0eb862fb32b62c05a459fa8b7e09cce070de',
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
