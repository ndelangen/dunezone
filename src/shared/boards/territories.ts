import { contains, derivedBoard } from './geometry';
import type { Board, Point } from './schema';

export function boardTerritories(board: Board) {
  const result = derivedBoard(board);
  if (!result.faces.length) {
    throw new Error('The saved board has no territories');
  }
  if (result.unrecoveredSegments) {
    throw new Error('The saved board has incomplete territory boundaries');
  }
  if (result.faces.some((face) => !board.properties[face.key])) {
    throw new Error('The saved board has territories without properties');
  }
  return result.faces;
}

export function boardTerritoryAt(board: Board, point: Point) {
  const face = boardTerritories(board).find((face) => contains(face.rings, point));
  return face ? board.properties[face.key] : undefined;
}
