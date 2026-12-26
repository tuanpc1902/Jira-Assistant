import type { ReactNode } from 'react';
import { tr } from './i18n';
import type { Field } from '../shared/tickets';
import { fmt } from './model';
import { JiraContent } from './ticketFields';
import type { Detail } from './ticketTypes';

const hours = (value?: number) => value == null ? '-' : fmt(value);

export function TicketOverview({ data, field, startField, devDueField, inlineValue }: {
  data: Detail;
  field: (id: string) => Field | undefined;
  startField: Field | undefined;
  devDueField: Field | undefined;
  inlineValue: (field: Field) => ReactNode;
}) {
  return (

            <>
              <dl className="ticket-info">
                {[
                  [tr('ticket:project'), data.project],
                  [tr('ticket:type'), data.kind],
                  [tr('ticket:assignee'), data.assignee],
                  [tr('ticket:reporter'), data.reporter],
                  [tr('ticket:parent'), data.parent],
                  [tr('ticket:original'), hours(data.estimate)],
                  [tr('ticket:spent'), hours(data.spent)],
                  [tr('ticket:remaining'), hours(data.remaining)],
                  [
                    tr('ticket:created'),
                    data.created &&
                      new Date(data.created).toLocaleDateString(document.documentElement.lang),
                  ],
                  [tr('ticket:components'), data.components?.join(', ')],
                  [tr('ticket:labels'), data.labels?.join(', ')],
                  [tr('ticket:versions'), data.versions?.join(', ')],
                  [
                    tr('ticket:updated'),
                    data.updated && new Date(data.updated).toLocaleString(document.documentElement.lang),
                  ],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value || '-'}</dd>
                  </div>
                ))}
              </dl>
              {(field('priority') || field('duedate') || startField || devDueField) && (
                <dl className="ticket-info">
                  {[field('priority'), field('duedate'), startField, devDueField]
                    .filter((f): f is Field => !!f)
                    .map((f) => (
                      <div key={f.id}>
                        <dt>
                          {f.id === 'priority'
                            ? tr('ticket:priority')
                            : f.id === 'duedate'
                            ? tr('ticket:due')
                            : f.id === startField?.id
                              ? tr('ticket:startDate')
                              : tr('ticket:devDueDate')}
                        </dt>
                        {inlineValue(f)}
                      </div>
                    ))}
                </dl>
              )}
              <strong>{tr('ticket:description')}</strong>
              {data.description ? <JiraContent value={data.description} /> : <p>{tr('ticket:empty')}</p>}
            </>
          
  );
}
