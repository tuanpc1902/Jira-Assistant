import { validDate, validPlan, type CapacityIssue, type Plan } from '../shared/capacity.ts';
import { validDevTeamFilter, type DevTeamFilter } from './jqlBuilder.ts';

export const issueKey = /^[A-Z][A-Z0-9_]*-\d+$/;
export type Backup = { version: 1; site: string; plan: Plan; issues: CapacityIssue[] };
export type SavedFilter = {
  id: string; name: string; group: string; search: string; project: string;
  version: string; parent: string; query: string; overOnly: boolean;
  doneOnly: boolean; statusMode?: 'all' | 'open' | 'done'; includeUnassigned?: boolean;
  deliveredOnly?: boolean; jql: string; devTeam?: DevTeamFilter; week?: string;
};
export function validSavedFilters(value: unknown): value is SavedFilter[] {
  return Array.isArray(value) && value.length <= 50 && value.every((item: any) =>
    item && typeof item.id === 'string' && item.id.length <= 100 &&
    typeof item.name === 'string' && item.name.trim().length > 0 && item.name.length <= 80 &&
    ['group', 'search', 'project', 'version', 'parent', 'query', 'jql'].every((key) => typeof item[key] === 'string' && item[key].length <= (key === 'jql' ? 4000 : 500)) &&
    typeof item.overOnly === 'boolean' && typeof item.doneOnly === 'boolean' &&
    (item.devTeam === undefined || validDevTeamFilter(item.devTeam)) &&
    (item.deliveredOnly === undefined || typeof item.deliveredOnly === 'boolean') &&
    (item.includeUnassigned === undefined || typeof item.includeUnassigned === 'boolean') &&
    (item.week === undefined || validDate(item.week)) &&
    (item.statusMode === undefined || ['all', 'open', 'done'].includes(item.statusMode)));
}
export type CatalogMeta = { source: 'local' | 'jira-metadata' | 'jira-full' | 'backup'; query: string; at: string; more: boolean };
const localCatalog: CatalogMeta = { source: 'local', query: '', at: '', more: false };
export function readCatalogMeta(raw: string | null): CatalogMeta {
  try {
    const value = JSON.parse(raw || 'null');
    if (value && ['local', 'jira-metadata', 'jira-full', 'backup'].includes(value.source) &&
      typeof value.query === 'string' && value.query.length <= 4000 &&
      typeof value.at === 'string' && value.at.length <= 100 && typeof value.more === 'boolean') return value;
  } catch { /* Use local fallback. */ }
  return localCatalog;
}
// The query and time describe one particular catalog, so both are stored or neither is. When the
// large catalog does not fit, the previous pair stays; when only the description fails, it is dropped.
export function saveCatalog(storage: Pick<Storage, 'setItem' | 'removeItem'>, planKey: string, issues: CapacityIssue[], meta: CatalogMeta) {
  storage.setItem(planKey + ':catalog', JSON.stringify(issues));
  try {
    storage.setItem(planKey + ':catalog-meta', JSON.stringify(meta));
  } catch (error) {
    storage.removeItem(planKey + ':catalog-meta');
    throw error;
  }
}
export function readBackup(value: any, site: string): value is Backup {
  return (
    value?.version === 1 &&
    value.site === site &&
    validPlan(value.plan) &&
    Array.isArray(value.issues) &&
    value.issues.length <= 10000 &&
    value.issues.every(
      (i: any) =>
        i &&
        typeof i.key === 'string' &&
        issueKey.test(i.key) &&
        typeof i.title === 'string' &&
        typeof i.project === 'string' &&
        typeof i.parent === 'string' &&
        (i.parentTitle === undefined || typeof i.parentTitle === 'string') &&
        Array.isArray(i.versions) &&
        i.versions.every((v: any) => typeof v === 'string') &&
        typeof i.category === 'string' &&
        typeof i.status === 'string' &&
        typeof i.due === 'string' &&
        typeof i.start === 'string' &&
        Number.isFinite(i.estimate) &&
        (i.remaining === null || Number.isFinite(i.remaining)) &&
        (i.manDays === undefined || (Number.isFinite(i.manDays) && i.manDays >= 0)) &&
        (i.devDue === undefined || validDate(i.devDue)) &&
        (!i.assignee ||
          (typeof i.assignee.id === 'string' &&
            typeof i.assignee.name === 'string' &&
            (i.assignee.avatarUrl === undefined ||
              (typeof i.assignee.avatarUrl === 'string' &&
                i.assignee.avatarUrl.length <= 2048 &&
                /^https:\/\//i.test(i.assignee.avatarUrl))))),
    )
  );
}

