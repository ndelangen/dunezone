// Generated after assembling the complete publisher Static Assets release.
// Run `bun run publisher:assets` after changing Renderer assets or the PDF contract.
// Generated images are identified by ingredients (media/ + rules + generator +
// sharp version), so this file is reproducible on any machine (wayfinder #269).
export const rendererManifest = {
  schemaVersion: 2,
  rendererIdentity: 'faction-sheet/sha256:a702bd26c8af7ca21683c6194666581e085f64a3291e45b9bd3a30476b6238b6',
  digest: 'a702bd26c8af7ca21683c6194666581e085f64a3291e45b9bd3a30476b6238b6',
  components: {
    sources: 'fccb6353a0abe3ad04502607cc833d51d6f1c99b37c2b7781faa3ab0651b44e5',
    toolchain: '67ad00c8c99d48a0882a69ae162434248e4cdf0959217b3844c4c55287e95a88',
    code: '1d964ac02c9ebb1b8a4f2160b3bc41e231b0b4f4fa4f8e16df7dbf863b31c818',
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
