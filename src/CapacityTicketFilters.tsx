import { tr } from './i18n';
import { FilterMultiSelect } from './IssueFilterControls';
import { CatalogTicketInput } from './IssuePicker';
import type { CapacityIssue } from '../shared/capacity';
import type { SavedFilter } from './capacityPersistence';

const c = (key: string) => tr('capacity:' + key);

export type TicketFilter = {
  project: string;
  version: string;
  parent: string;
  query: string;
  statusMode: 'all' | 'open' | 'done';
  deliveredOnly: boolean;
};
export const noTicketFilter: TicketFilter = { project: '', version: '', parent: '', query: '', statusMode: 'all', deliveredOnly: false };
export const activeTicketFilters = (filter: TicketFilter) =>
  (Object.keys(noTicketFilter) as (keyof TicketFilter)[]).filter((key) => filter[key] !== noTicketFilter[key]).length;

export function FilterOptions({ items, current }: { items: string[]; current: string }) {
  return (
    <>
      <option value="">{c('all')}</option>
      {[...new Set([...items, current].filter(Boolean))].sort().map((v) => <option key={v}>{v}</option>)}
    </>
  );
}

export function CapacityTicketFilters({ id, issues, filter, change, deliveredStatuses, saved }: {
  id: string;
  issues: CapacityIssue[];
  filter: TicketFilter;
  change: (patch: Partial<TicketFilter>) => void;
  deliveredStatuses: string[];
  saved: {
    items: SavedFilter[];
    selected: string;
    name: string;
    canSave: boolean;
    apply: (id: string) => void;
    rename: (name: string) => void;
    save: () => void;
    remove: () => void;
  };
}) {
  // A picker that has nothing to narrow is left out, unless a saved filter has set it.
  const unique = (values: string[]) => [...new Set(values.filter(Boolean))].sort();
  const projects = unique(issues.map((issue) => issue.project));
  const versions = unique(issues.flatMap((issue) => issue.versions));
  const parentTitles = new Map([
    ...issues.map((issue) => [issue.parent, issue.parentTitle ?? ''] as const).filter(([, title]) => title),
    ...issues.map((issue) => [issue.key, issue.title] as const),
  ]);
  const parents = unique(issues.map((issue) => issue.parent));
  const named = (key: string) => ({ value: key, label: parentTitles.get(key) ? `${key} · ${parentTitles.get(key)}` : key });
  const done = issues.some((issue) => issue.category === 'done');
  const one = (value: string) => (value ? [value] : []);
  return (
    <section className="cp-panel" id={id} aria-label={c('ticketFilters')}>
      <div className="cp-fields">
        <CatalogTicketInput issues={issues} type="search" labelText={c('query')} value={filter.query} onChange={(query) => change({ query })} />
        {(projects.length > 1 || filter.project) && (
          <FilterMultiSelect single fixed label={c('project')} options={projects.map((value) => ({ value, label: value }))}
            selected={one(filter.project)} onChange={([project = '']) => change({ project })} />
        )}
        {((done && issues.some((issue) => issue.category !== 'done')) || filter.statusMode !== 'all') && (
          <FilterMultiSelect single fixed label={c('statusMode')} options={[{ value: 'open', label: c('statusOpen') }, { value: 'done', label: c('statusDone') }]}
            selected={filter.statusMode === 'all' ? [] : [filter.statusMode]} onChange={([mode = 'all']) => change({ statusMode: mode as TicketFilter['statusMode'] })} />
        )}
        {(versions.length > 0 || filter.version) && (
          <FilterMultiSelect single fixed label={c('version')} options={versions.map((value) => ({ value, label: value }))}
            selected={one(filter.version)} onChange={([version = '']) => change({ version })} />
        )}
        {(parents.length > 0 || filter.parent) && (
          <FilterMultiSelect single fixed label={c('parent')} options={parents.map(named)}
            selected={one(filter.parent)} onChange={([parent = '']) => change({ parent })} />
        )}
        {(deliveredStatuses.length > 0 || filter.deliveredOnly) && (
          <label className="cp-checkbox" title={deliveredStatuses.join(', ')}>
            <input type="checkbox" checked={filter.deliveredOnly} onChange={(e) => change({ deliveredOnly: e.target.checked })} />
            {c('deliveredOnly')}
          </label>
        )}
      </div>
      {filter.statusMode === 'done' && !done && <p className="warn">{c('doneNeedsSource')}</p>}
      <div className="cp-fields cp-saved">
        {saved.items.length > 0 && (
          <label>
            {c('savedFilters')}
            <select value={saved.selected} onChange={(e) => saved.apply(e.target.value)}>
              <option value="">{c('chooseFilter')}</option>
              {saved.items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
        )}
        <label>
          {c('filterName')}
          <input maxLength={80} value={saved.name} onChange={(e) => saved.rename(e.target.value)} />
        </label>
        <div className="cp-row">
          <button type="button" disabled={!saved.name.trim() || !saved.canSave} onClick={saved.save}>{c('saveFilter')}</button>
          {saved.selected && <button type="button" onClick={saved.remove}>{c('deleteFilter')}</button>}
        </div>
      </div>
      <small>{c('filtered')}</small>
    </section>
  );
}
