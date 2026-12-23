import { useState } from 'react';
import { ChevronDown, RefreshCw } from 'lucide-react';
import { tr } from './i18n';
import { FilterMultiSelect, type FilterOption } from './IssueFilterControls';
import { emptyDevTeamFilter, type DevTeamFilter } from './jqlBuilder';
import { assigneeMe, assigneeNone, buildScopeJql, chooseStatuses, defaultJql, readScopeJql, statusDone, statusOpen, teamKey, type ScopeFields } from './capacityScope';

const c = (key: string) => tr('capacity:' + key);

export type ScopeChoices = {
  projects: FilterOption[];
  statuses: FilterOption[];
  people: FilterOption[];
  teams: (FilterOption & { team: DevTeamFilter })[];
  loading: boolean;
  loadingTeams: boolean;
  error: string;
  unavailable: string[];
  findPeople: (text: string) => Promise<FilterOption[]>;
  refresh: () => void;
};

// What to load from Jira. Editing here changes nothing on screen until the scope is loaded.
export function CapacitySourcePanel({ id, jql, changeJql, devTeam, changeDevTeam, choices, teamStatus, query, loadedQuery, problem, canLoad, load, reset }: {
  id: string;
  jql: string;
  changeJql: (jql: string) => void;
  devTeam: DevTeamFilter;
  changeDevTeam: (value: DevTeamFilter) => void;
  choices: ScopeChoices;
  teamStatus: string;
  query: string;
  loadedQuery: string;
  problem: string;
  canLoad: boolean;
  load: () => void;
  reset: () => void;
}) {
  const fields = readScopeJql(jql);
  const [advanced, setAdvanced] = useState(!fields);
  const shown: ScopeFields = fields ?? { projects: [], statuses: [], assignees: [] };
  const change = (patch: Partial<ScopeFields>) => changeJql(buildScopeJql({ ...shown, ...patch }));
  const byJql = fields ? undefined : c('scopeByJql');
  return (
    <form className="cp-panel cp-source-form" id={id} aria-label={c('jiraSourceFilters')} onSubmit={(event) => { event.preventDefault(); if (canLoad) load(); }}>
      <div className="cp-fields">
        <FilterMultiSelect label={c('project')} options={choices.projects} selected={shown.projects} disabled={byJql}
          loading={choices.loading} unavailable={choices.unavailable.includes('projects')} onChange={(projects) => change({ projects })} />
        <FilterMultiSelect single fixed label={c('jiraTeam')} hint={c('jiraTeamHint')} options={choices.teams} loading={choices.loadingTeams}
          selected={devTeam.value.trim() ? [teamKey(devTeam)] : []}
          onChange={([key]) => changeDevTeam(choices.teams.find((item) => item.value === key)?.team ?? { ...emptyDevTeamFilter, fieldId: devTeam.fieldId })} />
        <FilterMultiSelect label={c('status')} selected={shown.statuses} disabled={byJql}
          options={[{ value: statusOpen, label: c('statusOpen') }, { value: statusDone, label: c('statusDone') }, ...choices.statuses]}
          loading={choices.loading} unavailable={choices.unavailable.includes('statuses')}
          onChange={(statuses) => change({ statuses: chooseStatuses(shown.statuses, statuses) })} />
        <FilterMultiSelect fixed label={tr('ticket:assignee')} hint={c('assigneeHint')} selected={shown.assignees} disabled={byJql}
          options={[{ value: assigneeMe, label: tr('ticket:assigneeMe') }, { value: assigneeNone, label: tr('ticket:unassigned') }, ...choices.people]}
          search={choices.findPeople} onChange={(assignees) => change({ assignees })} />
      </div>
      {choices.error && <p className="warn" role="alert">{tr('ticket:filterOptionsError')} {choices.error}</p>}
      {teamStatus && <small role="status">{c(teamStatus)}</small>}
      {problem && <small role="status">{c(problem)}</small>}
      <details className="cp-advanced" open={advanced || !fields} onToggle={(event) => setAdvanced(event.currentTarget.open)}>
        <summary>{c('advancedJql')}<ChevronDown className="dropdown-chevron" aria-hidden="true" /></summary>
        <label>
          {c('jql')}
          <input value={jql} maxLength={4000} spellCheck={false} onChange={(event) => changeJql(event.target.value)} />
        </label>
        {!fields && (
          <p>
            {c('scopeCustomJql')}{' '}
            <button type="button" onClick={() => changeJql(defaultJql)}>{c('usePickers')}</button>
          </p>
        )}
        {(query !== jql || (!!loadedQuery && loadedQuery !== query)) && (
          <dl className="cp-queries">
            <div><dt>{c('queryToLoad')}</dt><dd>{query}</dd></div>
            {!!loadedQuery && loadedQuery !== query && <div><dt>{c('queryLoaded')}</dt><dd>{loadedQuery}</dd></div>}
          </dl>
        )}
      </details>
      <div className="cp-row">
        <button type="button" onClick={reset}>{c('resetSource')}</button>
        <button type="button" onClick={choices.refresh} disabled={choices.loading || choices.loadingTeams}>
          <RefreshCw className={choices.loading || choices.loadingTeams ? 'spin' : ''} />{c('refreshChoices')}
        </button>
        <button className="button-primary" disabled={!canLoad}><RefreshCw />{c('loadSource')}</button>
      </div>
    </form>
  );
}
