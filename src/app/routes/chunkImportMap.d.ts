declare module 'virtual:chunk-import-map' {
  /** The client build's import map as JSON, in the server build only; `null` in the browser bundle and in dev. */
  const importMap: string | null;
  export default importMap;
}
