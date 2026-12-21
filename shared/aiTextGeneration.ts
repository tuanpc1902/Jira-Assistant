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
        generationConfig: { maxOutputTokens: limit },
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
  const response = await requestAiProvider(id, key, path, body);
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
