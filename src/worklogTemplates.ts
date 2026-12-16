import type { User } from './model';

export type WorklogTemplate = {
  id: string;
  name: string;
  project: string;
  note: string;
};

export function worklogTemplateKey(user: User | null) {
  return `ja-worklog-templates-v1:${encodeURIComponent(user?.site || 'offline')}:${encodeURIComponent(user?.id || 'local')}`;
}

export function loadWorklogTemplates(user: User | null): WorklogTemplate[] {
  try {
    const value = JSON.parse(localStorage.getItem(worklogTemplateKey(user)) || '[]');
    if (!Array.isArray(value)) return [];
    return value
      .filter((row): row is WorklogTemplate =>
        !!row && typeof row.id === 'string' && typeof row.name === 'string' &&
        typeof row.project === 'string' && typeof row.note === 'string' &&
        row.name.length <= 100 && row.project.length <= 100 && row.note.length <= 4000)
      .slice(0, 50);
  } catch {
    return [];
  }
}

export function saveWorklogTemplates(user: User | null, templates: WorklogTemplate[]) {
  try {
    localStorage.setItem(worklogTemplateKey(user), JSON.stringify(templates.slice(0, 50)));
    return true;
  } catch {
    return false;
  }
}
