import type { Log, Store, Timer } from './model';
import { Problem, worklogCreateRejected } from '../shared/jira.ts';

function isLog(value: unknown): value is Log {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<Log>;
  return typeof row.id === 'string' && typeof row.key === 'string' && typeof row.title === 'string' &&
    typeof row.note === 'string' && typeof row.synced === 'boolean' &&
    Number.isFinite(row.seconds) && Number.isFinite(row.start);
}

function isTimer(value: unknown): value is Timer {
  if (!value || typeof value !== 'object') return false;
  const timer = value as Partial<Timer>;
  return typeof timer.key === 'string' && typeof timer.title === 'string' &&
    Number.isFinite(timer.start) && Number.isFinite(timer.elapsed) && Number.isFinite(timer.running);
}

export function readWorkStore(raw: string | null): { store: Store; damaged: boolean } {
  if (raw === null) return { store: { logs: [] }, damaged: false };
  try {
    const value = JSON.parse(raw) as Partial<Store> | null;
    if (!value || typeof value !== 'object') return { store: { logs: [] }, damaged: true };
    const sourceLogs = Array.isArray(value.logs) ? value.logs : null;
    const logs = sourceLogs?.filter(isLog) ?? [];
    const timer = isTimer(value.timer) ? value.timer : undefined;
    return { store: { logs, timer }, damaged: !sourceLogs || logs.length !== sourceLogs.length || (value.timer !== undefined && !timer) };
  } catch {
    return { store: { logs: [] }, damaged: true };
  }
}

type WorklogAttempt = { key: string; start: number };

function readWorklogAttempt(raw: string): WorklogAttempt {
  try {
    const attempt = JSON.parse(raw) as Partial<WorklogAttempt> | null;
    if (attempt && typeof attempt.key === 'string' && typeof attempt.start === 'number' && Number.isSafeInteger(attempt.start)) {
      return { key: attempt.key, start: attempt.start };
    }
  } catch {
    // A damaged journal still represents a possible Jira write.
  }
  throw new Problem(503, 'errors:worklogUnconfirmed');
}

export async function submitWorklogDraft<T>(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
  journalKey: string,
  draft: WorklogAttempt,
  submit: (attempt: WorklogAttempt & { reconcile: boolean }) => Promise<T>,
) {
  const saved = storage.getItem(journalKey);
  const attempt = saved === null ? draft : readWorklogAttempt(saved);
  if (saved === null) storage.setItem(journalKey, JSON.stringify(attempt));
  try {
    return await submit({ ...attempt, reconcile: saved !== null });
  } catch (error) {
    if (saved === null && worklogCreateRejected(error)) storage.removeItem(journalKey);
    throw error;
  }
}
