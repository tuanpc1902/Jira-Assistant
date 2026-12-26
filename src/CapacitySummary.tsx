import { tr } from "./i18n";
import { percent, shift, type Plan } from "../shared/capacity";
import type { selectCapacityData } from "./capacitySelectors";

const c = (key: string) => tr("capacity:" + key);
const hours = (minutes: number) => `${Number((minutes / 60).toFixed(2))}h`;

export function CapacitySummary({
  plan,
  week,
  selection,
}: {
  plan: Plan;
  week: string;
  selection: ReturnType<typeof selectCapacityData>;
}) {
  const {
    totalBooked,
    totalCapacity,
    overs,
    unplanned,
    risks,
    visibleBooked,
    comparisonCandidates,
    currentActual,
    actualRows,
  } = selection;
  return (
    <>
      <div className="cp-kpis">
        {[
          [c("booked"), hours(totalBooked)],
          [c("capacity"), hours(totalCapacity)],
          [c("utilization"), percent(totalBooked, totalCapacity)],
          [c("over"), String(overs.length)],
          [c("unplanned"), String(unplanned.length)],
          [c("atRisk"), String(risks.size)],
        ].map(([label, value]) => (
          <article key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
          </article>
        ))}
      </div>
      <p className="muted cp-hint">
        {c("kpiScope")} {c("visibleBooked")}: {hours(visibleBooked)}.
      </p>
      {comparisonCandidates.length > 100 && (
        <p className="muted cp-message">
          {c("actualPartial")} ({comparisonCandidates.length - 100})
        </p>
      )}
      {currentActual && (
        <section className="workspace-card cp-reconciliation">
          <div className="cp-panel-head">
            <h2>{c("planActual")}</h2>
            <span>
              {week} · {shift(week, 6)}
            </span>
          </div>
          <p className="muted">{c("actualNote")}</p>
          <div
            className="cp-matrix-scroll"
            tabIndex={0}
            role="region"
            aria-label={c("planActual")}
          >
            <table className="cp-matrix">
              <thead>
                <tr>
                  <th>{c("person")}</th>
                  <th>{c("issue")}</th>
                  <th>{c("planned")}</th>
                  <th>{c("actual")}</th>
                  <th>{c("variance")}</th>
                </tr>
              </thead>
              <tbody>
                {actualRows.map((row) => {
                  const person =
                    plan.members.find((m) => m.id === row.member)?.name ||
                    currentActual.names[row.member] ||
                    row.member;
                  return (
                    <tr key={`${row.member}-${row.issue}`}>
                      <th scope="row">{person}</th>
                      <td>{row.issue}</td>
                      <td>{hours(row.planned)}</td>
                      <td>{hours(row.actual)}</td>
                      <td>{hours(row.actual - row.planned)}</td>
                    </tr>
                  );
                })}
                {!actualRows.length && (
                  <tr>
                    <td colSpan={5}>{c("actualEmpty")}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
