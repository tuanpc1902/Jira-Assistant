import { CopyableCode } from './CopyableText';
import { useEffect, useId, useState } from 'react';
import { Info, Sparkles, Sun, Terminal } from 'lucide-react';
import { isExtension } from './browserJira';
import { tr } from './i18n';
import { api } from './model';
import { ExtensionAiProviderCard } from './ExtensionAiProviderSettings';
import { AiProviderTestConsent } from './AiProviderTestConsent';
import { AiProviderModelPicker, type AiModelList } from './AiProviderModelPicker';
import { Modal } from './uiPrimitives';

const providers = [
  { id: 'gemini', label: 'Gemini', icon: Sparkles, key: 'GEMINI_API_KEY', model: 'GEMINI_MODEL' },
  { id: 'claude', label: 'Claude', icon: Sun, key: 'ANTHROPIC_API_KEY', model: 'ANTHROPIC_MODEL' },
  { id: 'codex', label: 'Codex', icon: Terminal, key: 'OPENAI_API_KEY', model: 'CODEX_MODEL' },
] as const;
type Provider = typeof providers[number]['id'];
type Status = { id: Provider; configured: boolean; model: string; hasKey: boolean; issue?: string };

export function AiProviderModal({ close }: { close: () => void }) {
  const scopeId = useId();
  const [showScope, setShowScope] = useState(false);
  return <Modal title={tr('aiProvider:title')} close={close} titleAction={
    <button type="button" className="icon ai-provider-info" aria-label={tr('aiProvider:scopeLabel')}
      title={tr('aiProvider:scopeLabel')} aria-expanded={showScope} aria-controls={scopeId}
      onClick={() => setShowScope(!showScope)}><Info aria-hidden="true" /></button>
  }>
    <p id={scopeId} hidden={!showScope} className="ai-provider-scope">{tr('aiProvider:scope')}</p>
    <AiProviderSettings />
  </Modal>;
}

export function AiProviderSettings() {
  const uid = useId();
  const [selected, select] = useState<Provider>('gemini');
  const [status, setStatus] = useState<Status[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, retry] = useState(0);
  const [testing, setTesting] = useState<Provider | null>(null);
  const [results, setResults] = useState<Partial<Record<Provider, string>>>({});
  const [models, setModels] = useState<Partial<Record<Provider, AiModelList>>>({});
  const [modelChoices, setModelChoices] = useState<Partial<Record<Provider, string>>>({});

  useEffect(() => {
    if (isExtension) return;
    let active = true;
    api<Status[]>('ai-provider/status').then(
      (items) => { if (active) setStatus(items); },
      () => { if (active) setLoadError(true); },
    );
    return () => { active = false; };
  }, [attempt]);

  async function request(provider: Provider, model?: string) {
    setTesting(provider);
    let result = '';
    try {
      if (model === undefined) {
        const list = await api<AiModelList>('ai-provider/models', { provider });
        setModels((current) => ({ ...current, [provider]: list }));
      } else {
        await api('ai-provider/test', { provider, model });
        result = 'aiProvider:verified';
      }
    } catch (error) {
      result = error instanceof Error && error.message.startsWith('aiProvider:')
        ? error.message : 'aiProvider:unreachable';
    } finally {
      setResults((current) => ({ ...current, [provider]: result }));
      setTesting(null);
    }
  }

  return (
    <div className="ai-provider-settings">
      <div className="ai-provider-tabs" role="tablist" aria-label={tr('aiProvider:title')}>
        {providers.map(({ id, label, icon: Icon }, index) => <button key={id} type="button" role="tab"
          id={`${uid}-tab-${id}`} aria-controls={`${uid}-panel-${id}`} aria-selected={selected === id}
          tabIndex={selected === id ? 0 : -1} onClick={() => select(id)}
          onKeyDown={(event) => {
            const count = providers.length;
            const next = { ArrowLeft: (index + count - 1) % count, ArrowRight: (index + 1) % count, Home: 0, End: count - 1 }[event.key];
            if (next === undefined) return;
            event.preventDefault();
            select(providers[next].id);
            event.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus();
          }}><Icon aria-hidden="true" /><span>{label}</span></button>)}
      </div>
      <p className="muted">{tr(isExtension ? 'aiProvider:extensionIntro' : 'aiProvider:intro')}</p>
      {!isExtension && loadError && <div>
        <p role="alert">{tr('aiProvider:loadError')}</p>
        <button type="button" onClick={() => { setLoadError(false); retry(attempt + 1); }}>{tr('aiProvider:retry')}</button>
      </div>}
      {!isExtension && !status && !loadError && <p role="status">{tr('aiProvider:loading')}</p>}
      {providers.map(({ id, key, model }) => {
        const entry = status?.find((item) => item.id === id);
        const result = results[id];
        const choices = models[id];
        const modelForTest = modelChoices[id] ?? entry?.model ?? '';
        return <div key={id} role="tabpanel" id={`${uid}-panel-${id}`} aria-labelledby={`${uid}-tab-${id}`} hidden={selected !== id}>
        {id === 'codex' && <p className="ai-provider-mode muted">{tr('aiProvider:codexMode')}</p>}
        {isExtension ? <ExtensionAiProviderCard id={id} active={selected === id} /> : <section className="ai-provider-card">
          <div>
            <h3>{tr('aiProvider:connectionSettings')}</h3>
            <dl className="ai-provider-summary">
              <div><dt>{tr('aiProvider:savedModel')}</dt><dd>{entry?.model || tr(entry ? 'aiProvider:modelNotSet' : 'aiProvider:unknown')}</dd></div>
              <div><dt>{tr('aiProvider:keyLabel')}</dt><dd>{tr(!entry ? 'aiProvider:unknown' : entry.hasKey ? 'aiProvider:keyOnServer' : 'aiProvider:keyMissing')}</dd></div>
            </dl>
            {entry?.issue && <p className="warn" role="status">{tr(entry.issue)}</p>}
            <small><CopyableCode>{key}</CopyableCode> · <CopyableCode>{model}</CopyableCode></small>
          </div>
          {choices && <AiProviderModelPicker list={choices} model={modelForTest} disabled={testing !== null}
            onChange={(value) => {
              setModelChoices((current) => ({ ...current, [id]: value }));
              setResults((current) => ({ ...current, [id]: '' }));
            }} />}
          {choices && <p className="muted">{tr('aiProvider:webChoiceTemporary')}</p>}
          {selected === id && <AiProviderTestConsent key={modelForTest} id={id} model={modelForTest}
            disabled={!(modelChoices[id] ? entry?.hasKey : entry?.configured) || testing !== null} busy={testing === id}
            onConfirm={() => void request(id, modelForTest)}
            list={{ disabled: !entry?.hasKey || testing !== null, onConfirm: () => void request(id) }} />}
          {result && <p className={result === 'aiProvider:verified' ? '' : 'warn'} role="status">{tr(result)}</p>}
        </section>}
        </div>;
      })}
    </div>
  );
}
