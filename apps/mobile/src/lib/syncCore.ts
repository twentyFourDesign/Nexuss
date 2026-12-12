// Pure sync rules, kept free of React Native imports so they can be unit tested.
import type { Change, TableName } from './types';

type AnyRow = Change['row'];

/** Adds a change to the outbox. A newer change to the same row replaces the older one, so only the latest state is sent. */
export function enqueue(outbox: Change[], table: TableName, row: AnyRow, id: string, at: string): Change[] {
  const rest = outbox.filter((c) => !(c.table === table && c.row.id === row.id));
  return [...rest, { id, table, row, at, attempts: 0 }];
}

/** Ids of rows that still have unsent local changes; the server must not overwrite them on pull. */
export function pendingIds(outbox: Change[], table: TableName): Set<string> {
  return new Set(outbox.filter((c) => c.table === table).map((c) => c.row.id));
}

/**
 * Merges rows pulled from the server into the local table.
 * A row with an unsent local change keeps the local version; otherwise the server copy wins
 * when it is at least as new.
 */
export function mergeRows<T extends { id: string; updated_at: string }>(
  local: Record<string, T>,
  remote: T[],
  pending: Set<string>,
): Record<string, T> {
  const out = { ...local };
  for (const r of remote) {
    if (pending.has(r.id)) continue;
    const mine = out[r.id];
    if (!mine || r.updated_at >= mine.updated_at) out[r.id] = r;
  }
  return out;
}

/** The newest server timestamp seen, used as the starting point of the next pull. */
export function newestStamp(current: string | null, rows: { updated_at: string }[]): string | null {
  let best = current;
  for (const r of rows) if (!best || r.updated_at > best) best = r.updated_at;
  return best;
}

/** True for errors that mean "no connection", as opposed to the server refusing the change. */
export function isNetworkError(e: unknown): boolean {
  const msg = String((e as { message?: string })?.message ?? e ?? '').toLowerCase();
  return msg.includes('network request failed') || msg.includes('failed to fetch') || msg.includes('networkerror') || msg.includes('load failed');
}

export const MAX_ATTEMPTS = 5;
