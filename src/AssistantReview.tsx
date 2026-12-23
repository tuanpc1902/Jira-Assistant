import { ApplicationLogWorkspace } from './ApplicationLogWorkspace';
import { TicketWorkWorkspace } from './TicketWorkWorkspace';
import { isTicketAiTask } from '../shared/aiTicketWork';
import { SummaryWorkspace } from './SummaryWorkspace';
import { AiTextWorkspace } from './AiTextWorkspace';
import { assistantTextTasks } from '../shared/aiTextWorkspace';
import { CopyableCode, CopyablePre } from './CopyableText';
import { useEffect, useId, useRef, useState } from 'react';
import { FileCheck2, Sparkles } from 'lucide-react';
import { tr } from './i18n';
import { CommentReview } from './CommentReview';
import { BugTriageWorkspace } from './BugTriagePanel';
import { api, errorText, type Issue, type User } from './model';
import { text } from '../shared/jira';
import { AssistantConfigAdjustments } from './AssistantConfigAdjustments';
import { changeConfigKind, inferConfigDraft, newConfigDraft, resolveConfigDraft, type ConfigDraft } from './assistantConfigDraft';
import { parseConfigKey, suggestConfig } from './configSuggestion';
import { assistantStorageKeys, readAssistantDefaults, readAssistantHistory, type AssistantDefaults, type AssistantHistoryEntry } from './assistantConfig';
import { AssistantDefaultsPanel } from './AssistantDefaultsPanel';
import { AssistantConfigHistory } from './AssistantConfigHistory';
import { AssistantTicketPicker } from './AssistantTicketPicker';
import { AssistantAiNameDialog } from './AssistantAiNameDialog';
import { AssistantEnvironmentConfirm } from './AssistantEnvironmentConfirm';
import './assistant-review.css';

export { CommentReview } from './CommentReview';

type ConfigIssue = Issue & { description?: unknown; devTeams?: string[] };

function readStoredValue(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function ConfigGenerator({ user, issues }: { user: User | null; issues: Issue[] }) {
  const storageKeys = assistantStorageKeys(user);
  const [defaults, setDefaults] = useState(() => readAssistantDefaults(readStoredValue(storageKeys.defaults)));
  const [history, setHistory] = useState(() => readAssistantHistory(readStoredValue(storageKeys.history)));
  const [draft, setDraft] = useState(() => newConfigDraft(defaults, user?.currentIssue || ''));
  const [result, setResult] = useState<ReturnType<typeof suggestConfig> | null>(null);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [validationAttempt, setValidationAttempt] = useState(0);
  const [preview, setPreview] = useState<ConfigIssue | null>(null);
  const [pending, setPending] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [storageError, setStorageError] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [confirmationDraft, setConfirmationDraft] = useState<ConfigDraft | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [batchText, setBatchText] = useState('');
  const [batchKeys, setBatchKeys] = useState<string[]>([]);
  const requestId = useRef(0);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    let failed = false;
    try {
      localStorage.setItem(storageKeys.defaults, JSON.stringify(defaults));
    } catch { failed = true; }
    try {
      localStorage.setItem(storageKeys.history, JSON.stringify(history.slice(0, 50)));
    } catch { failed = true; }
    setStorageError(failed);
  }, [defaults, history, storageKeys.defaults, storageKeys.history]);

  const issueKey = draft.issueKey.trim().toUpperCase();
  const currentIssue = preview?.key === issueKey ? preview : issues.find((item) => item.key === issueKey);
  const ticket = currentIssue ? { ...currentIssue, description: 'description' in currentIssue ? text(currentIssue.description) : '' } : undefined;
  const inferred = inferConfigDraft(draft, ticket);
  const mappedScope = preview?.key === issueKey && preview.devTeams?.length
    ? defaults.teamScopes.find((mapping) => preview.devTeams?.some((team) => team.trim().toLowerCase() === mapping.team.trim().toLowerCase()))?.scope
    : '';
  const scopeSource = mappedScope ? tr('assistant:scopeSourceTeam') : inferred.scope ? tr('assistant:scopeSourceTitle') : draft.scope.trim() ? tr('assistant:scopeSourceManual') : tr('assistant:scopeSourceMissing');
  const keySource = draft.name.trim() ? tr('assistant:sourceManual') : inferred.existingKey ? tr('assistant:sourceTicketKey') : inferred.name ? tr('assistant:sourceTicketText') : tr('assistant:sourceMissing');
  const valueSource = draft.value.trim() || draft.valueType === 'null' ? tr('assistant:sourceManual') : inferred.value ? tr('assistant:sourceTicketText') : tr('assistant:sourceMissing');
  const hasExistingKey = Boolean(inferred.existingKey || parseConfigKey(draft.name.trim()));

  useEffect(() => {
    if (!user || !/^[A-Z][A-Z0-9_]*-\d+$/.test(issueKey)) return;
    let active = true;
    const timer = window.setTimeout(() => {
      api<ConfigIssue>('detail', { key: issueKey, scope: user.scope, includeDevTeam: true })
        .then((issue) => { if (active) setPreview(issue); })
        .catch(() => { /* Generate reports lookup failures; local metadata remains usable. */ });
    }, 300);
    return () => { active = false; window.clearTimeout(timer); };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the scope identifies the session
  }, [issueKey, user?.scope]);

  function validation(code: string) {
    setValidationAttempt((current) => current + 1);
    setErrorCode(code);
    setError(tr(`assistant:${code}`));
    if (code === 'invalidTicket') requestAnimationFrame(() => formRef.current?.querySelector<HTMLInputElement>('[name="issueKey"]')?.focus());
  }

  function changeDraft(patch: Partial<ConfigDraft>) {
    requestId.current++;
    setPending(false);
    setResult(null);
    setError('');
    setErrorCode('');
    setDraft((current) => ({ ...current, ...patch }));
  }

  function changeTicket(issueKey: string) {
    if (issueKey.trim().toUpperCase() === draft.issueKey.trim().toUpperCase()) return;
    setEditingId('');
    setPreview(null);
    changeDraft(newConfigDraft(defaults, issueKey, draft.kind));
  }

  function changeDefaults(next: AssistantDefaults) {
    requestId.current++;
    setPending(false);
    setDefaults(next);
    setResult(null);
    setError('');
    setErrorCode('');
    const environmentsChanged = defaults.environments.join('|') !== next.environments.join('|');
    const procedureChanged = defaults.procedure !== next.procedure;
    if (environmentsChanged || procedureChanged) {
      setDraft((current) => ({
        ...current,
        ...(environmentsChanged ? { environments: [...next.environments] } : {}),
        ...(procedureChanged ? { procedure: next.procedure } : {}),
      }));
    }
  }

  async function generate(proposalDraft: ConfigDraft) {
    const key = proposalDraft.issueKey.trim().toUpperCase();
    const request = ++requestId.current;
    setResult(null);
    setError('');
    setErrorCode('');
    setPending(true);
    try {
      if (key && !/^[A-Z][A-Z0-9_]*-\d+$/.test(key)) {
        validation('invalidTicket');
        return;
      }
      const issue = key && user
        ? await api<ConfigIssue>('detail', { key, scope: user.scope, includeDevTeam: true })
        : issues.find((item) => item.key === key);
      if (request !== requestId.current) return;
      if (issue) setPreview(issue);
      const resolved = resolveConfigDraft(proposalDraft, defaults, issue ? {
        ...issue, description: 'description' in issue ? text(issue.description) : '',
      } : undefined);
      if ('error' in resolved) {
        validation(resolved.error);
        return;
      }
      const { input } = resolved;
      const generated = suggestConfig(input);
      setResult(generated);
      if ('error' in generated) validation(generated.error);
      if ('suggestion' in generated) {
        const now = Date.now();
        const previous = history.find((entry) => entry.id === editingId);
        const entry: AssistantHistoryEntry = {
          id: editingId || crypto.randomUUID(),
          createdAt: previous?.createdAt ?? now,
          updatedAt: now,
          input,
          suggestion: generated.suggestion,
          decisionNote: decisionNote.trim(),
        };
        setHistory((current) => [entry, ...current.filter((item) => item.id !== entry.id)].slice(0, 50));
        setEditingId('');
        if (batchKeys.length) {
          const remaining = batchKeys.slice(1);
          setBatchKeys(remaining);
          if (remaining.length) {
            const next = { ...newConfigDraft(defaults, remaining[0], proposalDraft.kind), environments: [...proposalDraft.environments] };
            setDraft(next);
            setConfirmationDraft(next);
          }
        }
      }
    } catch (reason) {
      if (request === requestId.current) setError(errorText(reason));
    } finally {
      if (request === requestId.current) setPending(false);
    }
  }

  const suggestion = result && 'suggestion' in result ? result.suggestion : null;
  const matchingHistory = suggestion ? history.find((entry) => entry.suggestion.key === suggestion.key && entry.id !== editingId) : undefined;
  function editHistory(entry: AssistantHistoryEntry) {
    requestId.current++;
    setPending(false);
    setEditingId(entry.id);
    setDraft({ ...entry.input, environments: [...entry.input.environments] });
    setResult({ suggestion: entry.suggestion });
    setDecisionNote(entry.decisionNote || '');
    setError('');
    setErrorCode('');
    window.requestAnimationFrame(() => formRef.current?.scrollIntoView({ block: 'start' }));
  }

  function cancelEdit() {
    requestId.current++;
    setPending(false);
    setEditingId('');
    setDraft(newConfigDraft(defaults, user?.currentIssue || ''));
    setResult(null);
    setError('');
    setErrorCode('');
  }

  return (
    <div className="assistant-config">
      <AssistantDefaultsPanel value={defaults} onChange={changeDefaults} />
      {storageError && <p className="warn" role="status">{tr('assistant:storageError')}</p>}
      {editingId && <div className="assistant-editing" role="status">
        <span>{tr('assistant:editingHistory')}</span>
        <button type="button" onClick={cancelEdit}>{tr('common:cancel')}</button>
      </div>}
      <form ref={formRef} onSubmit={(event) => { event.preventDefault(); if (!pending) setConfirmationDraft(draft); }}>
        <div className="assistant-ticket-kind-row">
          <AssistantTicketPicker
            user={user}
            issues={issues}
            value={draft.issueKey}
            onChange={changeTicket}
            onSelect={changeTicket}
          />
          <label className="assistant-kind-field">
            <span>{tr('assistant:configType')}</span>
            <select value={draft.kind} onChange={(event) => changeDraft(changeConfigKind(draft, event.target.value as ConfigDraft['kind']))}>
              <option value="flag">{tr('assistant:featureFlag')}</option>
              <option value="config">{tr('assistant:configuration')}</option>
            </select>
          </label>
        </div>
        <AssistantConfigAdjustments
          draft={draft}
          inferred={inferred}
          errorCode={errorCode}
          validationAttempt={validationAttempt}
          onChange={changeDraft}
          onReset={() => changeDraft(newConfigDraft(defaults, draft.issueKey, draft.kind))}
        />
        <p className="assistant-scope-source">{tr('assistant:scopeSource')}: <strong>{scopeSource}</strong></p>
        <div className="assistant-field-sources" aria-label={tr('assistant:fieldSources')}>
          <span>{tr('assistant:featureName')}: <strong>{keySource}</strong></span>
          {draft.kind === 'config' && <span>{tr('assistant:configValue')}: <strong>{valueSource}</strong></span>}
        </div>
        <label className="assistant-decision-note">{tr('assistant:decisionNote')}<textarea rows={2} maxLength={1000} value={decisionNote} onChange={(event) => setDecisionNote(event.target.value)} placeholder={tr('assistant:decisionNoteHint')} /></label>
        {error && <p className="warn" role="alert">{error}</p>}
        <div className="assistant-config-actions">
          <button type="submit" className="button button-primary" disabled={pending}><FileCheck2 aria-hidden="true" />
            {tr(pending ? 'assistant:readingTicket' : editingId ? 'assistant:updateProposal' : 'assistant:generate')}
          </button>
          <button type="button" aria-haspopup="dialog" disabled={pending || hasExistingKey} onClick={() => setAiOpen(true)}>
            <Sparkles aria-hidden="true" />{tr('aiProvider:createFromAi')}
          </button>
        </div>
        <details className="assistant-batch">
          <summary>{tr('assistant:batchTitle')}</summary>
          <label>{tr('assistant:batchHelp')}<textarea rows={3} value={batchText} onChange={(event) => setBatchText(event.target.value)} placeholder="ABC-123&#10;ABC-124" /></label>
          <button type="button" disabled={pending || batchKeys.length > 0} onClick={() => {
            const keys = [...new Set(batchText.split(/[\s,;]+/).map((key) => key.trim().toUpperCase()).filter(Boolean))];
            if (!keys.length || keys.some((key) => !/^[A-Z][A-Z0-9_]*-\d+$/.test(key))) { validation('invalidTicket'); return; }
            setBatchKeys(keys);
            const first = { ...newConfigDraft(defaults, keys[0], draft.kind), environments: [...draft.environments], procedure: draft.procedure };
            setDraft(first);
            setConfirmationDraft(first);
          }}>{tr('assistant:batchStart')}{batchKeys.length > 0 ? ` (${batchKeys.length + 1})` : ''}</button>
          {batchKeys.length > 0 && <button type="button" onClick={() => { setBatchKeys([]); setConfirmationDraft(null); }}>{tr('assistant:batchCancel')}</button>}
        </details>
        {hasExistingKey && <p className="muted">{tr('aiProvider:existingConfigKey')}</p>}
      </form>
      {aiOpen && <AssistantAiNameDialog kind={draft.kind}
        title={draft.issueSummary.trim() || ticket?.title || ''}
        description={draft.description.trim() || ticket?.description || ''}
        hasExistingKey={hasExistingKey}
        close={() => setAiOpen(false)}
        apply={(name) => {
          setAiOpen(false);
          setConfirmationDraft({ ...draft, name });
        }} />}
      {confirmationDraft && <AssistantEnvironmentConfirm initial={confirmationDraft.environments}
        close={() => { setConfirmationDraft(null); if (batchKeys.length) setBatchKeys([]); }} confirm={(environments) => {
          const proposalDraft = { ...confirmationDraft, environments };
          setConfirmationDraft(null);
          setDraft(proposalDraft);
          void generate(proposalDraft);
        }} />}
      {suggestion && <div className="assistant-result">
        <strong role="status">{tr('assistant:suggestedConfig')}</strong>
        <CopyableCode block className="assistant-key-block">{suggestion.key}</CopyableCode>
        {matchingHistory && <div className="assistant-sql-diff" role="region" aria-label={tr('assistant:sqlComparison')}><strong>{tr('assistant:sqlComparison')}</strong>{suggestion.files.map((file) => {
          const previous = matchingHistory.suggestion.files.find((item) => item.path === file.path);
          return <div key={file.path}><strong>{file.path}</strong><div className="assistant-sql-diff-columns"><section><small>{tr('assistant:previous')}</small><pre>{previous?.contents ?? tr('assistant:fileNotInHistory')}</pre></section><section><small>{tr('assistant:current')}</small><pre>{file.contents}</pre></section></div></div>;
        })}</div>}
        {matchingHistory && <p className="warn" role="status">{tr('assistant:duplicateKey')}</p>}
        <p className="muted">{tr('assistant:environmentPreview')}: {suggestion.environments.map((env) => tr(`assistant:env_${env}`)).join(', ')}</p>
        <div className="assistant-downloads">{suggestion.files.map((file) => <button type="button" key={file.path} onClick={() => {
          const url = URL.createObjectURL(new Blob([file.contents], { type: 'text/sql;charset=utf-8' }));
          const link = document.createElement('a'); link.href = url; link.download = file.path.split('/').pop() || 'proposal.sql'; link.click(); URL.revokeObjectURL(url);
        }}>{tr('assistant:downloadSql')}: {file.path.split('/').pop()}</button>)}</div>
        <button type="button" onClick={() => {
          const contents = JSON.stringify({ key: suggestion.key, environments: suggestion.environments, files: suggestion.files }, null, 2);
          const url = URL.createObjectURL(new Blob([contents], { type: 'application/json;charset=utf-8' }));
          const link = document.createElement('a'); link.href = url; link.download = `${draft.issueKey || 'proposal'}-proposal.json`; link.click(); URL.revokeObjectURL(url);
        }}>{tr('assistant:downloadPackage')}</button>
        <ol className="assistant-checklist">{suggestion.environments.map((env) => (
          <li key={env}>{env} · {tr(`assistant:env_${env}`)}</li>
        ))}</ol>
        {suggestion.files.map((file) => (
          <div className="assistant-control" key={file.path}>
            <strong><CopyableCode>{file.path}</CopyableCode></strong>
            <CopyablePre key={file.contents} text={file.contents} />
          </div>
        ))}
        <details>
          <summary>{tr('assistant:repositoryCommand')}</summary>
          <CopyablePre key={suggestion.repositoryCommand} text={suggestion.repositoryCommand} />
        </details>
      </div>}
      <AssistantConfigHistory
        entries={history}
        editingId={editingId}
        onEdit={editHistory}
        onDelete={(entryId) => {
          setHistory((current) => current.filter((entry) => entry.id !== entryId));
          if (editingId === entryId) cancelEdit();
        }}
      />
    </div>
  );
}

type AssistantTool = 'config' | 'comment' | 'triage' | 'application-log' | typeof assistantTextTasks[number];
// The menu, by the job each tool helps with. Tools that are not listed (jql, handoff,
// release) are built but hidden on purpose.
const toolGroups: { id: string; tools: AssistantTool[] }[] = [
  { id: 'technical', tools: ['config', 'application-log'] },
  { id: 'ticket', tools: ['summary', 'ticket-analysis', 'ticket-plan', 'tests', 'triage'] },
  { id: 'communication', tools: ['ticket-reply', 'comment'] },
];
const toolLabels: Partial<Record<AssistantTool, string>> = {
  config: 'assistant:configTitle', comment: 'assistant:commentTitle', triage: 'triage:title',
};

export function AssistantReview({ user, issues }: { user: User | null; issues: Issue[] }) {
  const draftId = useId();
  const commentEditor = useRef<HTMLTextAreaElement>(null);
  const menuId = useId();
  const [mode, setMode] = useState<AssistantTool>('config');
  const [draft, setDraft] = useState('');
  return (
    <section className="workspace-card assistant-review">
      <h1>{tr('assistant:title')}</h1>
      <p className="muted">{tr('assistant:localOnly')}</p>
      <div className="assistant-menu">
        {toolGroups.map(({ id, tools }) => (
          <div key={id} role="group" aria-labelledby={`${menuId}-${id}`}>
            <span id={`${menuId}-${id}`} className="assistant-menu-label">{tr(`assistant:group_${id}`)}</span>
            <div className="assistant-controls">
              {tools.map((tool) => (
                <button key={tool} type="button" aria-pressed={mode === tool} onClick={() => setMode(tool)}>{tr(toolLabels[tool] ?? `assistant:task_${tool}`)}</button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {assistantTextTasks.map((task) => <div key={`${task}:${user?.site || 'offline'}:${user?.id || 'local'}`} hidden={mode !== task}>{task === 'summary' ? <SummaryWorkspace user={user} /> : isTicketAiTask(task) ? <TicketWorkWorkspace task={task} user={user} issues={issues} active={mode === task} /> : <AiTextWorkspace task={task} />}</div>)}
      {mode === 'application-log' && <ApplicationLogWorkspace key={user?.scope ?? 'offline'} />}
      <div hidden={mode !== 'config'}><ConfigGenerator key={`${user?.site || 'offline'}:${user?.id || 'local'}`} user={user} issues={issues} /></div>
      <div hidden={mode !== 'comment'}>
        <div className="assistant-control">
          <label htmlFor={draftId}>{tr('assistant:originalDraft')}</label>
          <textarea ref={commentEditor} id={draftId} rows={8} maxLength={10_000} value={draft} onChange={(event) => setDraft(event.target.value)} />
        </div>
        <CommentReview draft={draft} onApply={setDraft} editorRef={commentEditor} />
      </div>
      <div hidden={mode !== 'triage'}><BugTriageWorkspace key={user?.scope} user={user} issues={issues} active={mode === 'triage'} /></div>
    </section>
  );
}
