import { CalendarDays, ChevronLeft, ChevronRight, Database, RefreshCw, UserRound, UsersRound } from "lucide-react";
import { shift, validDate } from "../shared/capacity";
import type { WeeklySummary } from "../shared/weeklyPlanning";
import type { CatalogMeta } from "./capacityPersistence";
import { weekdayLabel, weekLabel } from "./capacityUi";
import { language, tr } from "./i18n";
import { monday } from "./model";
import { fullDay, hours } from "./weeklyUi";

export function WeeklyToolbar({ week, today, mine, connected, group, groups, meta, pending,
  onWeek, onScope, onGroup, reload, goToSchedule }: {
  week: string;
  today: string;
  mine: boolean;
  connected: boolean;
  group: string;
  groups: string[];
  meta: CatalogMeta | null;
  pending?: number;
  onWeek: (value: string) => void;
  onScope: (value: boolean) => void;
  onGroup: (value: string) => void;
  reload: () => void;
  goToSchedule: () => void;
}) {
  const current = monday(today);
  const loaded = meta && Number.isFinite(Date.parse(meta.at))
    ? new Date(meta.at).toLocaleString(language, { dateStyle: "short", timeStyle: "short" })
    : tr("weekly:unknownSnapshot");

  return (
    <div className="workspace-card weekly-toolbar">
      <div className="weekly-toolbar-row">
        <div className="weekly-week-nav">
          <button type="button" aria-label={tr("calendar:last")} title={tr("calendar:last")}
            onClick={() => onWeek(shift(week, -7))}><ChevronLeft aria-hidden="true" /></button>
          <input type="date" aria-label={tr("weekly:week")} title={tr("weekly:week")} value={week}
            onChange={(event) => { if (validDate(event.target.value)) onWeek(monday(event.target.value)); }} />
          <button type="button" aria-label={tr("weekly:forward")} title={tr("weekly:forward")}
            onClick={() => onWeek(shift(week, 7))}><ChevronRight aria-hidden="true" /></button>
        </div>
        <div className="weekly-jump">
          <button type="button" aria-pressed={week === current} onClick={() => onWeek(current)}>{tr("weekly:thisWeek")}</button>
          <button type="button" aria-pressed={week === shift(current, 7)} onClick={() => onWeek(shift(current, 7))}>{tr("weekly:nextWeek")}</button>
        </div>
        {connected && (
          <div className="weekly-scope" role="group" aria-label={tr("weekly:scope")}>
            <button type="button" aria-pressed={mine} onClick={() => onScope(true)}>
              <UserRound aria-hidden="true" />{tr("weekly:mine")}
            </button>
            <button type="button" aria-pressed={!mine} onClick={() => onScope(false)}>
              <UsersRound aria-hidden="true" />{tr("weekly:teamScope")}
            </button>
          </div>
        )}
        {!mine && (
          <select aria-label={tr("weekly:team")} value={group} onChange={(event) => onGroup(event.target.value)}>
            <option value="">{tr("weekly:allTeams")}</option>
            {groups.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        )}
        <button type="button" className="weekly-schedule" onClick={goToSchedule}>
          <CalendarDays aria-hidden="true" />{tr("weekly:openSchedule")}
        </button>
      </div>
      <div className="weekly-source">
        <details>
          <summary>
            <Database aria-hidden="true" />
            {meta ? <span>{tr(`weekly:source_${meta.source}`)} · {loaded}</span> : tr("weekly:howItWorks")}
          </summary>
          <div className="weekly-explanation">
            {meta?.query && <p>JQL · {meta.query}</p>}
            <p>{tr("weekly:scopeHelp")}</p>
            <p>{tr("weekly:remainingHelp")}</p>
            {mine && <p>{tr("weekly:queueHelp")}</p>}
          </div>
        </details>
        {pending !== undefined && <small>{tr("weekly:unsynced")} <b>{pending}</b></small>}
        <button type="button" className="plain" onClick={reload}><RefreshCw aria-hidden="true" />{tr("weekly:refresh")}</button>
      </div>
    </div>
  );
}

export function WeeklyOverview({ summary, week, today, selectedDate, onSelect }: {
  summary: WeeklySummary;
  week: string;
  today: string;
  selectedDate: string;
  onSelect: (date: string) => void;
}) {
  return (
    <section className="workspace-card weekly-overview" aria-label={tr("weekly:dailyPlan")}>
      <div className="weekly-section-head">
        <h2>{weekLabel(week)}</h2>
        <dl className="weekly-totals">
          <div><dt>{tr("weekly:allocated")}</dt><dd>{hours(summary.allocated)} / {hours(summary.capacity)}</dd></div>
          <div><dt>{tr("weekly:available")}</dt><dd>{hours(summary.gap)}</dd></div>
          {week < today && today <= shift(week, 6) &&
            <div><dt>{tr("weekly:openFromToday")}</dt><dd>{hours(summary.openMinutes)}</dd></div>}
          <div className={summary.excess ? "weekly-danger" : ""}>
            <dt>{tr("weekly:excess")}</dt>
            <dd>{hours(summary.excess)}
              {summary.members.length > 1 && !!summary.overloaded.length &&
                <> · {summary.overloaded.length} {tr(summary.overloaded.length === 1 ? "weekly:personCount" : "capacity:peopleCount")}</>}
            </dd>
          </div>
        </dl>
      </div>
      <div className="weekly-day-strip" role="group" aria-label={tr("calendar:chooseDate")}>
        {summary.days.map(({ date, allocated, capacity, gap, excess }) => {
          const ratio = capacity ? Math.min(1, allocated / capacity) : allocated ? 1 : 0;
          const off = !allocated && !capacity;
          const state = off ? tr("weekly:dayOff") : gap ? tr("weekly:free").replace("{time}", hours(gap))
            : !excess ? tr("weekly:full") : "";
          const over = excess ? tr("weekly:over").replace("{time}", hours(excess)) : "";
          const current = today === date;
          return (
            <button type="button" key={date} className="weekly-day"
              data-level={excess ? "over" : off ? "off" : gap ? "open" : "full"}
              aria-pressed={date === selectedDate} aria-current={current ? "date" : undefined}
              aria-label={[fullDay(date), current && tr("calendar:today"), tr("weekly:allocated") + " " + hours(allocated),
                tr("weekly:capacity") + " " + hours(capacity), state, over].filter(Boolean).join(", ")}
              onClick={() => onSelect(date)}>
              <span className="weekly-day-name">
                <span>{weekdayLabel(date)}</span> <b>{Number(date.slice(-2))}</b>
                {current && <span className="weekly-today">{tr("calendar:today")}</span>}
              </span>
              <span className="weekly-day-hours"><strong>{hours(allocated)}</strong> / {hours(capacity)}</span>
              <span className="weekly-track" aria-hidden="true"><span style={{ width: `${ratio * 100}%` }} /></span>
              <span className="weekly-day-state">{state}{state && over && " · "}{over && <b>{over}</b>}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
