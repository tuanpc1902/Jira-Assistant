export const aiProviderOrigins = {
  gemini: 'https://generativelanguage.googleapis.com',
  claude: 'https://api.anthropic.com',
  codex: 'https://api.openai.com',
} as const;

export type AiProvider = keyof typeof aiProviderOrigins;

const modelPatterns: Record<AiProvider, RegExp> = {
  gemini: /^(?:models\/)?gemini-[a-z0-9][a-z0-9._-]*$/,
  claude: /^claude-[a-z0-9][a-z0-9._-]*$/,
  codex: /^(?:gpt|codex)-[a-z0-9][a-z0-9._-]*$/,
};

export function aiModelError(id: AiProvider, model: string) {
  if (!model) return 'aiProvider:modelRequired';
  if (model.replace(/^models\//, '').length > 160 || !modelPatterns[id].test(model)) {
    return `aiProvider:modelFormat_${id}`;
  }
}

export function aiKeyError(key: string) {
  if (key.length > 2048 || !/^[!-~]+$/.test(key)) return 'aiProvider:invalidKey';
}

export async function probeAiModel(id: AiProvider, key: string, model: string) {
  const error = aiModelError(id, model) || aiKeyError(key);
  if (error) return error;
  const modelId = encodeURIComponent(model.replace(/^models\//, ''));
  const response = await requestAiModels(id, key, '/' + modelId);
  if (typeof response === 'string') return response;
  await response.body?.cancel().catch(() => {});
}

export async function listAiModels(id: AiProvider, key: string) {
  const error = aiKeyError(key);
  if (error) return error;
  const query = { gemini: '?pageSize=1000', claude: '?limit=1000', codex: '' }[id];
  const response = await requestAiModels(id, key, query);
  if (typeof response === 'string') return response;
  try {
    const body = await response.json() as { models?: unknown[]; data?: unknown[]; nextPageToken?: string; has_more?: boolean };
    const items = id === 'gemini' ? body.models ?? [] : body.data;
    if (!Array.isArray(items)) return 'aiProvider:unreachable';
    const ids = new Set<string>();
    for (const item of items) {
      if (typeof item !== 'object' || item === null) continue;
      const entry = item as { name?: unknown; id?: unknown };
      const raw = id === 'gemini' ? entry.name : entry.id;
      if (typeof raw !== 'string' || aiModelError(id, raw)) continue;
      ids.add(raw.replace(/^models\//, ''));
    }
    return { models: [...ids].sort(), partial: Boolean(body.nextPageToken || body.has_more) };
  } catch {
    return 'aiProvider:unreachable';
  }
}

async function requestAiModels(id: AiProvider, key: string, suffix: string) {
  const path = id === 'gemini' ? '/v1beta/models' : '/v1/models';
  return requestAiProvider(id, key, path + suffix);
}

export async function requestAiProvider(id: AiProvider, key: string, path: string, body?: object) {
  const headers = new Headers();
  switch (id) {
    case 'gemini':
      headers.set('x-goog-api-key', key);
      break;
    case 'claude':
      headers.set('x-api-key', key);
      headers.set('anthropic-version', '2023-06-01');
      break;
    case 'codex':
      headers.set('Authorization', 'Bearer ' + key);
      break;
  }
  if (body) headers.set('Content-Type', 'application/json');
  let response: Response;
  try {
    response = await fetch(aiProviderOrigins[id] + path, {
      headers, credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(body ? 25_000 : 8000),
      ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    });
  } catch {
    return 'aiProvider:unreachable';
  }
  if (response.ok) return response;
  await response.body?.cancel().catch(() => {});
  if (response.status === 401 || response.status === 403) return 'aiProvider:denied';
  if (response.status === 404) return 'aiProvider:modelMissing';
  if (response.status === 429) return 'aiProvider:rateLimited';
  return 'aiProvider:unreachable';
}
