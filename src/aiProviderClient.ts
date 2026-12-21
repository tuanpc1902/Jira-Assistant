import { aiModelError, aiProviderOrigins, type AiProvider } from '../shared/aiProviderProbe';
import { isExtension } from './browserJira';
import { api } from './model';
import { aiChoiceModelError, aiTaskDefaultsKey, parseAiTaskDefaults, resolveAiTaskChoices, type AiTaskDefaults, type AiTaskId, type AiProviderChoice } from '../shared/aiTaskDefaults';

export const aiProviderLabels = { gemini: 'Gemini', claude: 'Claude', codex: 'Codex (OpenAI API)' };
const providerIds = Object.keys(aiProviderLabels) as AiProvider[];
export type Choice = AiProviderChoice;
export const aiProviderChangeEvent = 'ja-ai-provider-changed';
export function notifyAiProviderChange() { window.dispatchEvent(new Event(aiProviderChangeEvent)); }

export async function readAiTaskDefaults() {
  if (isExtension) {
    if (!globalThis.chrome?.storage?.local) throw new Error('aiProvider:storageUnavailable');
    const stored = await chrome.storage.local.get(aiTaskDefaultsKey);
    return parseAiTaskDefaults(stored[aiTaskDefaultsKey]);
  }
  const raw = localStorage.getItem(aiTaskDefaultsKey);
  try { return parseAiTaskDefaults(raw === null ? null : JSON.parse(raw)); }
  catch { return { defaults: {}, invalid: true }; }
}

export async function saveAiTaskDefaults(defaults: AiTaskDefaults) {
  const value = { version: 1, tasks: defaults };
  const parsed = parseAiTaskDefaults(value);
  if (parsed.invalid) throw new Error('aiProvider:invalidDefaults');
  const clean = { version: 1, tasks: parsed.defaults };
  if (isExtension) {
    if (!globalThis.chrome?.storage?.local) throw new Error('aiProvider:storageUnavailable');
    await chrome.storage.local.set({ [aiTaskDefaultsKey]: clean });
  } else localStorage.setItem(aiTaskDefaultsKey, JSON.stringify(clean));
  notifyAiProviderChange();
}

export async function configuredTaskChoices(task: AiTaskId) {
  const [choices, stored] = await Promise.all([configuredChoices(), readAiTaskDefaults()]);
  return resolveAiTaskChoices(choices, stored.defaults[task], stored.invalid);
}
export async function configuredChoices(): Promise<Choice[]> {
  if (!isExtension) {
    const status: unknown = await api('ai-provider/status');
    if (!Array.isArray(status)) throw new Error('aiProvider:loadError');
    return status.flatMap(entry => entry && providerIds.includes(entry.id) && entry.configured === true && typeof entry.model === 'string' && !aiModelError(entry.id, entry.model) ? [{ id: entry.id as AiProvider, model: entry.model }] : []);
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


export async function approvedExtensionProvider(choice: Choice) {
  const granted = await chrome.permissions.request({ origins: [aiProviderOrigins[choice.id] + '/*'] });
  if (!granted) throw new Error('aiProvider:permissionDenied');
  const storageKey = 'ja-ai-provider:' + choice.id;
  const [local, session] = await Promise.all([chrome.storage.local.get(storageKey), chrome.storage.session.get(storageKey)]);
  const key = session[storageKey];
  const modelIssue = aiChoiceModelError(choice.id, choice.model, choice.configuredModel, local[storageKey]);
  if (modelIssue) throw new Error(modelIssue);
  if (typeof key !== 'string' || !key) {
    throw new Error('aiProvider:configChanged');
  }
  return key;
}
