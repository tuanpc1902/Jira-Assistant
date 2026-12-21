import { useEffect, useRef, useState } from 'react';
import { CopyableCode } from './CopyableText';
import { generateAiTextWorkspace, aiWorkspaceInputLimit, type AiTextTask } from '../shared/aiTextWorkspace';
import { redactAiHostnames } from '../shared/aiContentPrivacy';
import { aiProviderOrigins } from '../shared/aiProviderProbe';
import { aiProviderLabels, approvedExtensionProvider, configuredTaskChoices, type Choice } from './aiProviderClient';
import { isExtension } from './browserJira';
import { tr } from './i18n';
import { api } from './model';
import { Modal } from './uiPrimitives';
import { RequirementsTestCases } from './RequirementsTestCases';
import { AiHandoverWorkspace } from './AiHandoverWorkspace';
import { AiJqlWorkspace } from './AiJqlWorkspace';

export type GenerateWorkspaceDraft = (content: string, apply: (text: string) => void) => void;
type Review = Choice & { content: string };

export function AiTextWorkspace({ task }: { task: Exclude<AiTextTask, 'summary'> }) {
  const [request, setRequest] = useState<{ content: string; apply: (text: string) => void } | null>(null);
  const generate: GenerateWorkspaceDraft = (content, apply) => setRequest({ content, apply });
  return <>
    {task === 'tests' ? <RequirementsTestCases generate={generate} /> : task === 'jql' ? <AiJqlWorkspace generate={generate} /> : <AiHandoverWorkspace key={task} task={task} generate={generate} />}
    {request && <AssistantAiDialog task={task} draft={request.content} close={() => setRequest(null)} apply={text => { request.apply(text); setRequest(null); }} />}
  </>;
}

export function AssistantAiDialog({ task, draft, close, apply }: {
  task: AiTextTask; draft: string; close: () => void; apply: (text: string) => void;
}) {
  const [choices, setChoices] = useState<Choice[] | null>(null);
  const [provider, setProvider] = useState('');
  const [defaultUnavailable, setDefaultUnavailable] = useState(false);
  const [review, setReview] = useState<Review | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const active = useRef(false);
  const sending = useRef(false);
  const content = redactAiHostnames(draft);
  const choice = choices?.find(option => option.id === provider);
  const oversized = content.length > aiWorkspaceInputLimit || draft.length > aiWorkspaceInputLimit;

  useEffect(() => {
    let current = true;
    active.current = true;
    configuredTaskChoices(task).then(({ choices: items, selected, unavailable }) => {
      if (!current) return;
      setChoices(items); setProvider(selected); setDefaultUnavailable(unavailable);
    }).catch(() => { if (current) setError('aiProvider:loadError'); });
    return () => { current = false; active.current = false; };
  }, []);

  async function confirm(approved: Review) {
    if (sending.current || approved.content !== content || oversized) return;
    sending.current = true; setPending(true); setReview(null); setError('');
    try {
      let result: { text?: string; error?: string };
      if (isExtension) {
        const key = await approvedExtensionProvider(approved);
        if (!active.current) return;
        result = await generateAiTextWorkspace(approved.id, key, approved.model, task, approved.content);
      } else result = await api('ai-provider/text-workspace', { provider: approved.id, model: approved.model, configuredModel: approved.configuredModel, task, content: approved.content });
      if (!active.current) return;
      if (result.error || !result.text) setError(result.error || 'aiProvider:noReview');
      else apply(result.text);
    } catch (reason) {
      if (active.current) setError(reason instanceof Error && reason.message.startsWith('aiProvider:') ? reason.message : 'aiProvider:unreachable');
    } finally {
      sending.current = false;
      if (active.current) setPending(false);
    }
  }

  return <Modal title={tr(`assistant:task_${task}`)} close={close}>
    <div className="assistant-ai-dialog">
      <p>{tr('aiWorkspace:disclosure')}</p>
      {!choices && !error && <p role="status">{tr('aiProvider:loading')}</p>}
      {choices?.length === 0 && <p>{tr('aiProvider:configureFirst')}</p>}
      {defaultUnavailable && <p className="warn" role="status">{tr('aiProvider:defaultUnavailable')}</p>}
      {!!choices?.length && <label>{tr('aiProvider:title')}<select value={provider} disabled={!!review || pending} onChange={event => { setProvider(event.target.value); setDefaultUnavailable(false); setReview(null); setError(''); }}><option value="" disabled>{tr('aiProvider:chooseProvider')}</option>{choices.map(({ id, model }) => <option key={id} value={id}>{aiProviderLabels[id]}: {model}</option>)}</select></label>}
      <label>{tr('aiWorkspace:payload')}<textarea rows={10} value={content} readOnly /></label>
      {content !== draft && <p>{tr('aiProvider:hostnamesRedacted')}</p>}
      {oversized && <p role="alert">{tr('aiWorkspace:tooLong')}</p>}
      {review && <section className="ai-provider-confirm">
        <dl><dt>{tr('aiProvider:destination')}</dt><dd><CopyableCode>{aiProviderOrigins[review.id]}</CopyableCode></dd><dt>{tr('aiProvider:modelLabel')}</dt><dd><CopyableCode>{review.model}</CopyableCode></dd></dl>
        <button type="button" className="button button-primary" onClick={() => void confirm(review)} disabled={pending}>{tr('aiProvider:approveSend')}</button>
        <button type="button" onClick={() => setReview(null)}>{tr('common:cancel')}</button>
      </section>}
      {!review && !pending && <button type="button" disabled={!choice || !content.trim() || oversized} onClick={() => { if (choice) { setError(''); setReview({ ...choice, content }); } }}>{tr('aiProvider:previewSend')}</button>}
      {pending && <p role="status">{tr('aiProvider:working')}</p>}
      {error && <p className="warn" role="alert">{tr(error)}</p>}
      <p className="muted">{tr('aiWorkspace:editBeforeSend')}</p>
    </div>
  </Modal>;
}
