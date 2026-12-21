import { CopyableCode, CopyableTextarea } from './CopyableText';
import { useEffect, useRef, useState } from 'react';
import { aiConfigContentLimit, suggestAiConfigName, type AiConfigKind } from '../shared/aiConfigName';
import { reviewAiComment, type AiCommentContext } from '../shared/aiCommentReview';
import { redactAiHostnames } from '../shared/aiContentPrivacy';
import { aiProviderOrigins } from '../shared/aiProviderProbe';
import { aiProviderLabels as labels, approvedExtensionProvider, configuredTaskChoices, type Choice } from './aiProviderClient';
import { isExtension } from './browserJira';
import { tr } from './i18n';
import { api } from './model';
import { Modal } from './uiPrimitives';
import { CopyText } from './AssistantCopyText';

type Review = Choice & { content: string; hostsRedacted: boolean; context: AiCommentContext };
type ConfigFields = { kind: AiConfigKind; title: string; description: string; hasExistingKey: boolean };
type DialogActions = { close: () => void; apply: (text: string) => void };
const commentContexts = ['slack', 'confirmation', 'jira'] as const;

export function AssistantAiNameDialog(props: ConfigFields & DialogActions) {
  return <AssistantAiDialog {...props} mode="config" />;
}

export function AssistantAiCommentDialog(props: DialogActions & { draft: string; initialContext: AiCommentContext }) {
  return <AssistantAiDialog {...props} mode="comment" />;
}

function AssistantAiDialog(props: DialogActions & (
  ({ mode: 'config' } & ConfigFields) | { mode: 'comment'; draft: string; initialContext: AiCommentContext }
)) {
  const { close, apply } = props;
  const hasExistingKey = props.mode === 'config' && props.hasExistingKey;
  const [choices, setChoices] = useState<Choice[] | null>(null);
  const [provider, setProvider] = useState('');
  const [defaultUnavailable, setDefaultUnavailable] = useState(false);
  const [editedContent, setEditedContent] = useState<string | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [context, setContext] = useState<AiCommentContext>(props.mode === 'comment' ? props.initialContext : 'slack');
  const [result, setResult] = useState<{ text: string; approved: Review } | null>(null);
  const active = useRef(false);
  const kindLabel = tr(props.mode === 'config' && props.kind === 'flag' ? 'assistant:featureFlag' : 'assistant:configuration');
  const choice = choices?.find((option) => option.id === provider);
  const prefilled = props.mode === 'comment' ? props.draft : [props.title.trim(), props.description.trim()].filter(Boolean).join('\n\n');
  const content = editedContent ?? prefilled.slice(0, aiConfigContentLimit);
  const showEditor = !review && !result;

  useEffect(() => {
    let current = true;
    active.current = true;
    configuredTaskChoices(props.mode === 'config' ? 'config-name' : 'comment-review').then(({ choices: items, selected, unavailable }) => {
      if (!current) return;
      setChoices(items);
      setProvider(selected);
      setDefaultUnavailable(unavailable);
    }).catch(() => { if (current) setError('aiProvider:loadError'); });
    return () => { current = false; active.current = false; };
  }, []);

  async function confirm(approved: Review) {
    if (hasExistingKey) return;
    setPending(true);
    setReview(null);
    setError('');
    try {
      let generated: { name?: string; text?: string; error?: string };
      if (isExtension) {
        const key = await approvedExtensionProvider(approved);
        if (!active.current) return;
        generated = props.mode === 'config'
          ? await suggestAiConfigName(approved.id, key, approved.model, props.kind, approved.content)
          : await reviewAiComment(approved.id, key, approved.model, approved.context, approved.content);
      } else {
        const payload = { provider: approved.id, model: approved.model, configuredModel: approved.configuredModel, content: approved.content };
        generated = props.mode === 'config'
          ? await api('ai-provider/config-name', { ...payload, kind: props.kind })
          : await api('ai-provider/comment-review', { ...payload, context: approved.context });
      }
      if (!active.current) return;
      const text = props.mode === 'config' ? generated.name : generated.text;
      if (generated.error || !text) setError(generated.error || 'aiProvider:noReview');
      else setResult({ text, approved });
    } catch (reason) {
      if (active.current) setError(reason instanceof Error && reason.message.startsWith('aiProvider:')
        ? reason.message : 'aiProvider:unreachable');
    } finally {
      if (active.current) setPending(false);
    }
  }

  function preview() {
    if (!choice) return;
    setResult(null);
    setError('');
    setEditedContent(content);
    const masked = redactAiHostnames(content);
    setReview({ ...choice, context, content: masked.slice(0, aiConfigContentLimit), hostsRedacted: masked !== content });
  }

  const configFooter = props.mode === 'config' ? <>
    {review ? <>
      <button type="button" onClick={() => setReview(null)}>{tr('aiProvider:backToContent')}</button>
      <button type="button" className="button button-primary" disabled={hasExistingKey} onClick={() => void confirm(review)}>{tr('aiProvider:approveSend')}</button>
    </> : result ? <>
      <button type="button" onClick={() => setResult(null)}>{tr('aiProvider:editGenerationInput')}</button>
      <button type="button" className="button button-primary" disabled={hasExistingKey} onClick={() => apply(result.text)}>{tr('aiProvider:applyName')}</button>
    </> : <>
      <button type="button" onClick={close}>{tr('common:cancel')}</button>
      <button type="button" className="button button-primary" disabled={hasExistingKey || !choice || !content.trim() || pending} onClick={preview}>{tr(pending ? 'aiProvider:working' : 'aiProvider:previewSend')}</button>
    </>}
  </> : undefined;

  return <Modal title={tr(props.mode === 'config' ? 'aiProvider:createFromAi' : 'aiProvider:reviewEnglish')} close={close} footer={configFooter}>
    <div className={'assistant-ai-dialog' + (props.mode === 'config' ? ' assistant-ai-name-dialog' : '')}>
      {props.mode === 'config' && <p className="assistant-ai-step" role="status">{tr(result ? 'aiProvider:generationStepResult' : review || pending ? 'aiProvider:generationStepPreview' : 'aiProvider:generationStepInput')}</p>}
      {showEditor && <p>{tr(props.mode === 'config' ? 'aiProvider:prefilledContent' : 'aiProvider:reviewEnglishIntro')}</p>}
      {hasExistingKey && <p role="status">{tr('aiProvider:existingConfigKey')}</p>}
      {!choices && !error && <p role="status">{tr('aiProvider:loading')}</p>}
      {choices?.length === 0 && <p>{tr('aiProvider:configureFirst')}</p>}
      {defaultUnavailable && <p className="warn" role="status">{tr('aiProvider:defaultUnavailable')}</p>}
      {showEditor && choices && choices.length > 0 && <label>{tr('aiProvider:title')}
        <select value={provider} disabled={!!review || pending}
          onChange={(event) => { setProvider(event.target.value); setDefaultUnavailable(false); setResult(null); setError(''); }}>
          <option value="" disabled>{tr('aiProvider:chooseProvider')}</option>
          {choices.map(({ id, model }) => <option key={id} value={id}>{labels[id]}: {model}</option>)}
        </select>
      </label>}
      {showEditor && props.mode === 'comment' && <label>{tr('aiProvider:writingContext')}
        <select value={context} disabled={!!review || pending}
          onChange={(event) => { setContext(event.target.value as AiCommentContext); setResult(null); setError(''); }}>
          {commentContexts.map((item) => <option key={item} value={item}>{tr(`aiProvider:commentContext_${item}`)}</option>)}
        </select>
      </label>}
      {showEditor && <label className={props.mode === 'config' ? 'assistant-ai-source' : undefined}>{tr('aiProvider:contentLabel')}
        <textarea rows={props.mode === 'config' ? 9 : 4} value={content} maxLength={aiConfigContentLimit} disabled={!!review || pending}
          onChange={(event) => { setEditedContent(event.target.value); setResult(null); setError(''); }} />
        {props.mode === 'config' && <span className="assistant-ai-source-count">{content.length.toLocaleString()} / {aiConfigContentLimit.toLocaleString()}</span>}
      </label>}
      {showEditor && editedContent === null && prefilled.length > aiConfigContentLimit &&
        <p className="muted" role="status">{tr('aiProvider:prefillTruncated')}</p>}
      {review ? <section className="ai-provider-confirm">
        <p>{tr(props.mode === 'config' ? 'aiProvider:generationDisclosure' : 'aiProvider:reviewEnglishDisclosure')}</p>
        <dl>
          <dt>{tr('aiProvider:destination')}</dt><dd><CopyableCode>{aiProviderOrigins[review.id]}</CopyableCode></dd>
          <dt>{tr('aiProvider:modelLabel')}</dt><dd><CopyableCode>{review.model}</CopyableCode></dd>
          {props.mode === 'config'
            ? <><dt>{tr('assistant:configType')}</dt><dd>{kindLabel}</dd></>
            : <><dt>{tr('aiProvider:writingContext')}</dt><dd>{tr(`aiProvider:commentContext_${review.context}`)}</dd></>}
        </dl>
        {props.mode === 'config' ? <label className="assistant-ai-source">{tr('aiProvider:contentLabel')}<CopyableTextarea rows={9} value={review.content} /></label> : <pre>{review.content}</pre>}
        {review.hostsRedacted && <p className="muted">{tr('aiProvider:hostnamesRedacted')}</p>}
        {props.mode !== 'config' && <div className="ai-provider-actions">
          <button type="button" className="button button-primary" disabled={hasExistingKey} onClick={() => void confirm(review)}>{tr('aiProvider:approveSend')}</button>
          <button type="button" onClick={() => setReview(null)}>{tr('common:cancel')}</button>
        </div>}
      </section> : showEditor && props.mode !== 'config' && <div className="ai-provider-actions">
        <button type="button" disabled={hasExistingKey || !choice || !content.trim() || pending}
          onClick={preview}>{tr('aiProvider:previewSend')}</button>
      </div>}
      {pending && <p role="status">{tr('aiProvider:working')}</p>}
      {error && <p className="warn" role="alert">{tr(error)}</p>}
      {result && (props.mode === 'config' ? <section className="assistant-ai-result">
        <p>{tr('assistant:featureName')}</p>
        <CopyableCode block className="assistant-key-block">{result.text}</CopyableCode>
        <p className="muted">{tr('aiProvider:nameResultHint')}</p>
        <details className="assistant-ai-submitted"><summary>{tr('aiProvider:submittedContent')}</summary><CopyableTextarea rows={6} value={result.approved.content} /></details>
      </section> : <section className="assistant-ai-result assistant-ai-comment-result">
        <label>{tr('aiProvider:reviewedInput')}<CopyableTextarea rows={4} value={result.approved.content} /></label>
        <label>{tr('aiProvider:reviewedOutput')}<CopyableTextarea rows={5} value={result.text} /></label>
        {(result.approved.hostsRedacted || result.text.includes('[HOST]')) && <p className="muted">{tr('aiProvider:restoreHostnames')}</p>}
        <div className="ai-provider-actions">
          <button type="button" className="button button-primary" onClick={() => apply(result.text)}>{tr('aiProvider:applyReview')}</button>
          <CopyText text={result.text} />
          <button type="button" onClick={() => setResult(null)}>{tr('aiProvider:editReviewDraft')}</button>
        </div>
      </section>)}
    </div>
  </Modal>;
}
