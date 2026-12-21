import { CopyableCode } from './CopyableText';
import { useEffect, useRef, useState } from 'react';
import {
  aiTriageContentLimit, aiTriageFsLimit, analyzeBugWithAi, type AiTriageResult,
} from '../shared/aiBugTriage';
import { redactAiHostnames } from '../shared/aiContentPrivacy';
import { aiProviderOrigins } from '../shared/aiProviderProbe';
import { aiProviderLabels, approvedExtensionProvider, configuredTaskChoices, type Choice } from './aiProviderClient';
import { CopyText } from './AssistantCopyText';
import { isExtension } from './browserJira';
import { bugCauses, fsLink, fsRequired, ticketText, type BugTicket, type CauseKey } from './bugTriage';
import { tr } from './i18n';
import { api } from './model';
import { Modal } from './uiPrimitives';

export function AiBugTriageDialog({ ticket, extra, close, apply, canApply, loadComments }: {
  ticket: BugTicket;
  extra: string;
  close: () => void;
  apply?: (key: CauseKey, fsReference?: string) => void;
  canApply?: (key: CauseKey) => boolean;
  loadComments?: () => Promise<string>;
}) {
  const initial = [ticket.key, ticket.title, ticketText(ticket.description), extra].filter(Boolean).join('\n\n');
  const [content, setContent] = useState(initial.slice(0, aiTriageContentLimit));
  const [fsExcerpt, setFsExcerpt] = useState('');
  const [choices, setChoices] = useState<Choice[] | null>(null);
  const [provider, setProvider] = useState('');
  const [defaultUnavailable, setDefaultUnavailable] = useState(false);
  const [preview, setPreview] = useState<{ choice: Choice; content: string; fsExcerpt: string } | null>(null);
  const [result, setResult] = useState<AiTriageResult | null>(null);
  const [pending, setPending] = useState(false);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [error, setError] = useState('');
  const [reference, setReference] = useState('');
  const active = useRef(false);
  const busy = pending || loadingComments;

  useEffect(() => {
    let current = true;
    active.current = true;
    configuredTaskChoices('bug-triage').then(({ choices: items, selected, unavailable }) => {
      if (current) {
        setChoices(items);
        setProvider(selected); setDefaultUnavailable(unavailable);
      }
    }).catch(() => { if (current) setError('aiProvider:loadError'); });
    return () => { current = false; active.current = false; };
  }, []);

  function clearResult() {
    setResult(null);
    setReviewed(false);
    setError('');
  }

  async function appendComments() {
    if (!loadComments || busy || commentsLoaded) return;
    setLoadingComments(true);
    clearResult();
    try {
      const comments = await loadComments();
      if (!active.current) return;
      if (!comments.trim()) setError('triage:aiNoComments');
      else {
        const next = [content, comments].filter(Boolean).join('\n\n');
        setContent(next.slice(0, aiTriageContentLimit));
        setCommentsLoaded(true);
        if (next.length > aiTriageContentLimit) setError('triage:aiCommentsTruncated');
      }
    } catch {
      if (active.current) setError('triage:aiCommentsError');
    } finally {
      if (active.current) setLoadingComments(false);
    }
  }

  async function send(approved: NonNullable<typeof preview>) {
    setPending(true);
    setPreview(null);
    clearResult();
    try {
      let response: { result?: AiTriageResult; error?: string };
      if (isExtension) {
        const key = await approvedExtensionProvider(approved.choice);
        if (!active.current) return;
        response = await analyzeBugWithAi(approved.choice.id, key, approved.choice.model, approved.content, approved.fsExcerpt);
      } else {
        response = await api('ai-provider/bug-triage', {
          provider: approved.choice.id, model: approved.choice.model, configuredModel: approved.choice.configuredModel, content: approved.content, fsExcerpt: approved.fsExcerpt,
        });
      }
      if (!active.current) return;
      if (response.error || !response.result) setError(response.error || 'aiProvider:invalidTriage');
      else setResult(response.result);
    } catch (reason) {
      if (active.current) setError(reason instanceof Error && reason.message.startsWith('aiProvider:')
        ? reason.message : 'aiProvider:unreachable');
    } finally {
      if (active.current) setPending(false);
    }
  }

  const suggested = result?.suggested ? bugCauses.find(item => item.key === result.suggested) : undefined;
  const assessment = result?.assessments.find(item => item.key === suggested?.key);
  const blocker = result?.assessments.find(item => item.status !== 'not_supported');
  const needsFs = fsRequired(suggested?.key);
  const link = fsLink(reference);
  const ready = reviewed && (!needsFs || !!link && !!assessment?.fsEvidence);
  const comment = suggested && assessment
    ? [`Bug Root Cause: ${suggested.name}`, `Reason: ${assessment.reason}`, `Evidence: ${assessment.evidence}`,
        needsFs && link ? `FS reference: ${link}` : '', assessment.fsEvidence ? `FS excerpt: ${assessment.fsEvidence}` : '']
        .filter(Boolean).join('\n')
    : '';

  return <Modal title={tr('triage:aiTitle')} close={close}>
    <div className="assistant-ai-dialog bug-triage">
      <p>{tr('triage:aiIntro')}</p>
      <strong>{tr('triage:aiTarget')}: {ticket.key || tr('triage:aiManual')}</strong>
      {ticket.title && <p>{ticket.title}</p>}
      {!choices && !error && <p role="status">{tr('aiProvider:loading')}</p>}
      {choices?.length === 0 && <p>{tr('aiProvider:configureFirst')}</p>}
      {defaultUnavailable && <p className="warn" role="status">{tr('aiProvider:defaultUnavailable')}</p>}
      {!!choices?.length && <label>{tr('aiProvider:title')}
        <select value={provider} disabled={!!preview || busy} onChange={event => {
          setProvider(event.target.value); setDefaultUnavailable(false); clearResult();
        }}>
          <option value="" disabled>{tr('aiProvider:chooseProvider')}</option>
          {choices.map(choice => <option key={choice.id} value={choice.id}>{aiProviderLabels[choice.id]}: {choice.model}</option>)}
        </select>
      </label>}
      <label>{tr('triage:aiContent')}
        <textarea rows={8} maxLength={aiTriageContentLimit} value={content} disabled={!!preview || busy}
          onChange={event => { setContent(event.target.value); clearResult(); }} />
      </label>
      {initial.length > aiTriageContentLimit && <p className="muted">{tr('triage:aiTruncated')}</p>}
      {loadComments && <button type="button" disabled={!!preview || busy || commentsLoaded} onClick={() => void appendComments()}>
        {tr(loadingComments ? 'triage:aiLoadingComments' : commentsLoaded ? 'triage:aiCommentsLoaded' : 'triage:aiLoadComments')}
      </button>}
      <label>{tr('triage:aiFsExcerpt')}
        <textarea rows={3} maxLength={aiTriageFsLimit} value={fsExcerpt} disabled={!!preview || busy}
          onChange={event => { setFsExcerpt(event.target.value); clearResult(); }} />
      </label>
      {preview ? <section className="ai-provider-confirm">
        <p>{tr('triage:aiDisclosure')}</p>
        <dl>
          <dt>{tr('aiProvider:destination')}</dt><dd><CopyableCode>{aiProviderOrigins[preview.choice.id]}</CopyableCode></dd>
          <dt>{tr('aiProvider:modelLabel')}</dt><dd><CopyableCode>{preview.choice.model}</CopyableCode></dd>
          <dt>{tr('triage:aiContent')}</dt><dd><pre>{preview.content}</pre></dd>
          {preview.fsExcerpt && <><dt>{tr('triage:aiFsExcerpt')}</dt><dd><pre>{preview.fsExcerpt}</pre></dd></>}
        </dl>
        <p className="muted">{tr('aiProvider:hostnamesRedacted')}</p>
        <div className="ai-provider-actions">
          <button type="button" className="button button-primary" onClick={() => void send(preview)}>{tr('aiProvider:approveSend')}</button>
          <button type="button" onClick={() => setPreview(null)}>{tr('common:cancel')}</button>
        </div>
      </section> : <button type="button" disabled={!content.trim() || !choices?.some(item => item.id === provider) || busy}
        onClick={() => {
          const choice = choices?.find(item => item.id === provider);
          if (!choice) return;
          clearResult(); setReference('');
          setPreview({ choice, content: redactAiHostnames(content).slice(0, aiTriageContentLimit),
            fsExcerpt: redactAiHostnames(fsExcerpt).slice(0, aiTriageFsLimit) });
        }}>{tr('aiProvider:previewSend')}</button>}
      {pending && <p role="status">{tr('aiProvider:working')}</p>}
      {error && <p role="alert" className="warn">{tr(error)}</p>}
      {result && <section className="bug-triage-result" aria-live="polite">
        <small>{tr('triage:aiSuggestion')}</small>
        <strong>{suggested ? tr(`triage:name_${suggested.key}`) : tr('triage:uncertain')}</strong>
        {suggested && <small>{tr('triage:owner')}: {suggested.owner}</small>}
        {!suggested && <>
          {blocker?.status === 'uncertain' && <div>
            <strong>{tr(`triage:name_${blocker.key}`)}</strong>
            <p>{blocker.verificationIssue ? tr(`triage:aiVerify_${blocker.verificationIssue}`) : blocker.reason}</p>
          </div>}
          <p>{tr('triage:askLead')}</p>
        </>}
        <details>
          <summary>{tr('triage:aiAssessments')}</summary>
          {result.assessments.map(item => <div key={item.key} className="bug-triage-assessment">
            <strong>{tr(`triage:name_${item.key}`)} · {tr(`triage:aiStatus_${item.status}`)}</strong>
            {item.verificationIssue ? <p className="warn">{tr(`triage:aiVerify_${item.verificationIssue}`)}</p> : <p>{item.reason}</p>}
            {item.evidence && <blockquote>{item.evidence}</blockquote>}
            {item.fsEvidence && <blockquote>{item.fsEvidence}</blockquote>}
          </div>)}
        </details>
        {suggested && assessment && <>
          <p>{assessment.reason}</p>
          <blockquote>{assessment.evidence}</blockquote>
          {needsFs && <>
            {assessment.fsEvidence && <blockquote>{assessment.fsEvidence}</blockquote>}
            <label>{tr('triage:fsSection')}
              <input type="url" value={reference} maxLength={2048} onChange={event => {
                setReference(event.target.value); setReviewed(false);
              }} />
            </label>
            <p className="muted">{tr('triage:aiFsRequired')}</p>
          </>}
          <label className="bug-triage-check">
            <input type="checkbox" checked={reviewed} onChange={event => setReviewed(event.target.checked)} />
            {tr('triage:aiConfirmEvidence')}
          </label>
          {apply && !canApply?.(suggested.key) && <p className="muted">{tr('triage:unmapped')}</p>}
          <div className="assistant-controls">
            {apply && <button type="button" disabled={!ready || !canApply?.(suggested.key)} onClick={() => {
              apply(suggested.key, needsFs ? link : undefined); close();
            }}>{tr('triage:apply')}</button>}
            {ready && <CopyText text={comment} />}
          </div>
        </>}
      </section>}
    </div>
  </Modal>;
}
