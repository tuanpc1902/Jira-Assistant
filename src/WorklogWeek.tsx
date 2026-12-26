import { ChevronLeft, ChevronRight } from "lucide-react";
import { tr } from "./i18n";
import {
  add,
  day as logDay,
  dateVN,
  fmt,
  short,
  total,
  weekdays,
  type Log,
} from "./model";

export function WorklogWeek({
  date,
  today,
  days,
  logs,
  weektime,
  readyState,
  loading,
  changeDate,
}: {
  date: string;
  today: string;
  days: string[];
  logs: Log[];
  weektime: number;
  readyState: boolean;
  loading: boolean;
  changeDate: (date: string) => void;
}) {
  const first = days[0];
  const progress = Math.min(1, weektime / 144000);
  return (
    <section className="workspace-card week">
      <div className="between weekhead">
        <div className="row datepicker">
          <button
            className="icon"
            aria-label={tr("calendar:last")}
            onClick={() => changeDate(add(date, -7))}
          >
            <ChevronLeft />
          </button>
          <strong>
            {short(first)} - {dateVN(days[6])}
          </strong>
          <button
            className="icon"
            aria-label={tr("calendar:nextWeek")}
            onClick={() => changeDate(add(date, 7))}
          >
            <ChevronRight />
          </button>
          <button className="today" onClick={() => changeDate(today)}>
            {tr("calendar:today")}
          </button>
        </div>
        <div className="row legend">
          <i />
          {tr("worklog:logged")} <i />
          {tr("worklog:draft")}
        </div>
      </div>
      <div className="weekbody">
        <div className="metric">
          <div
            className="ring"
            style={{
              background: `conic-gradient(var(--accent) ${progress * 360}deg,var(--border) 0deg)`,
            }}
          >
            <div>
              {readyState ? "-" : Math.round((100 * weektime) / 144000) + "%"}
            </div>
          </div>
          <div>
            <small>{tr("worklog:loggedWeek")}</small>
            <div className="hours">
              {readyState ? "-" : fmt(weektime)} <span>/ 40h</span>
            </div>
            <small>
              {readyState
                ? loading
                  ? null
                  : tr("connect:unsynced")
                : weektime < 144000
                  ? tr("worklog:left") + " " + fmt(144000 - weektime)
                  : tr("worklog:target")}
            </small>
          </div>
        </div>
        <div className="days">
          {days.map((day, index) => {
            const rows = logs.filter((log) => logDay(log.start) === day);
            const logged = total(rows.filter((log) => log.synced));
            const all = total(rows);
            return (
              <button
                key={day}
                title={`${dateVN(day)} ${tr("worklog:loggedHint")} ${fmt(logged)} ${tr("worklog:draftHint")} ${fmt(all - logged)}`}
                className={
                  "day " +
                  (date === day ? "on " : "") +
                  (index > 4 ? "offday" : "")
                }
                onClick={() => changeDate(day)}
              >
                <span>
                  {weekdays()[index]} <b>{Number(day.slice(-2))}</b>
                </span>
                <div className="track">
                  <i style={{ width: Math.min(100, logged / 288) + "%" }} />
                  <i
                    style={{
                      width:
                        Math.max(
                          0,
                          Math.min(100 - logged / 288, (all - logged) / 288),
                        ) + "%",
                    }}
                  />
                </div>
                <strong>{readyState ? "-" : all ? fmt(all) : "-"}</strong>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
