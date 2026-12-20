import { ExternalLink, Play, Plus } from 'lucide-react';
import { tr } from './i18n';
import { fmt, type Issue, type User } from './model';
import { Kind } from './uiPrimitives';
import { TicketSearchInput, ticketSuggestions } from './IssuePicker';
import { DevTeamFields } from './DevTeamFields';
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
    setJqlBuilderOpen, jqlFields, setJqlFields, jqlPresets, jqlPresetName, setJqlPresetName, selectedJqlPreset, setSelectedJqlPreset, builtJql, jqlMode, search, runJql, saveJqlPreset } = searchState;
  const currentIssues = results ?? issues;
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
              <label>
                <select value={selectedJqlPreset} onChange={(e) => setSelectedJqlPreset(e.target.value)}>
                  <option value="">{tr('ticket:chooseSavedFilter')}</option>
                  {jqlPresets.map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
                </select>
              </label>
              <button type="button" disabled={!user || !selectedJqlPreset} onClick={() => {
                const preset = jqlPresets.find((row) => row.id === selectedJqlPreset);
                if (preset) runJql(preset.jql);
              }}>{tr('ticket:runSavedFilter')}</button>
            </div>
            {jqlBuilderOpen && user && (
              <form className="issue-jql-builder" onSubmit={(e) => { e.preventDefault(); runJql(builtJql); }}>
                <div className="issue-jql-fields">
                  <label>{tr('ticket:projectKey')}<input maxLength={100} value={jqlFields.project} onChange={(e) => setJqlFields({ ...jqlFields, project: e.target.value })} /><small className="muted">{tr('ticket:jqlProjectExample')}</small></label>
                  <label>{tr('ticket:assignee')}<select value={jqlFields.assignee} onChange={(e) => setJqlFields({ ...jqlFields, assignee: e.target.value as IssueJqlFields['assignee'] })}><option value="current">{tr('ticket:assigneeMe')}</option><option value="unassigned">{tr('ticket:unassigned')}</option><option value="custom">{tr('ticket:assigneeCustom')}</option><option value="any">{tr('ticket:anyAssignee')}</option></select></label>
                  {jqlFields.assignee === 'custom' && <label>{tr('ticket:assigneeValue')}<input maxLength={255} value={jqlFields.assigneeText} onChange={(e) => setJqlFields({ ...jqlFields, assigneeText: e.target.value })} /></label>}
                  <label>{tr('ticket:status')}<input maxLength={100} value={jqlFields.status} onChange={(e) => setJqlFields({ ...jqlFields, status: e.target.value })} /><small className="muted">{tr('ticket:jqlStatusExample')}</small></label>
                  <label>{tr('ticket:issueType')}<input maxLength={100} value={jqlFields.issueType} onChange={(e) => setJqlFields({ ...jqlFields, issueType: e.target.value })} /><small className="muted">{tr('ticket:jqlTypeExample')}</small></label>
                  <label>{tr('ticket:summaryContains')}<input maxLength={255} value={jqlFields.summary} onChange={(e) => setJqlFields({ ...jqlFields, summary: e.target.value })} /></label>
                  <DevTeamFields filter={jqlFields.devTeam} change={devTeam => setJqlFields({ ...jqlFields, devTeam })} />
                  <label className="issue-jql-check"><input type="checkbox" checked={jqlFields.includeDone} onChange={(e) => setJqlFields({ ...jqlFields, includeDone: e.target.checked })} />{tr('ticket:includeDone')}</label>
                </div>
                <pre className="issue-jql-preview">{builtJql}</pre>
                <div className="issue-jql-save">
                  <input maxLength={100} value={jqlPresetName} onChange={(e) => setJqlPresetName(e.target.value)} placeholder={tr('ticket:filterName')} />
                  <button type="button" disabled={!jqlPresetName.trim() || (!!jqlFields.devTeam.value.trim() && !validDevTeamFilter(jqlFields.devTeam))} onClick={saveJqlPreset}>{tr('ticket:saveFilter')}</button>
                  <button className="button button-primary">{tr('ticket:runBuilder')}</button>
                </div>
              </form>
            )}
            {queryError && <p className="muted" role="status">{queryError}</p>}
            {currentIssues.map((i) => (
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
            {!searching && !loading && !queryError && !currentIssues.length && <p className="empty">{tr('ticket:noMatch')}</p>}
          </section>
        
  );
}
