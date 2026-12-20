import { useEffect, useRef, useState } from 'react';
import { aiConfigContentLimit, suggestAiConfigName, type AiConfigKind } from '../shared/aiConfigName';
import { redactAiHostnames } from '../shared/aiContentPrivacy';
import { aiModelError, aiProviderOrigins, type AiProvider } from '../shared/aiProviderProbe';
import { isExtension } from './browserJira';
import { tr } from './i18n';
import { api } from './model';
import { Modal } from './uiPrimitives';

const labels = { gemini: 'Gemini', claude: 'Claude', codex: 'Codex (OpenAI API)' };
const providerIds = Object.keys(labels) as AiProvider[];
type Choice = { id: AiProvider; model: string };
type Review = Choice & { content: string; hostsRedacted: boolean };

async function configuredChoices(): Promise<Choice[]> {
  if (!isExtension) {
    const status = await api<(Choice & { configured: boolean })[]>('ai-provider/status');
    return status.filter((entry) => entry.configured && providerIds.includes(entry.id));
  }
  const storage = globalThis.chrome?.storage;
  if (!storage?.local || !storage.session) throw new Error('aiProvider:storageUnavailable');
  const keys = providerIds.map((id) => 'ja-ai-provider:' + id);
  const [models, secrets] = await Promise.all([storage.local.get(keys), storage.session.get(keys)]);
  return providerIds.flatMap((id, index) => {
    const model = models[keys[index]];
    const key = secrets[keys[index]];
    return typeof model === 'string' && !aiModelError(id, model) && typeof key === 'string' && key ? [{ id, model }] : [];
  });
}

export function AssistantAiNameDialog({ kind, title, description, hasExistingKey, close, apply }: {
  kind: AiConfigKind;
  title: string;
  description: string;
  hasExistingKey: boolean;
  close: () => void;
  apply: (name: string) => void;
}) {
  const [choices, setChoices] = useState<Choice[] | null>(null);
  const [provider, setProvider] = useState('');
  const [editedContent, setEditedContent] = useState<string | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const active = useRef(false);
  const kindLabel = tr(kind === 'flag' ? 'assistant:featureFlag' : 'assistant:configuration');
  const choice = choices?.find((option) => option.id === provider);
  const prefilled = [title.trim(), description.trim()].filter(Boolean).join('\n\n');
  const content = editedContent ?? prefilled.slice(0, aiConfigContentLimit);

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
      let result: { name?: string; error?: string };
      if (isExtension) {
        const granted = await chrome.permissions.request({ origins: [aiProviderOrigins[approved.id] + '/*'] });
        if (!active.current) return;
        if (!granted) throw new Error('aiProvider:permissionDenied');
        const storageKey = 'ja-ai-provider:' + approved.id;
        const storage = chrome.storage;
        const [local, session] = await Promise.all([storage.local.get(storageKey), storage.session.get(storageKey)]);
        if (!active.current) return;
        const key = session[storageKey];
        if (local[storageKey] !== approved.model || typeof key !== 'string' || !key) {
          throw new Error('aiProvider:configChanged');
        }
        result = await suggestAiConfigName(approved.id, key, approved.model, kind, approved.content);
      } else {
        result = await api('ai-provider/config-name', { provider: approved.id, model: approved.model, kind, content: approved.content });
      }
      if (!active.current) return;
      if (result.error) setError(result.error);
      else setName(result.name || '');
    } catch (reason) {
      if (active.current) setError(reason instanceof Error && reason.message.startsWith('aiProvider:')
        ? reason.message : 'aiProvider:unreachable');
    } finally {
      if (active.current) setPending(false);
    }
  }

  return <Modal title={tr('aiProvider:createFromAi')} close={close}>
    <div className="assistant-ai-dialog">
      <p>{tr('aiProvider:prefilledContent')}</p>
      {hasExistingKey && <p role="status">{tr('aiProvider:existingConfigKey')}</p>}
      {!choices && !error && <p role="status">{tr('aiProvider:loading')}</p>}
      {choices?.length === 0 && <p>{tr('aiProvider:configureFirst')}</p>}
      {choices && choices.length > 0 && <label>{tr('aiProvider:title')}
        <select value={provider} disabled={!!review || pending}
          onChange={(event) => { setProvider(event.target.value); setName(''); setError(''); }}>
          {choices.map(({ id, model }) => <option key={id} value={id}>{labels[id]}: {model}</option>)}
        </select>
      </label>}
      <label>{tr('aiProvider:contentLabel')}
        <textarea rows={4} value={content} maxLength={aiConfigContentLimit} disabled={!!review || pending}
          onChange={(event) => { setEditedContent(event.target.value); setName(''); setError(''); }} />
      </label>
      {editedContent === null && prefilled.length > aiConfigContentLimit &&
        <p className="muted" role="status">{tr('aiProvider:prefillTruncated')}</p>}
      {review ? <section className="ai-provider-confirm">
        <p>{tr('aiProvider:generationDisclosure')}</p>
        <dl>
          <dt>{tr('aiProvider:destination')}</dt><dd><code>{aiProviderOrigins[review.id]}</code></dd>
          <dt>{tr('aiProvider:modelLabel')}</dt><dd><code>{review.model}</code></dd>
          <dt>{tr('assistant:configType')}</dt><dd>{kindLabel}</dd>
        </dl>
        <pre>{review.content}</pre>
        {review.hostsRedacted && <p className="muted">{tr('aiProvider:hostnamesRedacted')}</p>}
        <div className="ai-provider-actions">
          <button type="button" className="button button-primary" disabled={hasExistingKey} onClick={() => void confirm(review)}>{tr('aiProvider:approveSend')}</button>
          <button type="button" onClick={() => setReview(null)}>{tr('common:cancel')}</button>
        </div>
      </section> : <div className="ai-provider-actions">
        <button type="button" disabled={hasExistingKey || !choice || !content.trim() || pending}
          onClick={() => {
            if (!choice) return;
            setName('');
            setError('');
            setEditedContent(content);
            const masked = redactAiHostnames(content);
            setReview({ ...choice, content: masked.slice(0, aiConfigContentLimit), hostsRedacted: masked !== content });
          }}>{tr('aiProvider:previewSend')}</button>
      </div>}
      {pending && <p role="status">{tr('aiProvider:working')}</p>}
      {error && <p className="warn" role="alert">{tr(error)}</p>}
      {name && <section className="assistant-ai-result">
        <p>{tr('assistant:featureName')}</p>
        <code className="assistant-key-block">{name}</code>
        <button type="button" className="button button-primary" disabled={hasExistingKey} onClick={() => apply(name)}>{tr('aiProvider:applyName')}</button>
      </section>}
    </div>
  </Modal>;
}
