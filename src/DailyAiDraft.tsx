import { useState } from 'react';
import type { SummarySource } from '../shared/aiSummary';
import type { DailyAiTask } from '../shared/aiTicketWork';
import { aiWorkspaceInputLimit, workspaceInputValid } from '../shared/aiTextWorkspace';
import { redactAiHostnames } from '../shared/aiContentPrivacy';
import { AssistantAiDialog } from './AssistantAiDialog';
import { TicketWorkResult } from './TicketWorkResult';
import { language, tr } from './i18n';

export function DailyAiDraft({ task, sources }: { task: DailyAiTask; sources: SummarySource[] }) {
  const [approved, setApproved] = useState('');
  const [result, setResult] = useState<{ input: string; text: string } | null>(null);
  const input = JSON.stringify({
    sources, objective: tr(`assistant:task_${task}`), audience: 'team', language,
  });
  const oversized = input.length > aiWorkspaceInputLimit;
  const valid = workspaceInputValid(task, input);
  return <div className="ai-workspace-form">
    <button type="button" disabled={!valid} onClick={() => {
      setResult(null);
      setApproved(input);
    }}>{tr(`assistant:task_${task}`)}</button>
    {!valid && !!sources.length && <p role="alert">{tr(oversized ? 'aiWorkspace:tooLong' : 'aiProvider:invalidContent')}</p>}
    {approved === input && <AssistantAiDialog task={task} draft={input} close={() => setApproved('')}
      apply={text => { setResult({ input, text }); setApproved(''); }} />}
    {result?.input === input && <TicketWorkResult task={task} text={result.text} input={redactAiHostnames(result.input)} />}
  </div>;
}
