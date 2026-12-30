// Generated after assembling the complete publisher Static Assets release.
// Run `bun run publisher:assets` after changing Renderer assets or the PDF contract.
// Generated images are identified by ingredients (media/ + rules + generator +
// sharp version), so this file is reproducible on any machine (wayfinder #269).
export const rendererManifest = {
  schemaVersion: 2,
  rendererIdentity: 'faction-sheet/sha256:68f9798c4717926dc3cb1b6ce13754dc3a5c038120734d12a5ec712472f3df18',
  digest: '68f9798c4717926dc3cb1b6ce13754dc3a5c038120734d12a5ec712472f3df18',
  components: {
    sources: '8ee74980a8e7211da4f6de391ffc430cde779ae540843e5df917f9503aa6cf44',
    toolchain: 'bdbd4164944e63d1a3d5161df696d36d11797d6ff941b3ed9f45da248485bd59',
    code: '642f9ee7346f8cbf4e24ec8606b9edbcdc8af39e1230aa0b399737d7af7c7929',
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
