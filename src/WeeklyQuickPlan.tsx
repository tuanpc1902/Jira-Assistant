import { useState, type FormEvent } from "react";
import { tr } from "./i18n";
import {
  dates,
  shift,
  validPlan,
  type Member,
  type Plan,
} from "../shared/capacity";
import { addWeeklyAllocation } from "../shared/weeklyPlanning";

export type SelectedWeeklyIssue = { key: string; assigneeId?: string };

export function WeeklyQuickPlan({
  issue,
  members,
  week,
  plan,
  storageKey,
  onSaved,
  onCancel,
}: {
  issue: SelectedWeeklyIssue;
  members: Member[];
  week: string;
  plan: Plan;
  storageKey: string;
  onSaved: (plan: Plan) => void;
  onCancel: () => void;
}) {
  const [memberId, setMemberId] = useState(
    () =>
      members.find((member) => member.id === issue.assigneeId)?.id ||
      members[0]?.id ||
      "",
  );
  const [date, setDate] = useState(week);
  const [hours, setHours] = useState(1);
  const [error, setError] = useState("");
  function save(event: FormEvent) {
    event.preventDefault();
    try {
      let stored: unknown = null;
      try {
        stored = JSON.parse(localStorage.getItem(storageKey) || "null");
      } catch {
        /* Treat damaged storage as stale. */
      }
      if (!validPlan(stored) || stored.revision !== plan.revision)
        throw Error("weekly:stale");
      const next = addWeeklyAllocation(
        plan,
        issue.key,
        memberId,
        date,
        Math.round(hours * 60),
        week,
      );
      if (!validPlan(next)) throw Error("weekly:cannotFit");
      localStorage.setItem(storageKey, JSON.stringify(next));
      onSaved(next);
    } catch (reason) {
      setError(
        tr(
          reason instanceof Error && reason.message.startsWith("weekly:")
            ? reason.message
            : "weekly:saveFailed",
        ),
      );
    }
  }
  return (
    <form className="weekly-quick-plan" onSubmit={save}>
      <h3>
        {tr("weekly:planIssue")} · {issue.key}
      </h3>
      <label>
        {tr("weekly:person")}
        <select
          required
          value={memberId}
          onChange={(event) => setMemberId(event.target.value)}
        >
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {tr("weekly:date")}
        <select value={date} onChange={(event) => setDate(event.target.value)}>
          {dates(week, shift(week, 6)).map((day) => (
            <option key={day} value={day}>
              {day}
            </option>
          ))}
        </select>
      </label>
      <label>
        {tr("weekly:hours")}
        <input
          type="number"
          min="0.5"
          max="24"
          step="0.5"
          required
          value={hours}
          onChange={(event) => setHours(Number(event.target.value))}
        />
      </label>
      {error && (
        <p role="alert" className="warn">
          {error}
        </p>
      )}
      <div>
        <button type="button" onClick={onCancel}>
          {tr("weekly:cancel")}
        </button>
        <button type="submit" className="button-primary">
          {tr("weekly:savePlan")}
        </button>
      </div>
    </form>
  );
}
