// Generated after assembling the complete publisher Static Assets release.
// Run `bun run publisher:assets` after changing Renderer assets or the PDF contract.
// Generated images are identified by ingredients (media/ + rules + generator +
// sharp version), so this file is reproducible on any machine (wayfinder #269).
export const rendererManifest = {
  schemaVersion: 2,
  rendererIdentity: 'faction-sheet/sha256:b19ffe706e9ffaababe9a1e2e596346f92acc75c320ec6e253a2ad8d793b9eae',
  digest: 'b19ffe706e9ffaababe9a1e2e596346f92acc75c320ec6e253a2ad8d793b9eae',
  components: {
    sources: '1f268ddf3538f8e97f18f4d7399584ddadf656a889e6295233dfbad74adaac50',
    toolchain: '49b42706755aeb741ab0f38fdd59b643f2fc04e4528556b80a219d74174ae8dc',
    code: 'b2e7796392f92356a5f1e6238f37a7a351d0d99a65d2455ab5bed720ba92d730',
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
