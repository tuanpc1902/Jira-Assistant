import type { FormEvent, ReactNode } from 'react';
import { tr } from './i18n';
import { CatalogTicketInput } from './IssuePicker';
import type { CapacityIssue, Plan } from '../shared/capacity';
import { Modal } from './uiPrimitives';

const c = (key: string) => tr('capacity:' + key);
const h = (value: string) => Math.round(Number(value) * 60);

export type Draft = {
  id?: string;
  issue: string;
  member: string;
  date: string;
  end: string;
  minutes: number;
  note: string;
  workingOnly: boolean;
};

export function CapacityAllocationDialog({ draft, setDraft, plan, issues, busy, blocked, errorNotice, onSave, onClose, onDelete }: {
  draft: Draft;
  setDraft: (draft: Draft | null) => void;
  plan: Plan;
  issues: CapacityIssue[];
  busy: boolean;
  blocked: boolean;
  errorNotice: ReactNode;
  onSave: (event: FormEvent) => void;
  onClose: () => void;
  onDelete: (id: string) => void;
}) {
  return (

        <Modal
          title={c(draft.id ? 'editAllocation' : 'add')}
          close={() => !busy && onClose()}
        >
          {errorNotice}
          <form onSubmit={onSave}>
            <div className="modal-scroll-body">
              <fieldset disabled={busy || blocked} className="cp-form-grid">
                <div className="cp-span">
                  <CatalogTicketInput
                    issues={issues}
                    labelText={c('issue')}
                    required
                    pattern="[A-Z][A-Z0-9_]*-[0-9]+"
                    value={draft.issue}
                    onChange={(issue) => setDraft({ ...draft, issue: issue.toUpperCase() })}
                  />
                </div>
                <label className="cp-span">
                  {c('person')}
                  <select
                    aria-label={c('person')}
                    required
                    value={draft.member}
                    onChange={(e) =>
                      setDraft({ ...draft, member: e.target.value })
                    }
                  >
                    <option value="">{c('choose')}</option>
                    {plan.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {c(draft.id ? 'date' : 'from')}
                  <input
                    type="date"
                    required
                    value={draft.date}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        date: e.target.value,
                        end:
                          draft.id || draft.end < e.target.value
                            ? e.target.value
                            : draft.end,
                      })
                    }
                  />
                </label>
                {!draft.id && (
                  <label>
                    {c('to')}
                    <input
                      type="date"
                      required
                      min={draft.date}
                      value={draft.end}
                      onChange={(e) =>
                        setDraft({ ...draft, end: e.target.value })
                      }
                    />
                  </label>
                )}
                <label>
                  {c(draft.id ? 'hours' : 'dailyHours')}
                  <input
                    type="number"
                    required
                    min="0.25"
                    max="24"
                    step="0.25"
                    value={draft.minutes / 60}
                    onChange={(e) =>
                      setDraft({ ...draft, minutes: h(e.target.value) })
                    }
                  />
                </label>
                {!draft.id && (
                  <label className="cp-checkbox">
                    <input
                      type="checkbox"
                      checked={draft.workingOnly}
                      onChange={(e) =>
                        setDraft({ ...draft, workingOnly: e.target.checked })
                      }
                    />
                    {c('weekdaysOnly')}
                  </label>
                )}
                <label className="cp-span">
                  {c('note')}
                  <textarea
                    maxLength={1000}
                    value={draft.note}
                    onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                  />
                </label>
              </fieldset>
            </div>
            <footer>
              {draft.id && (
                <button
                  type="button"
                  disabled={busy || blocked}
                  onClick={() =>
                    onDelete(draft.id!)
                  }
                >
                  {c('remove')}
                </button>
              )}
              <button disabled={busy || blocked} className="button-primary">
                {c('save')}
              </button>
            </footer>
          </form>
        </Modal>
      
  );
}
