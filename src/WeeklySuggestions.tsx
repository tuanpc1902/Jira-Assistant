import { useState, type ReactNode } from "react";
import { CalendarCheck } from "lucide-react";
import type { CapacityIssue, Plan } from "../shared/capacity";
import { applyWeeklySuggestions, weeklySuggestions, type WeeklyDay } from "../shared/weeklyPlanning";
import { tr } from "./i18n";
import { day } from "./model";
import { fullDay, hours, useWeeklyPage, WeeklyModal } from "./weeklyUi";

type Preview = {
  raw: string | null;
  catalogRaw: string | null;
  today: string;
  selected: string[];
  result: ReturnType<typeof weeklySuggestions>;
};

export function WeeklySuggestions({
  plan, catalog, days, week, memberId, today, raw, catalogRaw, selected, onSave,
}: {
  plan: Plan;
  catalog: CapacityIssue[];
  days: WeeklyDay[];
  week: string;
  memberId: string;
  today: string;
  raw: string | null;
  catalogRaw: string | null;
  selected: string[];
  onSave: (next: Plan) => void;
}) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState("");
  const stale = preview && (preview.raw !== raw || preview.catalogRaw !== catalogRaw || preview.today !== today ||
    preview.selected.length !== selected.length || preview.selected.some((key, index) => key !== selected[index]));

  function apply() {
    if (stale || !preview?.result.suggestions.length) return;
    try {
      if (day(Date.now()) !== today) throw Error("weekly:stale");
      const current = weeklySuggestions(plan, catalog, week, memberId, selected, today);
      if (JSON.stringify(current) !== JSON.stringify(preview.result)) throw Error("weekly:stale");
      onSave(applyWeeklySuggestions(plan, current.suggestions, week));
      setPreview(null);
    } catch (reason) {
      setError(tr(reason instanceof Error && reason.message.startsWith("weekly:") ? reason.message : "weekly:saveFailed"));
    }
  }

  return <>
    <button type="button" className="button-primary" disabled={!selected.length} onClick={() => {
      setPreview({ raw, catalogRaw, selected, today, result: weeklySuggestions(plan, catalog, week, memberId, selected, today) });
      setError("");
    }}>
      <CalendarCheck aria-hidden="true" />{tr("weekly:preview")} ({selected.length})
    </button>
    {preview && (
      <WeeklyModal title={tr("weekly:preview")} close={() => setPreview(null)}
        footer={<>
          <button type="button" onClick={() => setPreview(null)}>{tr("weekly:cancel")}</button>
          <button type="button" className="button-primary" disabled={!!stale || !preview.result.suggestions.length}
            onClick={apply}>{tr("weekly:applySuggestions")}</button>
        </>}>
        {stale ? <p role="alert" className="warn">{tr("weekly:stale")}</p> : <>
          {error && <p className="warn" role="alert">{error}</p>}
          <SchedulePreview preview={preview} days={days} catalog={catalog} />
        </>}
      </WeeklyModal>
    )}
  </>;
}

function PreviewRows<T>({ rows, children }: { rows: T[]; children: (row: T) => ReactNode }) {
  const { shown, pages } = useWeeklyPage(rows, "");
  return <><ul>{shown.map(children)}</ul>{pages}</>;
}

function SchedulePreview({ preview, days, catalog }: { preview: Preview; days: WeeklyDay[]; catalog: CapacityIssue[] }) {
  const { suggestions, unfilled, noEstimate } = preview.result;
  const planned = new Set([...suggestions, ...unfilled].map((row) => row.issue));
  const skipped = preview.selected.filter((key) => !planned.has(key));
  const unknown = new Set(noEstimate);
  const firstDay = days.find((d) => d.date >= preview.today)?.date ?? preview.today;
  const lastDay = days[days.length - 1].date;
  const issues = new Map(catalog.map((issue) => [issue.key, issue]));
  const total = (rows: { minutes: number }[]) => rows.reduce((sum, row) => sum + row.minutes, 0);

  return (
    <section className="weekly-preview">
      <p className="weekly-preview-stats">
        <span>{tr("weekly:selectedCount")} <b>{preview.selected.length}</b></span>
        <span>{tr("weekly:willAdd")} <b>{hours(total(suggestions))}</b></span>
        {!!unfilled.length && <span>{tr("weekly:stillUnfilled")} <b>{hours(total(unfilled))}</b></span>}
        {!!skipped.length && <span>{tr("weekly:skipped")} <b>{skipped.length}</b></span>}
      </p>
      {!suggestions.length && <p>{tr("weekly:noSuggestions")}</p>}
      {days.map((day) => {
        const rows = suggestions.filter((row) => row.date === day.date);
        if (!rows.length) return null;
        const added = total(rows);
        return (
          <div className="weekly-preview-day" key={day.date}>
            <h3>{fullDay(day.date)}</h3>
            <small>{hours(day.allocated)} → {hours(day.allocated + added)} / {hours(day.capacity)}
              {" · "}{tr("weekly:afterPlan").replace("{time}", hours(day.gap - added))}</small>
            <PreviewRows rows={rows}>
              {(row) => (
                <li key={row.issue}><span><b>{row.issue}</b> {issues.get(row.issue)?.title}</span><b>{hours(row.minutes)}</b></li>
              )}
            </PreviewRows>
          </div>
        );
      })}
      {!!unfilled.length && (
        <div>
          <h3>{tr("weekly:unfilled")} · {hours(total(unfilled))}</h3>
          <PreviewRows rows={unfilled}>
            {({ issue, minutes }) => {
              const item = issues.get(issue);
              const reason = item?.due && item.due < firstDay
                ? "weekly:overdue" : item?.start && item.start > lastDay ? "weekly:startsLater" : "weekly:insufficientRoom";
              return <li key={issue}><span>{issue} · {tr(reason)}</span><b>{hours(minutes)}</b></li>;
            }}
          </PreviewRows>
        </div>
      )}
      {!!skipped.length && <div>
        <h3>{tr("weekly:skippedTitle")}</h3>
        <PreviewRows rows={skipped}>{(key) => (
          <li key={key}>{key} · {tr(unknown.has(key) ? "weekly:skippedNoEstimate" : "weekly:skippedCovered")}</li>
        )}</PreviewRows>
      </div>}
      <p className="muted">{tr("weekly:previewHelp")}</p>
    </section>
  );
}
