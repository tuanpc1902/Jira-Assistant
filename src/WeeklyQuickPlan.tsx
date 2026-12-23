import { useId, useState, type FormEvent } from "react";
import type { Allocation, CapacityIssue, Plan } from "../shared/capacity";
import { addWeeklyAllocation, moveWeeklyAllocation, weeklySlots, type WeeklySummary } from "../shared/weeklyPlanning";
import { tr } from "./i18n";
import { day, duration } from "./model";
import { fullDay, hours, WeeklyModal } from "./weeklyUi";

export type SelectedWeeklyIssue = {
  issue: CapacityIssue;
  shortage: number | null;
  outsideGroupPlanned?: number;
  moving?: Allocation;
};

export function WeeklyQuickPlan({
  selection: { issue, shortage, outsideGroupPlanned = 0, moving }, summary, week, today, selectedDate, plan,
  stale, onSave, onCancel,
}: {
  selection: SelectedWeeklyIssue;
  summary: WeeklySummary;
  week: string;
  today: string;
  selectedDate: string;
  plan: Plan;
  stale: boolean;
  onSave: (next: Plan, date: string) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const slots = weeklySlots(summary.days, today, issue, moving?.member, moving);
  const people = new Set(slots.map((slot) => slot.member.id));
  const [memberId, setMemberId] = useState(() =>
    slots.find((slot) => slot.member.id === issue.assignee?.id)?.member.id || slots[0]?.member.id || "");
  const [chosenDate, setDate] = useState(selectedDate);
  const [customTime, setCustomTime] = useState<string | null>(null);
  const [error, setError] = useState("");
  const options = slots.filter((slot) => slot.member.id === memberId);
  const selected = options.find((slot) => slot.date === chosenDate) ?? options[0];
  // Review shows a scoped shortfall. Only suggest the part still uncovered by anyone.
  const uncovered = shortage === null ? null : Math.max(0, shortage - outsideGroupPlanned);
  const suggested = Math.min(selected?.gap ?? 0, uncovered ?? 0);
  const text = customTime ?? (suggested ? hours(suggested) : "");
  const minutes = moving?.minutes ?? duration(text) / 60;
  const invalid = !minutes || !selected || minutes > selected.gap;

  function save(event: FormEvent) {
    event.preventDefault();
    if (invalid || stale) return;
    try {
      const now = day(Date.now());
      if (now !== today) throw Error("weekly:stale");
      const next = moving
        ? moveWeeklyAllocation(plan, moving.id, selected.date, week, now, issue)
        : addWeeklyAllocation(plan, issue.key, memberId, selected.date, minutes, week,
          { notBefore: now, start: issue.start, due: issue.due });
      onSave(next, selected.date);
    } catch (reason) {
      setError(tr(reason instanceof Error && reason.message.startsWith("weekly:") ? reason.message : "weekly:saveFailed"));
    }
  }

  return (
    <WeeklyModal title={`${tr(moving ? "weekly:move" : "weekly:planIssue")} · ${issue.key}`} close={onCancel}
      footer={<>
        <button type="button" onClick={onCancel}>{tr("weekly:cancel")}</button>
        <button type="submit" form={id} className="button-primary" disabled={invalid || stale}>
          {tr(moving ? "weekly:confirmMove" : "weekly:savePlan")}
        </button>
      </>}>
      {stale ? <p className="warn" role="alert">{tr("weekly:stale")}</p> :
      <form id={id} className="weekly-quick-plan" onSubmit={save}>
        <div>
          <strong>{issue.title}</strong>
          <p className="muted">{issue.due ? `${tr("capacity:due")} · ${fullDay(issue.due)}` : tr("weekly:noDue")}</p>
          {moving ? <p>{fullDay(moving.date)} · {hours(moving.minutes)} {moving.note}</p> : <>
            <p>{shortage === null ? tr("weekly:noEstimate") : `${tr("weekly:shortage")} · ${hours(shortage)}`}</p>
            {!!outsideGroupPlanned && <p>{tr("weekly:outsidePlan")} {hours(outsideGroupPlanned)}
              {uncovered !== null && <> · {tr("weekly:uncovered")} {hours(uncovered)}</>}</p>}
          </>}
        </div>
        <label>
          {tr("weekly:person")}
          <select required disabled={!!moving || summary.members.length === 1} value={memberId}
            onChange={(event) => { setMemberId(event.target.value); setDate(selectedDate); setError(""); }}>
            {summary.members.map((member) => (
              <option key={member.id} value={member.id} disabled={!people.has(member.id)}>
                {member.name}{!people.has(member.id) && ` · ${tr("weekly:noRoom")}`}
              </option>
            ))}
          </select>
        </label>
        <label>
          {tr("weekly:date")}
          <select value={selected?.date || ""} disabled={!options.length}
            onChange={(event) => { setDate(event.target.value); setError(""); }}>
            {options.map(({ date, gap }) => (
              <option key={date} value={date}>{fullDay(date)} · {tr("weekly:free").replace("{time}", hours(gap))}</option>
            ))}
          </select>
        </label>
        {!moving && (
          <label>
            {tr("weekly:hours")}
            <input type="text" required value={text} aria-invalid={!!text && invalid} aria-describedby={id + "-help"}
              onChange={(event) => { setCustomTime(event.target.value); setError(""); }} />
          </label>
        )}
        {!moving && selected && !text ? (
          <p id={id + "-help"} className="muted">{tr(uncovered === 0 ? "weekly:coveredHelp" : "weekly:enterTime")}</p>
        ) : invalid ? (
          <p className="warn" role="alert" id={id + "-help"}>
            {tr(!selected ? "weekly:noValidDays" : !minutes ? "weekly:timeFormat" : "weekly:cannotFit")}
          </p>
        ) : (
          <p id={id + "-help"} className="weekly-after">
            <b>{hours(minutes)}</b> · {tr("weekly:afterPlan").replace("{time}", hours(selected.gap - minutes))}
          </p>
        )}
        {!moving && uncovered !== null && minutes > uncovered && <p className="warn">{tr("weekly:aboveShortage")}</p>}
        <p className="muted">{tr(moving ? "weekly:moveHelp" : "weekly:quickHelp")}</p>
        {error && <p role="alert" className="warn">{error}</p>}
      </form>}
    </WeeklyModal>
  );
}
