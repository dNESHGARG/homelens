/** Storage boundary. A replacement adapter must preserve atomic CAS,
 * inactivity expiry, and snapshot isolation. The default memory adapter writes no source data to disk. */
export interface Revisioned { revision: number }
export interface WorkspaceRepository<T extends Revisioned> {
  create(id: string, value: T): void;
  read(id: string): T | undefined;
  replace(id: string, expectedRevision: number, value: T): void;
}
export function createMemoryWorkspaceRepository<T extends Revisioned>(
  { capacity = 100, ttlMs = 6 * 60 * 60 * 1000, now = () => Date.now() } = {}
): WorkspaceRepository<T> {
  const entries = new Map<string, { value: T; touched: number }>();
  const prune = () => {
    for (const [id, row] of entries) if (now() - row.touched > ttlMs) entries.delete(id);
    while (entries.size > capacity) entries.delete(entries.keys().next().value!);
  };
  const remember = (id: string, value: T) => {
    entries.delete(id);
    entries.set(id, { value: structuredClone(value), touched: now() });
    prune();
  };
  return {
    create(id, value) {
      prune();
      if (entries.has(id) || value.revision !== 1) throw new Error("Invalid workspace creation");
      remember(id, value);
    },
    read(id) {
      prune();
      const row = entries.get(id);
      if (!row) return undefined;
      entries.delete(id);
      entries.set(id, { ...row, touched: now() });
      return structuredClone(row.value);
    },
    replace(id, expectedRevision, value) {
      prune();
      const row = entries.get(id);
      if (!row) throw new Error("WORKSPACE_UNAVAILABLE: no changes saved");
      if (row.value.revision !== expectedRevision || value.revision !== expectedRevision + 1)
        throw new Error("STALE_WORKSPACE_REVISION: reload before applying changes");
      remember(id, value);
    }
  };
}
