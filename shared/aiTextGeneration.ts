import { aiKeyError, aiModelError, aiTransportError, requestAiProvider, type AiProvider } from './aiProviderProbe.ts';

type TextBlock = { type?: string; text?: string; thought?: boolean };
type ProviderOutput = {
  status?: string;
  stop_reason?: string;
  incomplete_details?: { reason?: string };
  promptFeedback?: { blockReason?: string };
  candidates?: { finishReason?: string; content?: { parts?: TextBlock[] } }[];
  content?: TextBlock[];
  output?: { type?: string; content?: TextBlock[] }[];
};

const totalBudgetMs = 100_000;
const retryWindowMs = 20_000;
export let retryDelayMs = 2000;
export function setAiRetryDelay(ms: number) { retryDelayMs = ms; }

export async function generateAiText(id: AiProvider, key: string, model: string, instruction: string, input: string, limit: number): Promise<{ text: string } | { error: string }> {
  const error = aiKeyError(key) || aiModelError(id, model);
  if (error) return { error };
  const modelId = model.replace(/^models\//, '');
  let path: string;
  let body: object;
  switch (id) {
    case 'gemini':
      path = '/v1beta/models/' + encodeURIComponent(modelId) + ':generateContent';
      body = {
        systemInstruction: { parts: [{ text: instruction }] },
        contents: [{ role: 'user', parts: [{ text: input }] }],
        // Gemini 2.5+ counts thinking tokens against the output budget; leave room so reasoning cannot truncate the answer.
        generationConfig: { maxOutputTokens: /^gemini-(?:[3-9]|2\.[5-9])/.test(modelId) ? Math.min(limit * 3, 32768) : limit },
      };
      break;
    case 'claude':
      path = '/v1/messages';
      body = { model: modelId, system: instruction, messages: [{ role: 'user', content: input }], max_tokens: limit };
      break;
    case 'codex':
      path = '/v1/responses';
      body = { model: modelId, instructions: instruction, input, max_output_tokens: limit, store: false };
      break;
  }
  const started = Date.now();
  let response = await requestAiProvider(id, key, path, body);
  // One retry for a quick transient failure, inside a single overall budget so a slow provider
  // cannot hold the request for minutes. Generation has no side effects on the provider.
  if ((response === 'aiProvider:rateLimited' || response === 'aiProvider:serviceError') && Date.now() - started < retryWindowMs) {
    await new Promise(resolve => setTimeout(resolve, retryDelayMs));
    response = await requestAiProvider(id, key, path, body, Math.max(5000, totalBudgetMs - (Date.now() - started)));
  }
  if (typeof response === 'string') return { error: response };
  let data: ProviderOutput;
  try { data = await response.json() as ProviderOutput; }
  catch (error) { return { error: error instanceof SyntaxError ? 'aiProvider:invalidResponse' : aiTransportError(error) }; }
  try {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return { error: 'aiProvider:invalidResponse' };
    const finish = data.candidates?.[0]?.finishReason;
    if ((id === 'gemini' && finish === 'MAX_TOKENS') ||
        (id === 'claude' && ['max_tokens', 'model_context_window_exceeded'].includes(data.stop_reason ?? '')) ||
        (id === 'codex' && data.status === 'incomplete' && data.incomplete_details?.reason === 'max_output_tokens')) return { error: 'aiProvider:outputTruncated' };
    if ((id === 'gemini' && (data.promptFeedback?.blockReason || ['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII'].includes(finish ?? ''))) ||
        (id === 'claude' && data.stop_reason === 'refusal') ||
        (id === 'codex' && data.output?.some(item => item.content?.some(block => block.type === 'refusal')))) return { error: 'aiProvider:responseBlocked' };
    if ((id === 'gemini' && finish !== 'STOP') || (id === 'claude' && data.stop_reason !== 'end_turn') ||
        (id === 'codex' && data.status !== 'completed')) return { error: 'aiProvider:incompleteResponse' };
    let text = '';
    if (id === 'gemini' && data.candidates?.[0]?.finishReason === 'STOP') {
      text = data.candidates[0].content?.parts?.filter((part) => !part.thought).map((part) => part.text ?? '').join('') ?? '';
    } else if (id === 'claude' && data.stop_reason === 'end_turn') {
      text = data.content?.filter((part) => part.type === 'text').map((part) => part.text ?? '').join('') ?? '';
    } else if (id === 'codex' && data.status === 'completed') {
      text = data.output?.filter((item) => item.type === 'message').flatMap((item) => item.content ?? [])
        .filter((part) => part.type === 'output_text').map((part) => part.text ?? '').join('') ?? '';
    }
    return { text: text.trim() };
  } catch {
    return { error: 'aiProvider:invalidResponse' };
  }
}
