import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { shift } from "../shared/capacity";
import type { WeeklySummary } from "../shared/weeklyPlanning";
import { dayLabel, weekdayLabel } from "./capacityUi";
import { tr } from "./i18n";
import { api, day, errorText, fmt, local, type Log } from "./model";
import { validWeeklyActual, weeklyComparison, type WeeklyActual } from "./weeklyPlanningData";
import { fullDay, hours } from "./weeklyUi";

// The workspace is keyed by account, scope and week. Switching days or panels reuses
// the same response. Switching weeks unmounts the owner of any pending request.
export function useWeeklyHours(summary: WeeklySummary, scope: string | undefined, week: string, drafts: Log[]) {
  const [actual, setActual] = useState<WeeklyActual | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function load() {
    if (!scope || loading) return;
    setLoading(true);
    setActual(null);
    setError("");
    try {
      const value = await api<WeeklyActual>("week", {
        scope, start: local(week), end: local(shift(week, 7)), withCoverage: true,
      });
      if (!validWeeklyActual(value)) throw Error("errors:response");
      setActual(value);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setLoading(false);
    }
  }
  const comparison = useMemo(() => weeklyComparison(summary.days, drafts, actual, day), [summary.days, drafts, actual]);
  return { ...comparison, loading, error, load, loaded: !!actual };
}

export type WeeklyTime = ReturnType<typeof useWeeklyHours>;

export function LoggedTime({ seconds, limited }: { seconds: number | null; limited?: boolean }) {
  if (seconds === null) return <>–</>;
  return <>{limited && "≥ "}{fmt(seconds)}</>;
}

export function WeeklyLoadHours({ time }: { time: WeeklyTime }) {
  const label = time.loading ? "weekly:loadingActual" : time.error ? "common:retry"
    : time.loaded ? "weekly:reloadActual" : "weekly:loadActual";
  return (
    <button type="button" disabled={time.loading} onClick={() => void time.load()}>
      <RefreshCw aria-hidden="true" />{tr(label)}
    </button>
  );
}

export function WeeklyHoursStatus({ time }: { time: WeeklyTime }) {
  if (time.error) return <p className="warn" role="alert">{time.error}</p>;
  if (time.loading) return <p className="muted" role="status">{tr("weekly:loadingActual")}</p>;
  if (time.limited) return <p className="warn" role="status">{tr("weekly:limitedLogs")}</p>;
  if (!time.loaded) return <p className="muted weekly-hint">{tr("weekly:logsUnknown")}</p>;
  return null;
}

export function WeeklyHours({ summary, mine, time, selectedDate, openDay }: {
  summary: WeeklySummary;
  mine: boolean;
  time: WeeklyTime;
  selectedDate: string;
  openDay: (date: string) => void;
}) {
  function cells(totals: Pick<WeeklySummary, "allocated" | "capacity" | "gap" | "excess">,
    actual: Pick<WeeklyTime, "logged" | "draft" | "logGap">) {
    return <>
      <td>{hours(totals.capacity)}</td>
      <td>{hours(totals.allocated)}</td>
      <td>{hours(totals.gap)}</td>
      <td className={totals.excess ? "weekly-danger" : ""}>{hours(totals.excess)}</td>
      {mine && <>
        <td><LoggedTime seconds={actual.logged} limited={time.limited} /></td>
        <td>{fmt(actual.draft)}</td>
        <td><LoggedTime seconds={actual.logGap} /></td>
      </>}
    </>;
  }
  return (
    <section className="workspace-card weekly-hours">
      <div className="weekly-section-head">
        <h2>{tr("weekly:dailyPlan")}</h2>
        {mine && <WeeklyLoadHours time={time} />}
      </div>
      {mine && <WeeklyHoursStatus time={time} />}
      <div className="weekly-table-scroll" tabIndex={0} role="region" aria-label={tr("weekly:dailyPlan")}>
        <table className="weekly-day-table" data-mine={mine}>
          <thead>
            <tr>
              {["date", "capacity", "allocated", "gap", "excess", ...(mine ? ["logged", "draftHours", "logGap"] : [])].map((key) =>
                <th key={key} scope="col">{tr(`weekly:${key}`)}</th>)}
            </tr>
          </thead>
          <tbody>
            {time.rows.map((row) => (
              <tr key={row.day.date} className={row.day.date === selectedDate ? "is-selected" : ""}>
                <th scope="row">
                  <button type="button" className="plain" onClick={() => openDay(row.day.date)}
                    aria-label={`${tr("weekly:openDay")} · ${fullDay(row.day.date)}`}>
                    {weekdayLabel(row.day.date)} {dayLabel(row.day.date)}
                  </button>
                </th>
                {cells(row.day, row)}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><th scope="row">{tr("common:total")}</th>{cells(summary, time)}</tr>
          </tfoot>
        </table>
      </div>
      <p className="muted weekly-hint">{tr("weekly:dailyHelp")}</p>
      {mine && <p className="muted weekly-hint">{tr("weekly:actualHelp")}</p>}
    </section>
  );
}
