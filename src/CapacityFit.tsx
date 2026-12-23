import { useEffect, useState, type FormEvent } from "react";
import { tr } from "./i18n";
import { fit, type CapacityIssue, type Plan } from "../shared/capacity";
import { CatalogTicketInput } from "./IssuePicker";
import { issueKey } from "./capacityPersistence";
import { planningRange } from "./capacitySelectors";
import { day } from "./model";

const c = (key: string) => tr("capacity:" + key);
const hours = (minutes: number) => `${Number((minutes / 60).toFixed(2))}h`;
const errorMessage = (error: unknown) =>
  error instanceof Error && error.message.startsWith("capacity:")
    ? tr(error.message)
    : c("invalid");

export function CapacityFit({
  plan,
  issues,
  week,
  busy,
  blocked,
  onApply,
  onError,
}: {
  plan: Plan;
  issues: CapacityIssue[];
  week: string;
  busy: boolean;
  blocked: boolean;
  onApply: (plan: Plan) => boolean;
  onError: (message: string) => void;
}) {
  const [person, setPerson] = useState("");
  const [issue, setIssue] = useState("");
  const [hoursNeeded, setHoursNeeded] = useState(8);
  const [initial] = useState(() => planningRange(week, day(Date.now())));
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [preview, setPreview] = useState<ReturnType<typeof fit> | null>(null);

  useEffect(
    () => setPreview(null),
    [person, issue, hoursNeeded, from, to, plan.revision],
  );

  function check(event: FormEvent) {
    event.preventDefault();
    try {
      setPreview(fit(plan, person, from, to, Math.round(hoursNeeded * 60)));
      onError("");
    } catch (error) {
      onError(errorMessage(error));
    }
  }

  function apply() {
    try {
      const current = fit(plan, person, from, to, Math.round(hoursNeeded * 60));
      if (current.left || !issueKey.test(issue)) return;
      const dirty = [...new Set([...plan.dirty, issue])];
      onApply({
        ...plan,
        dirty,
        allocations: [
          ...plan.allocations,
          ...current.slots.map((slot) => ({
            ...slot,
            id: crypto.randomUUID(),
            member: person,
            issue,
            note: "",
          })),
        ],
      });
    } catch (error) {
      onError(errorMessage(error));
    }
  }

  return (
    <details className="cp-fit workspace-card">
      <summary>{c("fit")}</summary>
      <form onSubmit={check}>
        <div className="cp-filter-grid">
          <label>
            {c("person")}
            <select
              aria-label={c("person")}
              required
              value={person}
              onChange={(event) => setPerson(event.target.value)}
            >
              <option value="">{c("choose")}</option>
              {plan.members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </select>
          </label>
          <CatalogTicketInput
            issues={issues}
            labelText={c("issue")}
            required
            pattern="[A-Z][A-Z0-9_]*-[0-9]+"
            value={issue}
            onChange={(value) => setIssue(value.toUpperCase())}
          />
          <label>
            {c("from")}
            <input
              type="date"
              required
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          </label>
          <label>
            {c("to")}
            <input
              type="date"
              required
              min={from}
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </label>
          <label>
            {c("hours")}
            <input
              type="number"
              min="0.25"
              max="8784"
              step="0.25"
              required
              value={hoursNeeded}
              onChange={(event) => setHoursNeeded(Number(event.target.value))}
            />
          </label>
          <button disabled={busy || blocked}>{c("check")}</button>
        </div>
      </form>
      {preview && (
        <div className="cp-fit-result">
          <strong>
            {preview.left
              ? `${c("shortage")}: ${hours(preview.left)}`
              : c("fits")}
          </strong>
          <p>
            {preview.slots
              .map((slot) => `${slot.date}: ${hours(slot.minutes)}`)
              .join(" · ")}
          </p>
          <button disabled={busy || blocked || !!preview.left} onClick={apply}>
            {c("applyFit")}
          </button>
        </div>
      )}
    </details>
  );
}
