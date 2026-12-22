import { generateAiTextWorkspace, isAiTextTask } from '../shared/aiTextWorkspace.ts';
import { analyzeBugWithAi } from '../shared/aiBugTriage.ts';
import { Problem } from './client.ts';
import { aiKeyError, aiModelError, listAiModels, probeAiModel } from '../shared/aiProviderProbe.ts';
import { suggestAiConfigName } from '../shared/aiConfigName.ts';
import { prepareCommentReview, reviewAiComment } from '../shared/aiCommentReview.ts';
import { aiChoiceModelError } from '../shared/aiTaskDefaults.ts';

const providers = {
  gemini: { key: 'GEMINI_API_KEY', model: 'GEMINI_MODEL' },
  claude: { key: 'ANTHROPIC_API_KEY', model: 'ANTHROPIC_MODEL' },
  codex: { key: 'OPENAI_API_KEY', model: 'CODEX_MODEL' },
} as const;

type Provider = keyof typeof providers;

function configuration(id: Provider) {
  return {
    key: process.env[providers[id].key]?.trim(),
    model: process.env[providers[id].model]?.trim(),
  };
}

export function aiProviderStatus() {
  return (Object.keys(providers) as Provider[]).map((id) => {
    const { key, model } = configuration(id);
    const error = model ? aiModelError(id, model) : undefined;
    const issue = error || (key ? aiKeyError(key) : undefined);
    return { id, configured: Boolean(key && model && !issue), model: model || '', hasKey: Boolean(key), issue };
  });
}

function requireProvider(id: unknown): Provider {
  if (id !== 'gemini' && id !== 'claude' && id !== 'codex') {
    throw new Problem(400, 'aiProvider:invalidProvider');
  }
  return id;
}

export async function testAiProvider(provider: unknown, previewedModel?: unknown) {
  const id = requireProvider(provider);
  const { key, model: configuredModel } = configuration(id);
  const model = typeof previewedModel === 'string' ? previewedModel.trim() : configuredModel;
  if (!key || !model) throw new Problem(400, 'aiProvider:notConfigured');
  const issue = aiModelError(id, model) || aiKeyError(key);
  if (issue) throw new Problem(400, issue);
  const failure = await probeAiModel(id, key, model);
  if (failure) throw new Problem(502, failure);
  return { ok: true };
}

export async function listAiProviderModels(provider: unknown) {
  const id = requireProvider(provider);
  const { key } = configuration(id);
  if (!key) throw new Problem(400, 'aiProvider:keyRequired');
  const issue = aiKeyError(key);
  if (issue) throw new Problem(400, issue);
  const result = await listAiModels(id, key);
  if (typeof result === 'string') throw new Problem(502, result);
  return result;
}

function approvedConfiguration(provider: unknown, model: unknown, configuredModel?: unknown) {
  const id = requireProvider(provider);
  const configured = configuration(id);
  if (!configured.key || !configured.model) throw new Problem(400, 'aiProvider:notConfigured');
  const modelIssue = aiChoiceModelError(id, model, configuredModel, configured.model);
  if (modelIssue) throw new Problem(modelIssue === 'aiProvider:configChanged' ? 409 : 400, modelIssue);
  if (typeof model !== 'string') throw new Problem(400, 'aiProvider:modelRequired');
  const issue = aiKeyError(configured.key);
  if (issue) throw new Problem(400, issue);
  return { id, key: configured.key, model };
}

export async function generateAiConfigName(provider: unknown, model: unknown, kind: unknown, content: unknown, configuredModel?: unknown) {
  const configured = approvedConfiguration(provider, model, configuredModel);
  if ((kind !== 'flag' && kind !== 'config') || typeof content !== 'string') {
    throw new Problem(400, 'aiProvider:invalidContent');
  }
  const result = await suggestAiConfigName(configured.id, configured.key, configured.model, kind, content);
  if ('error' in result && result.error) throw new Problem(502, result.error);
  return result;
}

export async function generateAiCommentReview(provider: unknown, model: unknown, context: unknown, content: unknown, configuredModel?: unknown, options?: unknown) {
  const configured = approvedConfiguration(provider, model, configuredModel);
  const request = prepareCommentReview(context, content, options);
  if ('error' in request) throw new Problem(400, request.error);
  const result = await reviewAiComment(configured.id, configured.key, configured.model, request.context, request.content, request.options);
  if ('error' in result && result.error) throw new Problem(502, result.error);
  return result;
}

export async function generateAiBugTriage(provider: unknown, model: unknown, content: unknown, fsExcerpt: unknown, configuredModel?: unknown) {
  const configured = approvedConfiguration(provider, model, configuredModel);
  if (typeof content !== 'string' || typeof fsExcerpt !== 'string') throw new Problem(400, 'aiProvider:invalidContent');
  const result = await analyzeBugWithAi(configured.id, configured.key, configured.model, content, fsExcerpt);
  if ('error' in result && result.error) throw new Problem(502, result.error);
  return result;
}

export async function generateAiWorkspace(provider: unknown, model: unknown, task: unknown, content: unknown, configuredModel?: unknown) {
  const configured = approvedConfiguration(provider, model, configuredModel);
  if (!isAiTextTask(task) || typeof content !== 'string') throw new Problem(400, 'aiProvider:invalidContent');
  const result = await generateAiTextWorkspace(configured.id, configured.key, configured.model, task, content);
  if ('error' in result && result.error) throw new Problem(502, result.error);
  return result;
}
