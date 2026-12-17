/*
 * The hosted table's bundle and its own lazy parts, fetched together so the parts do not wait for the table to render.
 * Their list is fetched too, rather than imported, so the game route's loader chunk stays this small and starts at once.
 * The create page loads it while idle, so the bundle's evaluation (three.js among it) does not stall the planet rising on Create.
 */
export const loadHostedTable = () => {
  import('@app/widgets/tabletop/tableChunks').then(
    ({ preloadTableChunks }) => preloadTableChunks(),
    () => {}
  );
  return import('../../../play/table/HostedTable');
};
