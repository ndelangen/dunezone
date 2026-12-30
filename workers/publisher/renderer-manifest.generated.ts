// Generated after assembling the complete publisher Static Assets release.
// Run `bun run publisher:assets` after changing Renderer assets or the PDF contract.
// Generated images are identified by ingredients (media/ + rules + generator +
// sharp version), so this file is reproducible on any machine (wayfinder #269).
export const rendererManifest = {
  schemaVersion: 2,
  rendererIdentity: 'faction-sheet/sha256:c43cf95d7364cd333780c5a39597e5a4ffea1ade2f0e6f839d6fcf9442966842',
  digest: 'c43cf95d7364cd333780c5a39597e5a4ffea1ade2f0e6f839d6fcf9442966842',
  components: {
    sources: '8ee74980a8e7211da4f6de391ffc430cde779ae540843e5df917f9503aa6cf44',
    toolchain: 'bdbd4164944e63d1a3d5161df696d36d11797d6ff941b3ed9f45da248485bd59',
    code: 'd6f13193b3eb6c0b229637461bee8ea2a6e1302a8d73f8883ec7c34c051451c6',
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
