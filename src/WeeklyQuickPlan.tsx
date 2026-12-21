import { useState, type FormEvent } from "react";
import { tr } from "./i18n";
import {
  dates,
  shift,
  type Member,
  type Plan,
} from "../shared/capacity";
import { day } from "./model";
import { saveWeeklyPlan } from "./weeklyPlanningData";
import { addWeeklyAllocation, weeklyPlanDays } from "../shared/weeklyPlanning";

export type SelectedWeeklyIssue = { key: string; assigneeId?: string; due?: string; start?: string };

export function WeeklyQuickPlan({
  issue,
  members,
  week,
  plan,
  storageKey,
  expectedRaw,
  expectedCatalogRaw,
  onSaved,
  onCancel,
}: {
  issue: SelectedWeeklyIssue;
  members: Member[];
  week: string;
  plan: Plan;
  storageKey: string;
  expectedRaw: string | null;
  expectedCatalogRaw: string | null;
  onSaved: (plan: Plan) => void;
  onCancel: () => void;
}) {
  const [memberId, setMemberId] = useState(
    () =>
      members.find((member) => member.id === issue.assigneeId)?.id ||
      members[0]?.id ||
      "",
  );
  const [chosenDate, setDate] = useState("");
  const [hours, setHours] = useState(1);
  const [error, setError] = useState("");
  const today = day(Date.now());
  const member = members.find((person) => person.id === memberId);
  // Only offer days that can take work: not in the past, inside the ticket's dates, and a working day.
  const options = member ? weeklyPlanDays(member, week, today, issue) : [];
  const date = options.includes(chosenDate) ? chosenDate : options[0] || "";
  function save(event: FormEvent) {
    event.preventDefault();
    try {
      if (!date) throw Error("weekly:noValidDays");
      const next = addWeeklyAllocation(
        plan,
        issue.key,
        memberId,
        date,
        Math.round(hours * 60),
        week,
        { notBefore: today, start: issue.start, due: issue.due },
      );
      saveWeeklyPlan(localStorage, storageKey, expectedRaw, next, expectedCatalogRaw);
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
      <p className="muted">{tr("weekly:due")}: {issue.due || tr("weekly:noDue")}</p>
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
        <select value={date} disabled={!options.length} onChange={(event) => setDate(event.target.value)}>
          {options.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>
      {!options.length && <p role="status" className="warn">{tr("weekly:noValidDays")}</p>}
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
        <button type="submit" className="button-primary" disabled={!date}>
          {tr("weekly:savePlan")}
        </button>
      </div>
    </form>
  );
}
