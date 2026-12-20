import { loadTriageComments } from './bugTriageComments';
import { AiBugTriageDialog } from './AiBugTriageDialog';
import { useRef, useState } from 'react';
import { isBugTicket } from './ticketSuggestions';
import { AssistantTicketPicker } from './AssistantTicketPicker';
import { analyzeBug, bugCauses, fsLink, fsRequired, type BugTicket, type CauseKey, type TriageAnswer } from './bugTriage';
import { tr } from './i18n';
import { api, errorText, type Issue, type User } from './model';

export function fsComment(cause: CauseKey, link: string) {
  const name = bugCauses.find(item => item.key === cause)?.name;
  return `${tr('triage:field')}: ${name}\n${tr('triage:fsSection')}: ${link}`;
}

export function BugTriagePanel({ ticket, canApply, onApply, loadComments, startReviewed = false }: {
  ticket: BugTicket;
  canApply?: (cause: CauseKey) => boolean;
  onApply?: (cause: CauseKey, fsReference?: string) => void;
  loadComments?: () => Promise<string>;
  startReviewed?: boolean;
}) {
  const [extra, setExtra] = useState('');
  const [review, setReview] = useState(startReviewed);
  const [answers, setAnswers] = useState<Partial<Record<CauseKey, TriageAnswer>>>({});
  const [question, setQuestion] = useState<CauseKey | ''>('');
  const [reference, setReference] = useState('');
  const [notice, setNotice] = useState('');
  const [aiOpen, setAiOpen] = useState(false);
  const [aiApplied, setAiApplied] = useState<CauseKey>();
  const result = review ? analyzeBug(ticket, extra, answers) : undefined;
  const cause = result?.kind === 'suggested' ? bugCauses.find(item => item.key === result.key) : undefined;
  const currentQuestion = question || (result?.kind === 'uncertain' ? result.key : undefined);
  const link = fsLink(reference);
  const standaloneNeedsLink = !onApply && fsRequired(cause?.key);

  async function copy() {
    if (!cause || (standaloneNeedsLink && !link)) return;
    const summary = standaloneNeedsLink
      ? fsComment(cause.key, link)
      : `${tr('triage:field')}: ${cause.name}\n${tr('triage:owner')}: ${cause.owner}${result?.evidence ? `\n${tr('triage:evidence')}: ${result.evidence}` : ''}`;
    try {
      await navigator.clipboard.writeText(summary);
      setNotice(tr('triage:copied'));
    } catch {
      setNotice(tr('assistant:copyError'));
    }
  }

  return <div className="bug-triage">
    <label>{tr('triage:extra')}
      <textarea rows={3} maxLength={5000} value={extra} placeholder={tr('triage:extraHint')} onChange={(event) => {
        setExtra(event.target.value);
        setAnswers({});
        setQuestion('');
        setNotice('');
        setAiApplied(undefined);
      }} />
    </label>
    <button type="button" onClick={() => setAiOpen(true)} disabled={!ticket.title.trim() && !extra.trim()}>
      {tr('triage:aiTitle')}
    </button>
    {aiOpen && <AiBugTriageDialog ticket={ticket} extra={extra} close={() => setAiOpen(false)}
      canApply={canApply} loadComments={loadComments} apply={onApply ? (key, reference) => {
        onApply(key, reference); setAiApplied(key); setNotice(tr('triage:applied'));
      } : undefined} />}
    {aiApplied && <p role="status">{tr('triage:aiApplied')}: {tr(`triage:name_${aiApplied}`)}. {notice}</p>}
    {!review && <button type="button" onClick={() => setReview(true)}>{tr('triage:analyze')}</button>}
    {result && <div className="bug-triage-result" aria-live="polite">
      <div>
        <small>{tr('triage:localSuggestion')}</small>
        <strong>{cause ? tr(`triage:name_${cause.key}`) : tr('triage:uncertain')}</strong>
        {cause && <small>{tr('triage:owner')}: {cause.owner}</small>}
      </div>
      {cause && <p>{tr(`triage:rule_${cause.key}`)}</p>}
      {result.evidence && <blockquote><small>{tr(result.source === 'extra' ? 'triage:extraEvidence' : 'triage:ticketEvidence')}</small>{result.evidence}</blockquote>}
      {result.source === 'confirmed' && <small>{tr('triage:confirmedByUser')}</small>}
      {!cause && <p>{tr('triage:askLead')}</p>}
    </div>}
    {review && <details className="bug-triage-rules" open={!cause ? true : undefined}>
      <summary>{tr('triage:reviewRules')}</summary>
      <label>{tr('triage:ruleToCheck')}
        <select value={currentQuestion || ''} onChange={(event) => setQuestion(event.target.value as CauseKey | '')}>
          <option value="">{tr('triage:chooseRule')}</option>
          {bugCauses.map(item => <option key={item.key} value={item.key}>{tr(`triage:name_${item.key}`)}</option>)}
        </select>
      </label>
      {currentQuestion && <>
        <p>{tr(`triage:rule_${currentQuestion}`)}</p>
        <div className="assistant-controls">
          {(['yes', 'no', 'unknown'] as const).map(answer => <button key={answer} type="button" aria-pressed={answers[currentQuestion] === answer} onClick={() => {
            setAnswers(previous => ({ ...previous, [currentQuestion]: answer }));
            setNotice('');
          }}>{tr(`triage:${answer}`)}</button>)}
        </div>
      </>}
    </details>}
    {cause && <>
      {standaloneNeedsLink && <label>{tr('triage:fsSection')}<input type="url" value={reference} maxLength={2048} onChange={event => { setReference(event.target.value); setNotice(''); }} /></label>}
      {onApply && !canApply?.(cause.key) && <p className="muted">{tr('triage:unmapped')}</p>}
      <div className="assistant-controls">
        {onApply && <button type="button" disabled={!canApply?.(cause.key)} onClick={() => {
          onApply(cause.key);
          setAiApplied(undefined);
          setNotice(tr('triage:applied'));
        }}>{tr('triage:apply')}</button>}
        {!onApply && <button type="button" disabled={standaloneNeedsLink && !link} onClick={() => void copy()}>{tr(standaloneNeedsLink ? 'triage:copyComment' : 'triage:copyResult')}</button>}
        <span role="status">{notice}</span>
      </div>
    </>}
  </div>;
}

export function BugTriageWorkspace({ user, issues, active }: { user: User | null; issues: Issue[]; active: boolean }) {
  const [input, setInput] = useState(user?.currentIssue ?? '');
  const [ticket, setTicket] = useState<BugTicket>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(0);
  const key = input.trim().toUpperCase();

  function changeTicket(next: string) {
    setInput(next);
    if (next.trim().toUpperCase() === key) return;
    request.current++;
    setTicket(undefined);
    setError('');
    setLoading(false);
  }

  async function load(ticketKey: string) {
    const version = ++request.current;
    setError('');
    setTicket(undefined);
    if (!/^[A-Z][A-Z0-9_]*-\d+$/.test(ticketKey)) {
      setError(tr('assistant:invalidTicket'));
      return;
    }
    setLoading(true);
    try {
      const issue = user ? await api<Issue & BugTicket>('detail', { key: ticketKey, scope: user.scope }) : issues.find(item => item.key === ticketKey);
      if (request.current !== version) return;
      if (issue && !isBugTicket(issue)) setError(tr('triage:bugOnly'));
      else if (issue) setTicket(issue);
      else setError(tr('triage:noTicket'));
    } catch (reason) {
      if (request.current === version) setError(errorText(reason));
    } finally {
      if (request.current === version) setLoading(false);
    }
  }

  return <div className="bug-triage">
    <form className="bug-triage" onSubmit={event => {
      event.preventDefault();
      if (key && !loading) void load(key);
    }}>
      <AssistantTicketPicker
        bugsOnly
        active={active}
        user={user}
        issues={issues}
        value={input}
        onChange={changeTicket}
        onSelect={selectedKey => {
          setInput(selectedKey);
          void load(selectedKey);
        }}
        actionHint={tr('triage:ticketLoadHint')}
      />
      <button disabled={!key || loading}>{tr(loading ? 'triage:loading' : 'triage:load')}</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {ticket && <div className="bug-triage-result"><strong>{ticket.key} · {ticket.title}</strong>{!!ticket.versions?.length && <small>{tr('triage:versions')}: {ticket.versions.join(', ')}</small>}</div>}
    {!loading && <BugTriagePanel key={ticket?.key ?? ''} ticket={ticket ?? { key: '', title: '' }} startReviewed={!!ticket}
      loadComments={user && ticket?.key ? () => loadTriageComments(ticket.key, user.scope) : undefined} />}
  </div>;
}
