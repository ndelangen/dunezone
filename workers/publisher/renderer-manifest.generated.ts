// Generated after assembling the complete publisher Static Assets release.
// Run `bun run publisher:assets` after changing Renderer assets or the PDF contract.
// Generated images are identified by ingredients (media/ + rules + generator +
// sharp version), so this file is reproducible on any machine (wayfinder #269).
export const rendererManifest = {
  schemaVersion: 2,
  rendererIdentity: 'faction-sheet/sha256:32f9b168e072e3a8905a329bb8299fc76d056ed4bdaeabaee291cb93dca5b193',
  digest: '32f9b168e072e3a8905a329bb8299fc76d056ed4bdaeabaee291cb93dca5b193',
  components: {
    sources: '8ee74980a8e7211da4f6de391ffc430cde779ae540843e5df917f9503aa6cf44',
    toolchain: '564d7b189dfa334cec87e8f88411aa5c7b5d50890ad4b5c9f31054f352bdf781',
    code: '045f5f0b001b7d194c2e53073a46c6667017580651842058a0c880b2f09ffdbb',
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
