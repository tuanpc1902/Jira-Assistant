import { X } from "lucide-react";
import { tr } from "./i18n";
import type { Plan } from "../shared/capacity";
import type { selectCapacityData } from "./capacitySelectors";
import { hours, weekLabel } from "./capacityUi";

const c = (key: string) => tr("capacity:" + key);

// Planned hours next to Jira worklogs for the selected week, person and issue.
export function CapacityComparison({
  plan,
  week,
  selection,
  onClose,
}: {
  plan: Plan;
  week: string;
  selection: ReturnType<typeof selectCapacityData>;
  onClose: () => void;
}) {
  const { currentActual, actualRows, comparisonCandidates, actualKeys } =
    selection;
  if (!currentActual) return null;
  const skipped = comparisonCandidates.length - actualKeys.length;
  return (
    <section className="workspace-card cp-reconciliation">
      <div className="cp-view-bar">
        <h2>{c("planActual")}</h2>
        <span className="muted">{weekLabel(week)}</span>
        <button
          type="button"
          className="icon"
          title={c("closeComparison")}
          aria-label={c("closeComparison")}
          onClick={onClose}
        >
          <X />
        </button>
      </div>
      <p className="cp-view-note">
        {c("actualNote")}
        {skipped > 0 && ` ${c("actualPartial")} ${skipped}.`}
      </p>
      {actualRows.length ? (
        <div
          className="cp-scroll"
          tabIndex={0}
          role="region"
          aria-label={c("planActual")}
        >
          <table className="cp-matrix">
            <thead>
              <tr>
                <th>{c("person")}</th>
                <th>{c("issue")}</th>
                <th className="cp-number">{c("planned")}</th>
                <th className="cp-number">{c("actual")}</th>
                <th className="cp-number">{c("variance")}</th>
              </tr>
            </thead>
            <tbody>
              {actualRows.map((row) => (
                <tr key={`${row.member}-${row.issue}`}>
                  <th scope="row">
                    {plan.members.find((m) => m.id === row.member)?.name ||
                      currentActual.names[row.member] ||
                      row.member}
                  </th>
                  <td>{row.issue}</td>
                  <td className="cp-number">{hours(row.planned)}</td>
                  <td className="cp-number">{hours(row.actual)}</td>
                  <td className="cp-number">
                    {row.actual > row.planned ? "+" : ""}
                    {hours(row.actual - row.planned)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="cp-view-empty">{c("actualEmpty")}</p>
      )}
    </section>
  );
}
