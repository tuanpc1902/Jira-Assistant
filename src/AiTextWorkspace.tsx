import type { SourcedAiTask } from '../shared/aiTicketWork';
import { useState } from 'react';
import type { AiTextTask } from '../shared/aiTextWorkspace';
import { AssistantAiDialog } from './AssistantAiDialog';
import { RequirementsTestCases } from './RequirementsTestCases';
import { AiHandoverWorkspace } from './AiHandoverWorkspace';
import { AiJqlWorkspace } from './AiJqlWorkspace';

export { AssistantAiDialog } from './AssistantAiDialog';

export type GenerateWorkspaceDraft = (content: string, apply: (text: string) => void) => void;

export function AiTextWorkspace({ task }: { task: Exclude<AiTextTask, 'summary' | 'application-log' | SourcedAiTask> }) {
  const [request, setRequest] = useState<{ content: string; apply: (text: string) => void } | null>(null);
  const generate: GenerateWorkspaceDraft = (content, apply) => setRequest({ content, apply });
  return <>
    {task === 'tests' ? <RequirementsTestCases generate={generate} /> : task === 'jql' ? <AiJqlWorkspace generate={generate} /> : <AiHandoverWorkspace key={task} task={task} generate={generate} />}
    {request && <AssistantAiDialog task={task} draft={request.content} close={() => setRequest(null)} apply={text => { request.apply(text); setRequest(null); }} />}
  </>;
}
