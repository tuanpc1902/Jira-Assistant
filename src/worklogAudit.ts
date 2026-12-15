export type WorklogAuditEntry = {
  id: string;
  issue: string;
  action: 'create' | 'edit' | 'delete';
  occurredAt: number;
  duration?: number;
};

const eventName = 'ja-worklog-audit-updated';
const keyFor = (userId: string) => `ja-worklog-audit-${userId}`;

export function recordWorklogAction(userId: string, entry: WorklogAuditEntry) {
  try {
    const entries = JSON.parse(localStorage.getItem(keyFor(userId)) || '[]') as WorklogAuditEntry[];
    localStorage.setItem(keyFor(userId), JSON.stringify([entry, ...entries].slice(0, 500)));
    window.dispatchEvent(new Event(eventName));
  } catch {
    return;
  }
}

export function readWorklogAudit(userId: string) {
  try {
    const entries = JSON.parse(localStorage.getItem(keyFor(userId)) || '[]');
    return Array.isArray(entries) ? entries as WorklogAuditEntry[] : [];
  } catch {
    return [];
  }
}

export function subscribeWorklogAudit(listener: () => void) {
  window.addEventListener(eventName, listener);
  return () => window.removeEventListener(eventName, listener);
}
