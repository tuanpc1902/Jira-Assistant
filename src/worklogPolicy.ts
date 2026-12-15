import { tr } from './i18n';
import type { Log } from './model';

export type WorklogPolicy = { requireNote: boolean; maxMinutes: number };
const storageKey = 'ja-worklog-policy-v1';
const defaultPolicy: WorklogPolicy = { requireNote: false, maxMinutes: 480 };

export function loadWorklogPolicy(): WorklogPolicy {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    return {
      requireNote: saved?.requireNote === true,
      maxMinutes: Number.isFinite(saved?.maxMinutes) ? Math.max(1, Math.min(1440, saved.maxMinutes)) : defaultPolicy.maxMinutes,
    };
  } catch {
    return defaultPolicy;
  }
}

export function saveWorklogPolicy(policy: WorklogPolicy) {
  localStorage.setItem(storageKey, JSON.stringify(policy));
}

export function validateWorklogPolicy(log: Log) {
  const policy = loadWorklogPolicy();
  if (policy.requireNote && !log.note.trim()) return tr('worklogPolicy:noteRequired');
  if (log.seconds > policy.maxMinutes * 60) return tr('worklogPolicy:durationExceeded').replace('{minutes}', String(policy.maxMinutes));
  return '';
}
