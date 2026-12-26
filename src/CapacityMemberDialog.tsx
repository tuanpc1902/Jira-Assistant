import { useState, type FormEvent } from "react";
import { tr } from "./i18n";
import { dates, type Member, type Plan } from "../shared/capacity";
import { Modal } from "./uiPrimitives";

const c = (key: string) => tr("capacity:" + key);
const hours = (minutes: number) => `${Number((minutes / 60).toFixed(2))}h`;

export function CapacityMemberDialog({
  initial,
  week,
  plan,
  editingId,
  busy,
  blocked,
  error,
  onSave,
  onClose,
  onError,
}: {
  initial: Member;
  week: string;
  plan: Plan;
  editingId: string | null;
  busy: boolean;
  blocked: boolean;
  error: string;
  onSave: (plan: Plan) => boolean;
  onClose: () => void;
  onError: (message: string) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [from, setFrom] = useState(week);
  const [to, setTo] = useState(week);
  const [overrideHours, setOverrideHours] = useState(0);
  const [reason, setReason] = useState("");

  function save(event: FormEvent) {
    event.preventDefault();
    const id = draft.id || crypto.randomUUID();
    const exists = plan.members.some((member) => member.id === id);
    if (exists && editingId !== id) {
      onError(c("invalid"));
      return;
    }
    const members = exists
      ? plan.members.map((member) =>
          member.id === id ? { ...draft, id } : member,
        )
      : [...plan.members, { ...draft, id }];
    if (onSave({ ...plan, members })) onClose();
  }

  function addException() {
    try {
      const overrides = Object.fromEntries(
        dates(from, to).map((date) => [
          date,
          {
            minutes: Math.round(overrideHours * 60),
            reason,
          },
        ]),
      );
      setDraft({ ...draft, exceptions: { ...draft.exceptions, ...overrides } });
    } catch (error) {
      onError(
        error instanceof Error && error.message.startsWith("capacity:")
          ? tr(error.message)
          : c("invalid"),
      );
    }
  }

  return (
    <Modal title={c("rename")} close={onClose}>
      {error && (
        <p className="warn cp-message" role="alert">
          {error}
        </p>
      )}
      <form onSubmit={save}>
        <div className="modal-scroll-body">
          <label>
            {c("name")}
            <input
              required
              maxLength={255}
              value={draft.name}
              onChange={(event) =>
                setDraft({ ...draft, name: event.target.value })
              }
            />
          </label>
          <label>
            {c("memberId")}
            <input
              maxLength={200}
              disabled={editingId !== null}
              value={draft.id}
              onChange={(event) =>
                setDraft({ ...draft, id: event.target.value })
              }
            />
          </label>
          <label>
            {c("group")}
            <input
              maxLength={255}
              value={draft.group}
              onChange={(event) =>
                setDraft({ ...draft, group: event.target.value })
              }
            />
          </label>
          <h3>{c("weekly")}</h3>
          <div className="cp-form-grid">
            {c("workdayLabels")
              .split(",")
              .map((label, index) => (
                <label key={index}>
                  {label}
                  <input
                    required
                    type="number"
                    min="0"
                    max="24"
                    step="0.25"
                    value={draft.week[index] / 60}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        week: draft.week.map((value, position) =>
                          position === index
                            ? Math.round(Number(event.target.value) * 60)
                            : value,
                        ),
                      })
                    }
                  />
                </label>
              ))}
          </div>
          <h3>{c("exceptions")}</h3>
          <div className="cp-form-grid">
            <label>
              {c("from")}
              <input
                type="date"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
              />
            </label>
            <label>
              {c("to")}
              <input
                type="date"
                value={to}
                onChange={(event) => setTo(event.target.value)}
              />
            </label>
            <label>
              {c("override")}
              <input
                type="number"
                min="0"
                max="24"
                step="0.25"
                value={overrideHours}
                onChange={(event) =>
                  setOverrideHours(Number(event.target.value))
                }
              />
            </label>
            <label>
              {c("reason")}
              <input
                maxLength={255}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </label>
            <button type="button" onClick={addException}>
              {c("add")}
            </button>
          </div>
          <div className="cp-exceptions">
            {Object.entries(draft.exceptions)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([date, value]) => (
                <div key={date}>
                  {date} · {hours(value.minutes)} · {value.reason}
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        exceptions: Object.fromEntries(
                          Object.entries(draft.exceptions).filter(
                            ([candidate]) => candidate !== date,
                          ),
                        ),
                      })
                    }
                  >
                    {c("remove")}
                  </button>
                </div>
              ))}
          </div>
        </div>
        <footer>
          <button disabled={busy || blocked} className="button-primary">
            {c("save")}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
