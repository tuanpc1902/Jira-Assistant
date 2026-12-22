import { CopyableCode, CopyableTextarea } from './CopyableText';
import { useEffect, useRef, useState } from 'react';
import { aiConfigContentLimit, suggestAiConfigName, type AiConfigKind } from '../shared/aiConfigName';
import { redactAiHostnames } from '../shared/aiContentPrivacy';
import { aiProviderOrigins } from '../shared/aiProviderProbe';
import { aiProviderLabels as labels, approvedExtensionProvider, configuredTaskChoices, type Choice } from './aiProviderClient';
import { isExtension } from './browserJira';
import { tr } from './i18n';
import { api } from './model';
import { Modal } from './uiPrimitives';

type Review = Choice & { content: string; hostsRedacted: boolean };
type ConfigFields = { kind: AiConfigKind; title: string; description: string; hasExistingKey: boolean };
type DialogActions = { close: () => void; apply: (text: string) => void };

export function AssistantAiNameDialog({ kind, title, description, hasExistingKey, close, apply }: ConfigFields & DialogActions) {
  const [choices, setChoices] = useState<Choice[] | null>(null);
  const [provider, setProvider] = useState('');
  const [defaultUnavailable, setDefaultUnavailable] = useState(false);
  const [editedContent, setEditedContent] = useState<string | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ text: string; approved: Review } | null>(null);
  const active = useRef(false);
  const kindLabel = tr(kind === 'flag' ? 'assistant:featureFlag' : 'assistant:configuration');
  const choice = choices?.find((option) => option.id === provider);
  const prefilled = [title.trim(), description.trim()].filter(Boolean).join('\n\n');
  const content = editedContent ?? prefilled.slice(0, aiConfigContentLimit);
  const showEditor = !review && !result;

  useEffect(() => {
    let current = true;
    active.current = true;
    configuredTaskChoices('config-name').then(({ choices: items, selected, unavailable }) => {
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
      let generated: { name?: string; error?: string };
      if (isExtension) {
        const key = await approvedExtensionProvider(approved);
        if (!active.current) return;
        generated = await suggestAiConfigName(approved.id, key, approved.model, kind, approved.content);
      } else {
        const payload = { provider: approved.id, model: approved.model, configuredModel: approved.configuredModel, content: approved.content };
        generated = await api('ai-provider/config-name', { ...payload, kind });
      }
      if (!active.current) return;
      const text = generated.name;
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
    setReview({ ...choice, content: masked.slice(0, aiConfigContentLimit), hostsRedacted: masked !== content });
  }

  const footer = <>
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
  </>;

  return <Modal title={tr('aiProvider:createFromAi')} close={close} footer={footer}>
    <div className="assistant-ai-dialog assistant-ai-name-dialog">
      <p className="assistant-ai-step" role="status">{tr(result ? 'aiProvider:generationStepResult' : review || pending ? 'aiProvider:generationStepPreview' : 'aiProvider:generationStepInput')}</p>
      {showEditor && <p>{tr('aiProvider:prefilledContent')}</p>}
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
      {showEditor && <label className="assistant-ai-source">{tr('aiProvider:contentLabel')}
        <textarea rows={9} value={content} maxLength={aiConfigContentLimit} disabled={!!review || pending}
          onChange={(event) => { setEditedContent(event.target.value); setResult(null); setError(''); }} />
        <span className="assistant-ai-source-count">{content.length.toLocaleString()} / {aiConfigContentLimit.toLocaleString()}</span>
      </label>}
      {showEditor && editedContent === null && prefilled.length > aiConfigContentLimit &&
        <p className="muted" role="status">{tr('aiProvider:prefillTruncated')}</p>}
      {review && <section className="ai-provider-confirm">
        <p>{tr('aiProvider:generationDisclosure')}</p>
        <dl>
          <dt>{tr('aiProvider:destination')}</dt><dd><CopyableCode>{aiProviderOrigins[review.id]}</CopyableCode></dd>
          <dt>{tr('aiProvider:modelLabel')}</dt><dd><CopyableCode>{review.model}</CopyableCode></dd>
          <dt>{tr('assistant:configType')}</dt><dd>{kindLabel}</dd>
        </dl>
        <label className="assistant-ai-source">{tr('aiProvider:contentLabel')}<CopyableTextarea rows={9} value={review.content} /></label>
        {review.hostsRedacted && <p className="muted">{tr('aiProvider:hostnamesRedacted')}</p>}
      </section>}
      {pending && <p role="status">{tr('aiProvider:working')}</p>}
      {error && <p className="warn" role="alert">{tr(error)}</p>}
      {result && <section className="assistant-ai-result">
        <p>{tr('assistant:featureName')}</p>
        <CopyableCode block className="assistant-key-block">{result.text}</CopyableCode>
        <p className="muted">{tr('aiProvider:nameResultHint')}</p>
        <details className="assistant-ai-submitted"><summary>{tr('aiProvider:submittedContent')}</summary><CopyableTextarea rows={6} value={result.approved.content} /></details>
      </section>}
    </div>
  </Modal>;
}
