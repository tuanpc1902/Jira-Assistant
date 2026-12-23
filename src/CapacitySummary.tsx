import { tr } from "./i18n";
import { percent } from "../shared/capacity";
import type { selectCapacityData } from "./capacitySelectors";
import { hours } from "./capacityUi";

const c = (key: string) => tr("capacity:" + key);

export function CapacitySummary({
  selection,
}: {
  selection: ReturnType<typeof selectCapacityData>;
}) {
  const { totalBooked, totalCapacity, overs, unplanned, risks, visibleBooked } =
    selection;
  const figures = [
    { label: c("booked"), value: hours(totalBooked) },
    { label: c("capacity"), value: hours(totalCapacity) },
    { label: c("utilization"), value: percent(totalBooked, totalCapacity) },
    {
      label: c("overPeople"),
      value: String(overs.length),
      alert: overs.length > 0,
    },
    { label: c("unplanned"), value: String(unplanned.length) },
    {
      label: c("atRisk"),
      value: String(risks.size),
      alert: risks.size > 0,
      help: c("atRiskHelp"),
    },
  ];
  return (
    <div className="cp-summary">
      <dl className="cp-kpis">
        {figures.map(({ label, value, alert, help }) => (
          <div
            key={label}
            className={alert ? "cp-kpi-alert" : undefined}
            title={help}
          >
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {/* The totals cover everything planned for these people, so say so only when a filter hides some of it. */}
      {visibleBooked !== totalBooked && (
        <p className="muted">
          {c("kpiScope")} {c("visibleBooked")}: {hours(visibleBooked)}.
        </p>
      )}
    </div>
  );
}
