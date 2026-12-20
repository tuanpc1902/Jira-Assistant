import { CopyableCode, CopyableTextarea } from './CopyableText';
import { useEffect, useRef, useState } from 'react';
import { aiConfigContentLimit, suggestAiConfigName, type AiConfigKind } from '../shared/aiConfigName';
import { reviewAiComment, type AiCommentContext } from '../shared/aiCommentReview';
import { redactAiHostnames } from '../shared/aiContentPrivacy';
import { aiProviderOrigins } from '../shared/aiProviderProbe';
import { aiProviderLabels as labels, approvedExtensionProvider, configuredChoices, type Choice } from './aiProviderClient';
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
  const showEditor = props.mode === 'config' || (!review && !result);

  useEffect(() => {
    let current = true;
    active.current = true;
    configuredChoices().then((items) => {
      if (!current) return;
      setChoices(items);
      setProvider(items[0]?.id ?? '');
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
        const payload = { provider: approved.id, model: approved.model, content: approved.content };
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

  return <Modal title={tr(props.mode === 'config' ? 'aiProvider:createFromAi' : 'aiProvider:reviewEnglish')} close={close}>
    <div className="assistant-ai-dialog">
      {showEditor && <p>{tr(props.mode === 'config' ? 'aiProvider:prefilledContent' : 'aiProvider:reviewEnglishIntro')}</p>}
      {hasExistingKey && <p role="status">{tr('aiProvider:existingConfigKey')}</p>}
      {!choices && !error && <p role="status">{tr('aiProvider:loading')}</p>}
      {choices?.length === 0 && <p>{tr('aiProvider:configureFirst')}</p>}
      {showEditor && choices && choices.length > 0 && <label>{tr('aiProvider:title')}
        <select value={provider} disabled={!!review || pending}
          onChange={(event) => { setProvider(event.target.value); setResult(null); setError(''); }}>
          {choices.map(({ id, model }) => <option key={id} value={id}>{labels[id]}: {model}</option>)}
        </select>
      </label>}
      {showEditor && props.mode === 'comment' && <label>{tr('aiProvider:writingContext')}
        <select value={context} disabled={!!review || pending}
          onChange={(event) => { setContext(event.target.value as AiCommentContext); setResult(null); setError(''); }}>
          {commentContexts.map((item) => <option key={item} value={item}>{tr(`aiProvider:commentContext_${item}`)}</option>)}
        </select>
      </label>}
      {showEditor && <label>{tr('aiProvider:contentLabel')}
        <textarea rows={4} value={content} maxLength={aiConfigContentLimit} disabled={!!review || pending}
          onChange={(event) => { setEditedContent(event.target.value); setResult(null); setError(''); }} />
      </label>}
      {editedContent === null && prefilled.length > aiConfigContentLimit &&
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
        <pre>{review.content}</pre>
        {review.hostsRedacted && <p className="muted">{tr('aiProvider:hostnamesRedacted')}</p>}
        <div className="ai-provider-actions">
          <button type="button" className="button button-primary" disabled={hasExistingKey} onClick={() => void confirm(review)}>{tr('aiProvider:approveSend')}</button>
          <button type="button" onClick={() => setReview(null)}>{tr('common:cancel')}</button>
        </div>
      </section> : showEditor && <div className="ai-provider-actions">
        <button type="button" disabled={hasExistingKey || !choice || !content.trim() || pending}
          onClick={() => {
            if (!choice) return;
            setResult(null);
            setError('');
            setEditedContent(content);
            const masked = redactAiHostnames(content);
            setReview({ ...choice, context, content: masked.slice(0, aiConfigContentLimit), hostsRedacted: masked !== content });
          }}>{tr('aiProvider:previewSend')}</button>
      </div>}
      {pending && <p role="status">{tr('aiProvider:working')}</p>}
      {error && <p className="warn" role="alert">{tr(error)}</p>}
      {result && (props.mode === 'config' ? <section className="assistant-ai-result">
        <p>{tr('assistant:featureName')}</p>
        <CopyableCode block className="assistant-key-block">{result.text}</CopyableCode>
        <button type="button" className="button button-primary" disabled={hasExistingKey} onClick={() => apply(result.text)}>{tr('aiProvider:applyName')}</button>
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
