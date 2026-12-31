/** Drafts saved before variant IDs treat each row as its own family. */
export function familyOf(row: { id: string; familyId?: string }): string {
  return row.familyId ?? row.id;
}
