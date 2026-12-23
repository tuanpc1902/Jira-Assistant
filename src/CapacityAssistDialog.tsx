import { useState, type FormEvent } from "react";
import { tr } from "./i18n";
import {
  suggestSchedule,
  type Allocation,
  type Plan,
} from "../shared/capacity";
import { planningRange, type selectCapacityData } from "./capacitySelectors";
import { dateLabel, hours, weekdayLabel } from "./capacityUi";
import { day } from "./model";
import { Modal } from "./uiPrimitives";

const c = (key: string) => tr("capacity:" + key);

export function CapacityAssistDialog({
  plan,
  group,
  week,
  unplanned,
  busy,
  blocked,
  error,
  onError,
  onSave,
  onClose,
}: {
  plan: Plan;
  group: string;
  week: string;
  unplanned: ReturnType<typeof selectCapacityData>["unplanned"];
  busy: boolean;
  blocked: boolean;
  error: string;
  onError: (message: string) => void;
  onSave: (plan: Plan) => boolean;
  onClose: () => void;
}) {
  const [initial] = useState(() => planningRange(week, day(Date.now())));
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [allowReassignment, setAllowReassignment] = useState(false);
  const [preview, setPreview] = useState<ReturnType<
    typeof suggestSchedule
  > | null>(null);

  function check(event: FormEvent) {
    event.preventDefault();
    try {
      const members = plan.members.filter(
        (member) => !group || member.group === group,
      );
      setPreview(
        suggestSchedule(
          plan,
          unplanned.map((issue) => ({
            key: issue.key,
            remaining: issue.left,
            due: issue.due,
            assignee: issue.assignee,
          })),
          members.map((member) => member.id),
          from,
          to,
          allowReassignment,
        ),
      );
      onError("");
    } catch (error) {
      onError(
        error instanceof Error && error.message.startsWith("capacity:")
          ? tr(error.message)
          : c("invalid"),
      );
    }
  }

  function apply() {
    if (!preview?.suggestions.length || blocked || busy) return;
    const keys = [...new Set(preview.suggestions.map((item) => item.issue))];
    const allocations: Allocation[] = preview.suggestions.map((item) => ({
      ...item,
      id: crypto.randomUUID(),
      note: "",
    }));
    if (
      onSave({
        ...plan,
        allocations: [...plan.allocations, ...allocations],
        dirty: [...new Set([...plan.dirty, ...keys])],
      })
    )
      onClose();
  }

  return (
    <Modal title={c("suggestSchedule")} close={onClose}>
      <div className="modal-scroll-body">
        {error && (
          <p className="warn cp-message" role="alert">
            {error}
          </p>
        )}
        <p>{c("scheduleAssistIntro")}</p>
        <form className="cp-form-grid" onSubmit={check}>
          <label>
            {c("from")}
            <input
              type="date"
              required
              value={from}
              onChange={(event) => {
                setFrom(event.target.value);
                setPreview(null);
              }}
            />
          </label>
          <label>
            {c("to")}
            <input
              type="date"
              required
              min={from}
              value={to}
              onChange={(event) => {
                setTo(event.target.value);
                setPreview(null);
              }}
            />
          </label>
          <label className="cp-checkbox cp-span">
            <input
              type="checkbox"
              checked={allowReassignment}
              onChange={(event) => {
                setAllowReassignment(event.target.checked);
                setPreview(null);
              }}
            />
            {c("allowReassignment")}
          </label>
          <button
            className="cp-span"
            disabled={busy || blocked || !plan.members.length}
          >
            {c("previewSchedule")}
          </button>
        </form>
        {preview && (
          <div className="cp-schedule-preview">
            <strong>
              {preview.suggestions.length} {c("suggestedSlots")}
            </strong>
            {!!preview.noEstimate.length && (
              <p>
                {c("unknown")}: {preview.noEstimate.join(", ")}
              </p>
            )}
            {!!preview.unfilled.length && (
              <p>
                {c("unfilled")}:{" "}
                {preview.unfilled
                  .map((item) => `${item.issue} (${hours(item.minutes)})`)
                  .join(", ")}
              </p>
            )}
            {!!preview.suggestions.length && (
              <ul className="cp-setting-list">
                {preview.suggestions.map((item, index) => (
                  <li
                    key={`${item.issue}-${item.member}-${item.date}-${index}`}
                  >
                    <span>
                      <strong>{item.issue}</strong>
                      <small>
                        {plan.members.find(
                          (member) => member.id === item.member,
                        )?.name || item.member}
                      </small>
                    </span>
                    <span className="muted">
                      {weekdayLabel(item.date)} {dateLabel(item.date, week)}
                    </span>
                    <b>{hours(item.minutes)}</b>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      {preview && (
        <footer>
          <button type="button" onClick={() => setPreview(null)}>
            {tr("common:cancel")}
          </button>
          <button
            type="button"
            className="button-primary"
            disabled={busy || blocked || !preview.suggestions.length}
            onClick={apply}
          >
            {c("applySuggestions")}
          </button>
        </footer>
      )}
    </Modal>
  );
}
