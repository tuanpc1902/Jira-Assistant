import { useEffect, useId, useRef, useState } from 'react';
import { aiKeyError, aiModelError, aiProviderOrigins, listAiModels, probeAiModel, type AiProvider } from '../shared/aiProviderProbe';
import { tr } from './i18n';
import { AiProviderTestConsent } from './AiProviderTestConsent';
import { AiProviderModelPicker, type AiModelList } from './AiProviderModelPicker';
import { AiProviderStatus, type AiProviderCheck } from './AiProviderStatus';
import { notifyAiProviderChange } from './aiProviderClient';

export function ExtensionAiProviderCard({ id, active }: { id: AiProvider; active: boolean }) {
  const storageKey = `ja-ai-provider:${id}`;
  const fieldId = useId();
  const [model, setModel] = useState('');
  const [savedModel, setSavedModel] = useState('');
  const [key, setKey] = useState('');
  const [hasKey, setHasKey] = useState(false);
  const [loading, setLoading] = useState(true);
  const [storageReady, setStorageReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  const [validation, setValidation] = useState<'save' | 'test' | 'list' | null>(null);
  const [models, setModels] = useState<AiModelList | null>(null);
  const [check, setCheck] = useState<AiProviderCheck | null>(null);
  const [credentialRevision, setCredentialRevision] = useState(0);
  const revision = useRef(0);
  const mounted = useRef(false);
  const running = useRef(false);
  const modelId = model.trim();
  const typedKey = key.trim();
  const modelError = validation && validation !== 'list' ? aiModelError(id, modelId) : undefined;
  const keyError = validation ? validateKey(validation) : undefined;

  function edited() { revision.current++; setCheck(null); setResult(''); setCredentialRevision(current => current + 1); }

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  useEffect(() => {
    const storage = globalThis.chrome?.storage;
    if (!storage?.onChanged) return;
    const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      const change = changes[storageKey];
      if (!change || (area !== 'local' && area !== 'session')) return;
      edited(); setModels(null);
      if (area === 'local') {
        const value = typeof change.newValue === 'string' ? change.newValue : '';
        setSavedModel(value);
        setModel(current => current === change.oldValue ? value : current);
      } else setHasKey(typeof change.newValue === 'string' && !!change.newValue);
      notifyAiProviderChange();
    };
    storage.onChanged.addListener(changed);
    return () => storage.onChanged.removeListener(changed);
  }, [storageKey]);

  function validateKey(action: 'save' | 'test' | 'list') {
    if (typedKey) return aiKeyError(typedKey);
    if (action !== 'save' && !hasKey) return 'aiProvider:keyRequired';
  }

  function validate(action: 'save' | 'test' | 'list') {
    setResult('');
    setValidation(action);
    return (action === 'list' || !aiModelError(id, modelId)) && !validateKey(action);
  }

  useEffect(() => {
    let active = true;
    const storage = globalThis.chrome?.storage;
    if (!storage?.local || !storage.session) {
      setStorageReady(false);
      setResult('aiProvider:storageUnavailable');
      setLoading(false);
      return;
    }
    Promise.resolve()
      .then(() => Promise.all([storage.local.get(storageKey), storage.session.get(storageKey)]))
      .then(([local, session]) => {
        if (!active) return;
        if (typeof local[storageKey] === 'string') {
          setModel(local[storageKey]);
          setSavedModel(local[storageKey]);
        }
        setHasKey(typeof session[storageKey] === 'string' && Boolean(session[storageKey]));
        setStorageReady(true);
      })
      .catch(() => { if (active) setResult('aiProvider:storageError'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [storageKey]);

  async function run(action: 'save' | 'test' | 'list' | 'clear') {
    if (running.current) return;
    const storage = globalThis.chrome?.storage;
    if (!storage?.local || !storage.session) {
      setStorageReady(false);
      setResult('aiProvider:storageUnavailable');
      return;
    }
    if (action !== 'clear' && !validate(action)) return;
    running.current = true;
    const currentRevision = revision.current;
    setBusy(true);
    setResult('');
    try {
      if (action === 'clear') {
        await storage.session.remove(storageKey);
        if (mounted.current) {
          setKey(''); setHasKey(false); setModels(null); setValidation(null);
          setResult('aiProvider:keyCleared'); setCheck(null);
        }
        notifyAiProviderChange();
        return;
      }
      if (action === 'save') {
        await storage.local.set({ [storageKey]: modelId });
        if (typedKey) {
          await storage.session.set({ [storageKey]: typedKey });
          if (mounted.current) { setHasKey(true); setKey(''); }
        }
        if (mounted.current) {
          setModel(modelId); setSavedModel(modelId); setValidation(null);
          setResult('aiProvider:saved'); setCheck(null);
        }
        notifyAiProviderChange();
        return;
      }

      // Request only the selected host, directly from the button gesture.
      const granted = await chrome.permissions.request({ origins: [aiProviderOrigins[id] + '/*'] });
      if (!mounted.current) return;
      if (!granted) {
        setResult('aiProvider:permissionDenied');
        return;
      }
      const saved = typedKey ? undefined : (await storage.session.get(storageKey))[storageKey];
      if (!mounted.current) return;
      const credential = typedKey || (typeof saved === 'string' ? saved : '');
      if (!credential) {
        setHasKey(false);
        setResult('aiProvider:notConfigured');
        return;
      }
      if (action === 'list') {
        const listed = await listAiModels(id, credential);
        if (!mounted.current) return;
        if (revision.current !== currentRevision) { setResult('aiProvider:configChanged'); return; }
        if (typeof listed === 'string') setResult(listed);
        else setModels(listed);
      } else {
        setCheck(null);
        const failure = await probeAiModel(id, credential, modelId);
        if (!mounted.current) return;
        if (revision.current !== currentRevision) { setResult('aiProvider:configChanged'); return; }
        setResult(failure || 'aiProvider:verified');
        if (!failure) setCheck({ model: modelId, at: Date.now() });
      }
    } catch {
      if (mounted.current) setResult(action === 'test' || action === 'list' ? 'aiProvider:unreachable' : 'aiProvider:storageError');
    } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  const disabled = loading || busy || !storageReady;
  return <section className="ai-provider-card ai-provider-editor">
    <AiProviderStatus dirty={modelId !== savedModel || !!typedKey} unknown={loading || !storageReady} configured={storageReady && hasKey && !aiModelError(id, savedModel)} check={check} />
    <h3>{tr('aiProvider:connectionSettings')}</h3>
    <dl className="ai-provider-summary">
      <div><dt>{tr('aiProvider:savedModel')}</dt><dd>{savedModel || tr('aiProvider:modelNotSet')}</dd></div>
      <div><dt>{tr('aiProvider:keyLabel')}</dt><dd>{tr(!storageReady ? 'aiProvider:unknown' : hasKey ? 'aiProvider:keyStored' : 'aiProvider:keyMissing')}</dd></div>
    </dl>
    <div className="ai-provider-fields">
      <label>{tr('aiProvider:modelLabel')}
        <input value={model} maxLength={167} autoComplete="off" spellCheck={false} disabled={disabled}
          aria-invalid={!!modelError} aria-describedby={modelError ? `${fieldId}-model` : undefined}
          onChange={(event) => { edited(); setModel(event.target.value); }} />
        {modelError && <small id={`${fieldId}-model`} className="warn" role="alert">{tr(modelError)}</small>}
      </label>
      <label>{tr('aiProvider:keyLabel')}
        <input type="password" value={key} maxLength={2048} autoComplete="off" spellCheck={false} disabled={disabled}
          placeholder={hasKey ? tr('aiProvider:keyStored') : undefined}
          aria-invalid={!!keyError} aria-describedby={keyError ? `${fieldId}-key` : undefined}
          onChange={(event) => { edited(); setKey(event.target.value); setModels(null); }} />
        {keyError && <small id={`${fieldId}-key`} className="warn" role="alert">{tr(keyError)}</small>}
      </label>
    </div>
    {models && <AiProviderModelPicker list={models} model={model} disabled={disabled}
      onChange={(value) => { edited(); setModel(value); setValidation(null); }} />}
    {active && <div className="ai-provider-footer">
      <AiProviderTestConsent key={`${model}:${credentialRevision}`} id={id} model={model}
        disabled={disabled} busy={busy} beforeReview={() => validate('test')}
        onConfirm={() => void run('test')}
        list={{ disabled, beforeReview: () => validate('list'), onConfirm: () => void run('list') }} actions={<>
          <button type="button" className="button button-primary" disabled={disabled} onClick={() => void run('save')}>{tr('aiProvider:save')}</button>
          {(hasKey || key) && <button type="button" className="plain ai-provider-clear" disabled={disabled}
            onClick={() => void run('clear')}>{tr('aiProvider:clearKey')}</button>}
        </>} />
    </div>}
    <p role="status">{busy ? tr('aiProvider:working') : result ? tr(result) : loading ? tr('aiProvider:loading') : ''}</p>
  </section>;
}
