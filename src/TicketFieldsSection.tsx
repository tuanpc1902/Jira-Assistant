import type { Dispatch, SetStateAction } from 'react';
import { tr } from './i18n';
import type { Field, Options } from '../shared/tickets';
import { FieldInput } from './ticketFields';

export function TicketFieldsSection({ options, actionFormId, canUpdate, original, edits, edit, onSubmit }: {
  options: Options;
  actionFormId: string;
  canUpdate: boolean;
  original: (field: Field) => string;
  edits: Record<string, string>;
  edit: Dispatch<SetStateAction<Record<string, string>>>;
  onSubmit: () => void;
}) {
  return (options.fields.length ? (
              <form
                id={actionFormId}
                onSubmit={(e) => {
                  e.preventDefault();
                  onSubmit();
                }}
              >
                {canUpdate && <p className="muted">{tr('ticket:editable')}</p>}
                <fieldset disabled={!canUpdate} className="field-grid ticket-read-fields">{options.fields.map((f) => (
                    <FieldInput
                      key={f.id}
                      field={{ ...f, required: f.required && !!original(f) }}
                      value={edits[f.id] ?? original(f)}
                      change={(v) => edit({ ...edits, [f.id]: v })}
                    />
                ))}</fieldset>
              </form>
            ) : (
              <p>{tr('ticket:noFields')}</p>
            ));
}
