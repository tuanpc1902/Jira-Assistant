import { aiModelError, aiProviderOrigins, type AiProvider } from '../shared/aiProviderProbe';
import { isExtension } from './browserJira';
import { api } from './model';

export const aiProviderLabels = { gemini: 'Gemini', claude: 'Claude', codex: 'Codex (OpenAI API)' };
const providerIds = Object.keys(aiProviderLabels) as AiProvider[];
export type Choice = { id: AiProvider; model: string };
export async function configuredChoices(): Promise<Choice[]> {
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


export async function approvedExtensionProvider(choice: Choice) {
  const granted = await chrome.permissions.request({ origins: [aiProviderOrigins[choice.id] + '/*'] });
  if (!granted) throw new Error('aiProvider:permissionDenied');
  const storageKey = 'ja-ai-provider:' + choice.id;
  const [local, session] = await Promise.all([chrome.storage.local.get(storageKey), chrome.storage.session.get(storageKey)]);
  const key = session[storageKey];
  if (local[storageKey] !== choice.model || typeof key !== 'string' || !key) {
    throw new Error('aiProvider:configChanged');
  }
  return key;
}
