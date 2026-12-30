// Generated after assembling the complete publisher Static Assets release.
// Run `bun run publisher:assets` after changing Renderer assets or the PDF contract.
// Generated images are identified by ingredients (media/ + rules + generator +
// sharp version), so this file is reproducible on any machine (wayfinder #269).
export const rendererManifest = {
  schemaVersion: 2,
  rendererIdentity: 'faction-sheet/sha256:790e6cd3d07e7df557e240be675264d610a393012a1566ec4ea2dd468121e852',
  digest: '790e6cd3d07e7df557e240be675264d610a393012a1566ec4ea2dd468121e852',
  components: {
    sources: '8ee74980a8e7211da4f6de391ffc430cde779ae540843e5df917f9503aa6cf44',
    toolchain: '564d7b189dfa334cec87e8f88411aa5c7b5d50890ad4b5c9f31054f352bdf781',
    code: 'f7d98f0a823ad1d686eb679eeafad422ee3c59c90cf5aead4f71c07f384cf459',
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
