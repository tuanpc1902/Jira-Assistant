import { useState } from 'react';
import { IssueBoard } from './IssueBoard';
import { recentAssignedIssuesJql } from './issueBoardData';
import { ExternalLink, Play, Plus } from 'lucide-react';
import { tr } from './i18n';
import { fmt, type Issue, type User } from './model';
import { Kind } from './uiPrimitives';
import { TicketSearchInput, ticketSuggestions } from './IssuePicker';
import { DevTeamFields } from './DevTeamFields';
import { FilterMultiSelect, FilterUserPicker } from './IssueFilterControls';
import { SavedFilters } from './SavedFilters';
import { validDevTeamFilter, type IssueJqlFields } from './jqlBuilder';
import type { useIssueSearch } from './useIssueSearch';

export function IssueSearchPage({ user, offline, issues, loading, searchState, openIssue, startTimer, createLog, link }: {
  user: User | null;
  offline: boolean;
  issues: Issue[];
  loading: boolean;
  searchState: ReturnType<typeof useIssueSearch>;
  openIssue: (key: string) => void;
  startTimer: (issue: Issue) => void;
  createLog: (issue: Issue) => void;
  link: (key: string) => string;
}) {
  const { query, type, queryError, hint, results, found, searching, setSearching, searchVersion, jqlBuilderOpen,
    setJqlBuilderOpen, jqlFields, setJqlFields, jqlPresets, jqlPresetName, setJqlPresetName, builtJql, jqlMode, search, runJql, saveJqlPreset,
    order, changeOrder, page, setPage, loadMore, loadingMore, resetJqlFields, options } = searchState;
  const optionsLoading = !!options && !options.data && !options.error;
  const unavailable = (name: string) => !!options?.data?.unavailable.includes(name);
  const [board, setBoard] = useState(false);
  const currentIssues = results ?? issues;
  const showBoard = board && !!user;

  function openRecentBoard() {
    found(null);
    setBoard(true);
    runJql(recentAssignedIssuesJql, '');
  }
  return (

          <section className="workspace-card issues">
            <form
              className="issues-search-form"
              onSubmit={(e) => {
                e.preventDefault();
                void search();
              }}
            >
              <TicketSearchInput
                value={query}
                onChange={type}
                help={tr(user ? 'ticket:searchExampleJql' : 'ticket:searchExample')}
                suggestions={jqlMode
                  ? jqlPresets.filter(({ name, jql }) => `${name} ${jql}`.toLowerCase().includes(query.trimStart().slice(4).trim().toLowerCase()))
                    .slice(0, 5).map(({ id, name, jql }) => ({ key: id, title: `${name} · ${jql}` }))
                    .concat(query.trim() === 'jql:' ? [{ key: 'example', title: 'project = ABC ORDER BY updated DESC' }] : [])
                  : ticketSuggestions(results ? [...results, ...issues] : issues, query).map((issue) => ({ ...issue, prefix: issue.key }))}
                onSelect={(key) => {
                  if (jqlMode) {
                    const jql = key === 'example' ? 'project = ABC ORDER BY updated DESC' : jqlPresets.find((preset) => preset.id === key)?.jql;
                    if (jql) type(`jql: ${jql}`);
                  } else {
                    type(key);
                    void search(key);
                  }
                }}
              />
              <div className="issues-search-actions">
                <button className="button button-primary" disabled={searching}>{tr(searching ? 'ticket:searching' : 'common:search')}</button>
                {(results || query || searching) && (
                  <button
                    type="button"
                    onClick={() => {
                      searchVersion.current++;
                      setSearching(false);
                      found(null);
                      setPage(null);
                      type('');
                      hint('');
                    }}
                  >
                    {tr('common:reset')}
                  </button>
                )}
              </div>
            </form>
            <div className="issue-jql-toolbar">
              <button type="button" aria-expanded={jqlBuilderOpen} onClick={() => setJqlBuilderOpen((open) => !open)} disabled={!user}>
                {tr('ticket:jqlBuilder')}
              </button>
              <SavedFilters searchState={searchState} disabled={!user} />
              <label className="issue-sort">
                {tr('ticket:sortBy')}
                <select value={order} disabled={!user || searching} onChange={(e) => changeOrder(e.target.value)}>
                  <option value="">{tr('ticket:sortKeep')}</option>
                  <option value="updated DESC">{tr('ticket:sortUpdated')}</option>
                  <option value="created DESC">{tr('ticket:sortCreated')}</option>
                  <option value="priority DESC">{tr('ticket:sortPriority')}</option>
                  <option value="duedate ASC">{tr('ticket:sortDue')}</option>
                  <option value="key ASC">{tr('ticket:sortKey')}</option>
                </select>
              </label>
            </div>
            {jqlBuilderOpen && user && (
              <form className="issue-jql-builder" onSubmit={(e) => { e.preventDefault(); runJql(builtJql); }}>
                {options?.error && <p className="warn" role="alert">{tr('ticket:filterOptionsError')} {options.error}</p>}
                <div className="issue-jql-fields">
                  <FilterMultiSelect label={tr('ticket:project')} selected={jqlFields.projects} loading={optionsLoading} unavailable={unavailable('projects')}
                    options={(options?.data?.projects ?? []).map((project) => ({ value: project.key, label: `${project.name} (${project.key})` }))}
                    onChange={(projects) => setJqlFields({ ...jqlFields, projects })} />
                  <label>{tr('ticket:assignee')}<select value={jqlFields.assignee} onChange={(e) => setJqlFields({ ...jqlFields, assignee: e.target.value as IssueJqlFields['assignee'] })}><option value="current">{tr('ticket:assigneeMe')}</option><option value="unassigned">{tr('ticket:unassigned')}</option><option value="custom">{tr('ticket:assigneePeople')}</option><option value="any">{tr('ticket:anyAssignee')}</option></select></label>
                  {jqlFields.assignee === 'custom' && <FilterUserPicker label={tr('ticket:assigneePeopleLabel')} scope={user.scope} selected={jqlFields.assignees} onChange={(assignees) => setJqlFields({ ...jqlFields, assignees })} />}
                  <FilterMultiSelect label={tr('ticket:status')} selected={jqlFields.statuses} loading={optionsLoading} unavailable={unavailable('statuses')}
                    options={names(options?.data?.statuses)} onChange={(statuses) => setJqlFields({ ...jqlFields, statuses })} />
                  <FilterMultiSelect label={tr('ticket:issueType')} selected={jqlFields.issueTypes} loading={optionsLoading} unavailable={unavailable('issueTypes')}
                    options={names(options?.data?.issueTypes)} onChange={(issueTypes) => setJqlFields({ ...jqlFields, issueTypes })} />
                  <FilterMultiSelect label={tr('ticket:priority')} selected={jqlFields.priorities} loading={optionsLoading} unavailable={unavailable('priorities')}
                    options={names(options?.data?.priorities)} onChange={(priorities) => setJqlFields({ ...jqlFields, priorities })} />
                  <FilterMultiSelect label={tr('ticket:labels')} selected={jqlFields.labels} loading={optionsLoading} unavailable={unavailable('labels')}
                    options={names(options?.data?.labels)} onChange={(labels) => setJqlFields({ ...jqlFields, labels })} />
                  <label>{tr('ticket:filterSprint')}<select value={jqlFields.sprint} onChange={(e) => setJqlFields({ ...jqlFields, sprint: e.target.value as IssueJqlFields['sprint'] })}><option value="any">{tr('ticket:filterAll')}</option><option value="open">{tr('ticket:sprintOpen')}</option></select></label>
                  <label>{tr('ticket:filterUpdated')}<select value={jqlFields.updated} onChange={(e) => setJqlFields({ ...jqlFields, updated: e.target.value as IssueJqlFields['updated'] })}><option value="">{tr('ticket:filterAnyTime')}</option><option value="-1d">{tr('ticket:updated1d')}</option><option value="-7d">{tr('ticket:updated7d')}</option><option value="-30d">{tr('ticket:updated30d')}</option></select></label>
                  <label>{tr('ticket:filterDue')}<select value={jqlFields.due} onChange={(e) => setJqlFields({ ...jqlFields, due: e.target.value as IssueJqlFields['due'] })}><option value="">{tr('ticket:filterAnyTime')}</option><option value="overdue">{tr('ticket:dueOverdue')}</option><option value="week">{tr('ticket:dueWeek')}</option><option value="none">{tr('ticket:dueNone')}</option></select></label>
                  <label>{tr('ticket:summaryContains')}<input maxLength={255} value={jqlFields.summary} onChange={(e) => setJqlFields({ ...jqlFields, summary: e.target.value })} /></label>
                  <DevTeamFields filter={jqlFields.devTeam} change={devTeam => setJqlFields({ ...jqlFields, devTeam })} />
                  <label className="issue-jql-check">
                    <input type="checkbox" checked={jqlFields.includeDone || !!jqlFields.statuses.length} disabled={!!jqlFields.statuses.length}
                      onChange={(e) => setJqlFields({ ...jqlFields, includeDone: e.target.checked })} />
                    <span>{tr('ticket:includeDone')}{!!jqlFields.statuses.length && <small className="muted"> {tr('ticket:includeDoneByStatus')}</small>}</span>
                  </label>
                </div>
                <pre className="issue-jql-preview">{builtJql}</pre>
                <div className="issue-jql-save">
                  <input maxLength={100} value={jqlPresetName} onChange={(e) => setJqlPresetName(e.target.value)} placeholder={tr('ticket:filterName')} aria-label={tr('ticket:filterName')} />
                  <button type="button" disabled={!jqlPresetName.trim() || (!!jqlFields.devTeam.value.trim() && !validDevTeamFilter(jqlFields.devTeam))} onClick={saveJqlPreset}>{tr('ticket:saveFilter')}</button>
                  <button type="button" onClick={resetJqlFields}>{tr('ticket:filterReset')}</button>
                  <button className="button button-primary">{tr('ticket:runBuilder')}</button>
                </div>
              </form>
            )}
            {user && <div className="issue-board-controls" role="group" aria-label={tr('ticket:issueView')}>
              <button type="button" aria-pressed={!showBoard} onClick={() => setBoard(false)}>{tr('ticket:listView')}</button>
              <button type="button" aria-pressed={showBoard} onClick={() => setBoard(true)}>{tr('ticket:boardView')}</button>
              <button type="button" disabled={searching} onClick={openRecentBoard}>{tr('ticket:openRecentBoard')}</button>
            </div>}
            {queryError && <p className="muted" role="status">{queryError}</p>}
            {showBoard && (searching || (loading && !results)) && <p role="status">{tr('ticket:searching')}</p>}
            {showBoard && !searching && (!!results || (!loading && !queryError)) &&
              <IssueBoard issues={currentIssues} openIssue={openIssue} link={link} />}
            {!showBoard && currentIssues.map((i) => (
              <div key={i.key} className="issue">
                <Kind kind={i.kind} />
                <div className="desc">
                  <div className="issue-title-row">
                    {user && (
                      <a target="_blank" rel="noreferrer" href={link(i.key)}>
                        {i.key} <ExternalLink size={12} />
                      </a>
                    )}
                    {offline && <small>{i.key}</small>}
                    {!offline ? (
                      <button className="issue-detail-link" onClick={() => openIssue(i.key)}>
                        {i.title}
                      </button>
                    ) : (
                      <strong>{i.title}</strong>
                    )}
                  </div>
                  <small>
                    {i.kind}
                    {i.priority ? ' · ' + i.priority : ''}
                  </small>
                  <div className="issue-context">
                    {i.project && <span className="issue-project" title={i.project}>{i.project}</span>}
                    {!offline && (
                      <span className="issue-assignee" title={i.assigneeInfo?.name || tr('ticket:unassigned')}>
                        <span className="issue-avatar" aria-hidden="true">
                          {i.assigneeInfo?.avatarUrl ? (
                            <img src={i.assigneeInfo.avatarUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
                          ) : (
                            (i.assigneeInfo?.name || tr('ticket:unassigned')).slice(0, 2).toUpperCase()
                          )}
                        </span>
                        <span>{i.assigneeInfo?.name || tr('ticket:unassigned')}</span>
                      </span>
                    )}
                    {i.due && (
                      <span>{tr('ticket:due')} · {new Date(i.due + 'T00:00:00').toLocaleDateString(document.documentElement.lang)}</span>
                    )}
                    {i.updated && Number.isFinite(Date.parse(i.updated)) && (
                      <span>{tr('ticket:updated')} · {new Date(i.updated).toLocaleDateString(document.documentElement.lang)}</span>
                    )}
                  </div>
                  {!!i.labels?.length && (
                    <div className="issue-labels" aria-label={tr('ticket:labels')}>
                      {i.labels.slice(0, 4).map((tag) => <span key={tag}>{tag}</span>)}
                      {i.labels.length > 4 && <span>+{i.labels.length - 4}</span>}
                    </div>
                  )}
                  {(i.estimate != null || i.spent != null || i.remaining != null) && (
                    <div className="issue-time">
                      {i.estimate != null && <span>{tr('ticket:estimateShort')} <b>{fmt(i.estimate)}</b></span>}
                      {i.spent != null && <span>{tr('ticket:spentShort')} <b>{fmt(i.spent)}</b></span>}
                      {i.remaining != null && <span>{tr('ticket:remainingShort')} <b>{fmt(i.remaining)}</b></span>}
                    </div>
                  )}
                </div>
                <span className={'ticketstate ' + i.category}>{i.status}</span>
                <button
                  className="icon"
                  title={tr('worklog:start')}
                  aria-label={tr('worklog:start')}
                  onClick={() => startTimer(i)}
                >
                  <Play />
                </button>
                <button onClick={() => createLog(i)}>
                  <Plus />
                  {tr('worklog:add')}
                </button>
              </div>
            ))}
            {!showBoard && !searching && !loading && !queryError && !currentIssues.length && <p className="empty">{tr('ticket:noMatch')}</p>}
            {results && !searching && !!page?.next && (
              <div className="issue-load-more">
                <span className="muted" role="status">{tr('ticket:shownCount')}: {results.length}</span>
                <button type="button" disabled={loadingMore} onClick={() => void loadMore()}>
                  {tr(loadingMore ? 'ticket:loadingMore' : 'ticket:loadMore')}
                </button>
              </div>
            )}
          </section>
        
  );
}

const names = (values: string[] | undefined) => (values ?? []).map((value) => ({ value, label: value }));
