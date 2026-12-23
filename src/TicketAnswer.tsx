import { useEffect, useId, useRef } from 'react';
import { parseTicketWorkDraft, parseTicketWorkInput, ticketWorkMarkdown } from '../shared/aiTicketWork';
import { CopyText } from './AssistantCopyText';
import { ticketSourceName } from './assistantTicketSources';
import { tr } from './i18n';

/** One answered question. Every cited source opens under the sentence it supports. */
export function TicketAnswer({ text, input }: { text: string; input: string }) {
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const draft = parseTicketWorkDraft('ticket-question', text, input);
  const context = parseTicketWorkInput(input);
  if (!draft || !context) return <p role="alert">{tr('aiProvider:invalidResponse')}</p>;
  const [answer, gaps] = draft.sections;
  const labels = {
    answer: tr('ticketWork:answer'), gaps: tr('ticketWork:gaps'),
    fact: tr('ticketWork:fact'), proposal: tr('ticketWork:inferred'), question: tr('ticketWork:question'),
  };
  return (
    <article className="assistant-result ticket-answer" aria-labelledby={headingId}>
      <h3 id={headingId} ref={heading} tabIndex={-1}>{context.objective}</h3>
      {!answer.items.length && <p>{tr('ticketWork:noAnswer')}</p>}
      {answer.items.map((item, index) => (
        <div key={index} className="ticket-answer-part">
          <p>{item.text}</p>
          {item.kind !== 'fact' && <small className="muted">{labels[item.kind]}</small>}
          {context.sources.filter((source) => item.sources.includes(source.id)).map((source) => (
            <details key={source.id}>
              <summary>{ticketSourceName(source)}</summary>
              <blockquote>{source.content}</blockquote>
            </details>
          ))}
        </div>
      ))}
      {gaps.items.length > 0 && <>
        <h4>{labels.gaps}</h4>
        <ul>{gaps.items.map((item, index) => <li key={index}>{item.text}</li>)}</ul>
      </>}
      <p className="muted">{tr('ticketWork:answerHelp')}</p>
      <CopyText text={`# ${context.objective}\n\n${ticketWorkMarkdown(draft, labels)}`} />
    </article>
  );
}
