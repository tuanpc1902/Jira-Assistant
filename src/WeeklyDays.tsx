import { useEffect, useState } from "react";
import { api, day, errorText, fmt, local, type Log, type User } from "./model";
import { shift } from "../shared/capacity";
import type { weeklyPlanningSummary } from "../shared/weeklyPlanning";
import { language, tr } from "./i18n";

export function WeeklyDays({
  summary,
  user,
  week,
  mine,
  drafts,
  openDay,
}: {
  summary: ReturnType<typeof weeklyPlanningSummary>;
  user: User | null;
  week: string;
  mine: boolean;
  drafts: Log[];
  openDay: (date: string) => void;
}) {
  const dateLabel = (date: string) =>
    new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-US", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(date + "T12:00:00"));
  const identity = `${user?.site}:${user?.id}:${week}`;
  const [actual, setActual] = useState<{
    identity: string;
    logs: Log[];
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    setError("");
    setActual(null);
    if (!user || !mine || !reload) {
      setLoading(false);
      return;
    }
    setLoading(true);
    api<Log[]>("week", {
      scope: user.scope,
      start: local(week),
      end: local(shift(week, 7)),
    })
      .then((logs) => {
        if (active) setActual({ identity, logs });
      })
      .catch((reason: unknown) => {
        if (active) setError(errorText(reason));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the scope identifies the session
  }, [identity, user?.scope, mine, reload, week]);
  const logs =
    actual?.identity === identity && !loading && !error ? actual.logs : null;
  return (
    <section className="workspace-card weekly-days">
      <div className="weekly-section-head">
        <h2>{tr("weekly:dailyPlan")}</h2>
        {mine && (
          <button
            type="button"
            disabled={!user || loading}
            onClick={() => setReload((n) => n + 1)}
          >
            {tr(loading ? "weekly:loadingActual" : "weekly:loadActual")}
          </button>
        )}
      </div>
      <p className="muted">{tr("weekly:dailyHelp")}</p>
      {mine && <p className="muted">{tr("weekly:actualHelp")}</p>}
      {error && (
        <p role="alert" className="warn">
          {error}
        </p>
      )}
      <div
        className="weekly-table-scroll"
        tabIndex={0}
        role="region"
        aria-label={tr("weekly:dailyPlan")}
      >
        <table className="weekly-day-table">
          <thead>
            <tr>
              {[
                "date",
                "capacity",
                "allocated",
                "gap",
                "excess",
                ...(mine ? ["logged", "draftHours", "logGap"] : []),
              ].map((key) => (
                <th key={key} scope="col">
                  {tr(`weekly:${key}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {summary.days.map((row) => {
              const logged = logs
                ?.filter((log) => log.synced && day(log.start) === row.date)
                .reduce((sum, log) => sum + log.seconds, 0);
              const draft = drafts
                .filter((log) => !log.synced && day(log.start) === row.date)
                .reduce((sum, log) => sum + log.seconds, 0);
              return (
                <tr key={row.date}>
                  <th scope="row">
                    <button
                      type="button"
                      className="plain"
                      onClick={() => openDay(row.date)}
                    >
                      {dateLabel(row.date)}
                    </button>
                  </th>
                  <td>{fmt(row.capacity * 60)}</td>
                  <td>{fmt(row.allocated * 60)}</td>
                  <td className={row.gap ? "weekly-attention" : ""}>
                    {fmt(row.gap * 60)}
                  </td>
                  <td className={row.excess ? "weekly-attention" : ""}>
                    {fmt(row.excess * 60)}
                  </td>
                  {mine && (
                    <>
                      <td>{logged === undefined ? "–" : fmt(logged)}</td>
                      <td>{fmt(draft)}</td>
                      <td>
                        {logged === undefined
                          ? "–"
                          : fmt(Math.max(0, row.capacity * 60 - logged))}
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="weekly-day-issues">
        {summary.days
          .filter((row) => row.rows.length)
          .map((row) => (
            <details key={row.date}>
              <summary>
                {dateLabel(row.date)} · {fmt(row.allocated * 60)}
              </summary>
              <ul>
                {row.rows.map((allocation) => (
                  <li key={allocation.id}>
                    {allocation.issue} ·{" "}
                    {
                      summary.members.find(
                        (member) => member.id === allocation.member,
                      )?.name
                    }{" "}
                    · {fmt(allocation.minutes * 60)}
                  </li>
                ))}
              </ul>
            </details>
          ))}
      </div>
    </section>
  );
}
