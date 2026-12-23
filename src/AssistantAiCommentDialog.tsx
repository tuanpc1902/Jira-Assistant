import { useEffect, useRef, useState } from 'react';
import { CopyableCode, CopyableTextarea } from './CopyableText';
import { aiConfigContentLimit } from '../shared/aiConfigName';
import {
  commentContexts, commentModes, commentTones, defaultCommentReviewOptions, prepareCommentReview,
  resolveCommentCommands, reviewAiComment, validateCommentReviewResult, type AiCommentContext,
  type CommentReviewOptions, type CommentReviewRequest, type CommentReviewResult,
} from '../shared/aiCommentReview';
import { aiProviderOrigins } from '../shared/aiProviderProbe';
import { aiProviderLabels, approvedExtensionProvider, configuredTaskChoices, type Choice } from './aiProviderClient';
import { isExtension } from './browserJira';
import { language, tr } from './i18n';
import { api } from './model';
import { Modal } from './uiPrimitives';
import { CopyText } from './AssistantCopyText';

type Approved = Choice & { request: CommentReviewRequest };
type Completed = { approved: Approved; review: CommentReviewResult };
const t = (key: string) => tr('aiProvider:' + key);
const reviewModes = commentModes.filter(mode => mode !== 'refine');

export function AssistantAiCommentDialog({ draft, initialContext, close, apply }: {
  draft: string; initialContext: AiCommentContext; close: () => void; apply: (text: string) => void;
}) {
  const initialDraft = useRef(draft);
  const active = useRef(false);
  const sending = useRef(false);
  const [choices, setChoices] = useState<Choice[] | null>(null);
  const [provider, setProvider] = useState('');
  const [defaultUnavailable, setDefaultUnavailable] = useState(false);
  const [context, setContext] = useState(initialContext);
  const [content, setContent] = useState(draft);
  const [options, setOptions] = useState<CommentReviewOptions>({ ...defaultCommentReviewOptions, explanationLanguage: language });
  const [approved, setApproved] = useState<Approved | null>(null);
  const [completed, setCompleted] = useState<Completed | null>(null);
  const [selected, setSelected] = useState('');
  const [instruction, setInstruction] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const stale = draft !== initialDraft.current;
  const choice = choices?.find(item => item.id === provider);
  const result = completed?.review;
  const variant = result?.variants.find(item => item.id === selected);
  const oversized = content.length > aiConfigContentLimit;
  const editing = !approved && !completed && !pending;

  useEffect(() => {
    let current = true;
    active.current = true;
    configuredTaskChoices('comment-review').then(({ choices: items, selected, unavailable }) => {
      if (current) { setChoices(items); setProvider(selected); setDefaultUnavailable(unavailable); }
    }).catch(() => { if (current) setError('aiProvider:loadError'); });
    return () => { current = false; active.current = false; };
  }, []);

  function updateOptions(patch: Partial<CommentReviewOptions>) {
    setOptions(current => ({ ...current, ...patch }));
    setError('');
  }

  function preview(refine = false) {
    if (!choice || pending || stale || oversized) return;
    setError('');
    const base = refine && completed && variant
      ? { context: completed.approved.request.context, content: completed.approved.request.content,
          options: { ...completed.approved.request.options, mode: 'refine' as const, previousResult: variant.text, instruction } }
      : resolveCommentCommands(context, content, options);
    const request = prepareCommentReview(base.context, base.content, base.options);
    if ('error' in request) { setError(request.error); return; }
    setApproved({ ...choice, request });
  }

  async function confirm() {
    if (!approved || sending.current || stale) return;
    sending.current = true; setPending(true); setError('');
    const snapshot = approved;
    try {
      const { request } = snapshot;
      const generated = isExtension
        ? await (async () => {
            const key = await approvedExtensionProvider(snapshot);
            if (!active.current) return null;
            return reviewAiComment(snapshot.id, key, snapshot.model, request.context, request.content, request.options);
          })()
        : await api('ai-provider/comment-review', {
            provider: snapshot.id, model: snapshot.model, configuredModel: snapshot.configuredModel, ...request,
          }) as { review?: CommentReviewResult; error?: string };
      if (!active.current || !generated) return;
      if ('error' in generated && generated.error) { setError(generated.error); return; }
      // Validate the web response too, before making any variant applicable.
      const validated = 'review' in generated && generated.review
        ? validateCommentReviewResult(JSON.stringify(generated.review), request)
        : { error: 'aiProvider:commentReviewInvalidFormat' };
      if ('error' in validated) { setError(validated.error); return; }
      setCompleted({ approved: snapshot, review: validated.review });
      setSelected(validated.review.recommendedVariantId);
      setInstruction('');
    } catch (reason) {
      if (active.current) setError(reason instanceof Error && reason.message.startsWith('aiProvider:') ? reason.message : 'aiProvider:unreachable');
    } finally {
      sending.current = false;
      if (active.current) { setPending(false); setApproved(null); }
    }
  }

  function editAgain() {
    setCompleted(null); setApproved(null); setError(''); setInstruction('');
  }

  return <Modal title={t('reviewEnglish')} close={close}>
    <div className="assistant-ai-dialog assistant-ai-review-dialog">
      {stale && <p className="warn" role="alert">{t('commentStale')}</p>}
      {!choices && !error && <p role="status">{t('loading')}</p>}
      {choices?.length === 0 && <p>{t('configureFirst')}</p>}
      {defaultUnavailable && <p className="warn" role="status">{t('defaultUnavailable')}</p>}
      {editing && <>
        <p>{t('reviewEnglishIntro')}</p>
        {!!choices?.length && <label>{t('title')}
          <select value={provider} onChange={event => { setProvider(event.target.value); setDefaultUnavailable(false); setError(''); }}>
            <option value="" disabled>{t('chooseProvider')}</option>
            {choices.map(({ id, model }) => <option key={id} value={id}>{aiProviderLabels[id]}: {model}</option>)}
          </select>
        </label>}
        <div className="assistant-ai-review-options">
          <label>{t('commentMode')}<select value={options.mode} onChange={event => updateOptions({ mode: event.target.value as CommentReviewOptions['mode'] })}>
            {reviewModes.map(mode => <option key={mode} value={mode}>{t('commentMode_' + mode)}</option>)}
          </select></label>
          <label>{t('writingContext')}<select value={context} onChange={event => setContext(event.target.value as AiCommentContext)}>
            {commentContexts.map(item => <option key={item} value={item}>{t('commentContext_' + item)}</option>)}
          </select></label>
          <label>{t('commentTargetLanguage')}<select value={options.targetLanguage} onChange={event => updateOptions({ targetLanguage: event.target.value as CommentReviewOptions['targetLanguage'] })}>
            <option value="en">English</option><option value="vi">Tiếng Việt</option>
          </select></label>
        </div>
        <details className="assistant-ai-review-settings">
          <summary>{t('commentSettings')}</summary>
          <div className="assistant-ai-review-options"><label>{t('commentTone')}<select value={options.tone} onChange={event => updateOptions({ tone: event.target.value as CommentReviewOptions['tone'] })}>
            {commentTones.map(tone => <option key={tone} value={tone}>{t('commentTone_' + tone)}</option>)}
          </select></label>
          <label>{t('commentExplanationLanguage')}<select value={options.explanationLanguage} onChange={event => updateOptions({ explanationLanguage: event.target.value as CommentReviewOptions['explanationLanguage'] })}>
            <option value="en">English</option><option value="vi">Tiếng Việt</option>
          </select></label>
        </div>
        <div className="assistant-ai-review-toggles">
          <label><input type="checkbox" checked={options.includeTranslation} onChange={event => updateOptions({ includeTranslation: event.target.checked })} />{t('commentIncludeTranslation')}</label>
          <label><input type="checkbox" checked={options.includeAlternatives && !['correct', 'explain'].includes(options.mode)} disabled={['correct', 'explain'].includes(options.mode)} onChange={event => updateOptions({ includeAlternatives: event.target.checked })} />{t('commentIncludeAlternatives')}</label>
        </div>
        </details>
        <label>{t('contentLabel')}<textarea rows={7} value={content} onChange={event => { setContent(event.target.value); setError(''); }} /></label>
        <p className="muted">{content.length.toLocaleString()} / {aiConfigContentLimit.toLocaleString()} · {t('commentCommands')}</p>
        {oversized && <p className="warn" role="alert">{t('commentTooLong')}</p>}
        <button type="button" className="button button-primary" disabled={!choice || !content.trim() || stale || oversized} onClick={() => preview()}>{t('previewSend')}</button>
      </>}
      {approved && <section className="ai-provider-confirm">
        <p>{t('reviewEnglishDisclosure')}</p>
        <dl>
          <dt>{t('destination')}</dt><dd><CopyableCode>{aiProviderOrigins[approved.id]}</CopyableCode></dd>
          <dt>{t('modelLabel')}</dt><dd><CopyableCode>{approved.model}</CopyableCode></dd>
          <dt>{t('commentMode')}</dt><dd>{t('commentMode_' + approved.request.options.mode)}</dd>
          <dt>{t('writingContext')}</dt><dd>{t('commentContext_' + approved.request.context)}</dd>
          <dt>{t('commentTone')}</dt><dd>{t('commentTone_' + approved.request.options.tone)}</dd>
        </dl>
        <label>{t('commentExactPayload')}<CopyableTextarea rows={10} value={JSON.stringify(approved.request, null, 2)} /></label>
        {JSON.stringify(approved.request).includes('[HOST]') && <p className="muted">{t('hostnamesRedacted')}</p>}
        <div className="ai-provider-actions">
          <button type="button" className="button button-primary" disabled={pending || stale} onClick={() => void confirm()}>{t('approveSend')}</button>
          <button type="button" disabled={pending} onClick={() => setApproved(null)}>{t('backToContent')}</button>
        </div>
      </section>}
      {pending && <p role="status">{t('working')}</p>}
      {error && <p className="warn" role="alert">{tr(error)}</p>}
      {completed && result && variant && !approved && !pending && <section className="assistant-ai-result assistant-ai-comment-result">
        <div className="assistant-ai-review-heading">
          <strong role="status">{t('commentStatus_' + result.status)}</strong>
          <span className="muted">{result.findings.length} {t('commentFindings')}</span>
        </div>
        {result.variants.length > 1 && <label>{t('commentVariant')}
          <select value={selected} onChange={event => setSelected(event.target.value)}>
            {result.variants.map(item => <option key={item.id} value={item.id}>{t('commentVariant_' + item.type)}</option>)}
          </select>
        </label>}
        <label>{t('commentVariant_' + variant.type)}<CopyableTextarea rows={7} value={variant.text} /></label>
        {(completed.approved.request.content.includes('[HOST]') || variant.text.includes('[HOST]')) && <p className="muted">{t('restoreHostnames')}</p>}
        {result.notices?.map(notice => <p key={notice} className="warn" role="status">{t('commentNotice_' + notice)}</p>)}
        {result.warnings.map((warning, index) => <p key={index} className="warn" role="alert">{warning}</p>)}
        {result.clarificationQuestions.map((question, index) => <p key={index} className="warn">{question}</p>)}
        <div className="ai-provider-actions">
          <button type="button" className="button button-primary" disabled={stale || result.status === 'ambiguous' || variant.text === draft || completed.approved.request.options.mode === 'explain'} onClick={() => { if (!stale && result.status !== 'ambiguous') apply(variant.text); }}>{t('applyReview')}</button>
          <CopyText key={variant.id + variant.text} text={variant.text} />
          <button type="button" onClick={editAgain}>{t('editReviewDraft')}</button>
        </div>
        <details className="assistant-ai-submitted">
          <summary>{t('reviewedInput')}</summary><CopyableTextarea rows={6} value={completed.approved.request.content} />
        </details>
        {result.findings.length > 0 && <details className="assistant-ai-review-findings">
          <summary>{t('commentFindings')} ({result.findings.length})</summary>
          <ul>{result.findings.map((finding, index) => <li key={index}>
            <strong>{t('commentSeverity_' + finding.severity)} · {t('commentCategory_' + finding.category)}</strong>
            <div className="assistant-ai-review-change"><span>{finding.original}</span>{finding.suggestion !== undefined && <span>{finding.suggestion}</span>}</div>
            <p>{finding.explanation}</p>
          </li>)}</ul>
        </details>}
        {result.translation && result.translation.variantId === selected && <details>
          <summary>{t('commentTranslation')} ({result.translation.language.toUpperCase()})</summary>
          <CopyableTextarea rows={5} value={result.translation.text} />
        </details>}
        <label>{t('commentRefinement')}<textarea rows={3} value={instruction} maxLength={1000} placeholder={t('commentRefinementPlaceholder')} onChange={event => setInstruction(event.target.value)} /></label>
        <button type="button" disabled={!choice || stale || !instruction.trim()} onClick={() => preview(true)}>{t('commentRefinePreview')}</button>
      </section>}
    </div>
  </Modal>;
}
