// Generated after assembling the complete publisher Static Assets release.
// Run `bun run publisher:assets` after changing Renderer assets or the PDF contract.
// Generated images are identified by ingredients (media/ + rules + generator +
// sharp version), so this file is reproducible on any machine (wayfinder #269).
export const rendererManifest = {
  schemaVersion: 2,
  rendererIdentity: 'faction-sheet/sha256:464f9dc16e0a513aecccd4b718d9da8c52dbeb9aac1e48f0238390bdfd41dbd0',
  digest: '464f9dc16e0a513aecccd4b718d9da8c52dbeb9aac1e48f0238390bdfd41dbd0',
  components: {
    sources: '0922cb3b68145567c9b74c320713afa6bf13e48f93d542401cffd3bd66cb49c0',
    toolchain: '67ad00c8c99d48a0882a69ae162434248e4cdf0959217b3844c4c55287e95a88',
    code: '41dbf10e4a62b53462ccb85ad25c2bcd054bb0bfd00fe8d00f6a065a65714d43',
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
