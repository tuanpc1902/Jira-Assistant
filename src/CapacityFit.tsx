import { useEffect, useId, useState, type FormEvent } from "react";
import { CalendarSearch, ChevronDown } from "lucide-react";
import { tr } from "./i18n";
import { fit, type CapacityIssue, type Plan } from "../shared/capacity";
import { CatalogTicketInput } from "./IssuePicker";
import { issueKey } from "./capacityPersistence";
import { planningRange } from "./capacitySelectors";
import { dayLabel, hours, weekdayLabel } from "./capacityUi";
import { day } from "./model";

const c = (key: string) => tr("capacity:" + key);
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
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [person, setPerson] = useState("");
  const [issue, setIssue] = useState("");
  const [hoursNeeded, setHoursNeeded] = useState(8);
  // Dates typed by the user apply to the week they were typed in; another week starts from its own range.
  const [chosen, setChosen] = useState<{
    week: string;
    from: string;
    to: string;
  } | null>(null);
  const { from, to } =
    chosen?.week === week ? chosen : planningRange(week, day(Date.now()));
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
    <>
      <button
        type="button"
        className="cp-fit-toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        <CalendarSearch />
        {c("fit")}
        <ChevronDown className="dropdown-chevron" aria-hidden="true" />
      </button>
      <section
        className="workspace-card cp-fit"
        id={panelId}
        aria-label={c("fit")}
        hidden={!open}
      >
        <form className="cp-fields" onSubmit={check}>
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
              onChange={(event) =>
                setChosen({ week, from: event.target.value, to })
              }
            />
          </label>
          <label>
            {c("to")}
            <input
              type="date"
              required
              min={from}
              value={to}
              onChange={(event) =>
                setChosen({ week, from, to: event.target.value })
              }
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
        </form>
        {preview && (
          <div className="cp-fit-result" role="status">
            <strong>
              {preview.left
                ? `${c("shortage")}: ${hours(preview.left)}`
                : c("fits")}
            </strong>
            {!!preview.slots.length && (
              <ul>
                {preview.slots.map((slot) => (
                  <li key={slot.date}>
                    {weekdayLabel(slot.date)} {dayLabel(slot.date)}:{" "}
                    <b>{hours(slot.minutes)}</b>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className="button-primary"
              disabled={busy || blocked || !!preview.left}
              onClick={apply}
            >
              {c("applyFit")}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
