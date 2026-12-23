import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { tr } from "./i18n";
import { dates, type Member, type Plan } from "../shared/capacity";
import { dateLabel, hours, weekdayLabel } from "./capacityUi";
import { Modal } from "./uiPrimitives";

const c = (key: string) => tr("capacity:" + key);
// Working hours are stored from Sunday; the form reads from Monday like the rest of the planner.
const weekOrder = [1, 2, 3, 4, 5, 6, 0];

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
    <Modal
      title={c(editingId === null ? "addMember" : "rename")}
      close={onClose}
    >
      {error && (
        <p className="warn cp-message" role="alert">
          {error}
        </p>
      )}
      <form onSubmit={save}>
        <div className="modal-scroll-body">
          <div className="cp-form-grid">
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
              {c("group")}
              <input
                maxLength={255}
                value={draft.group}
                onChange={(event) =>
                  setDraft({ ...draft, group: event.target.value })
                }
              />
            </label>
            <label className="cp-span">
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
          </div>
          <h3>{c("weekly")}</h3>
          <div className="cp-week-hours">
            {weekOrder.map((index) => (
              <label key={index}>
                {c("workdayLabels").split(",")[index]}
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
            <button type="button" className="cp-span" onClick={addException}>
              <Plus />
              {c("addException")}
            </button>
          </div>
          <ul className="cp-setting-list">
            {Object.entries(draft.exceptions)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([date, value]) => (
                <li key={date}>
                  <span>
                    <strong>
                      {weekdayLabel(date)} {dateLabel(date, week)}
                    </strong>
                    <small>
                      {hours(value.minutes)}
                      {value.reason && ` · ${value.reason}`}
                    </small>
                  </span>
                  <button
                    type="button"
                    className="icon"
                    title={c("remove")}
                    aria-label={`${c("remove")} · ${dateLabel(date, week)}`}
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
                    <Trash2 />
                  </button>
                </li>
              ))}
          </ul>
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
