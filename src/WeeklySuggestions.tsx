import { useState } from "react";
import type { CapacityIssue, Plan } from "../shared/capacity";
import {
  applyWeeklySuggestions,
  weeklySuggestions,
} from "../shared/weeklyPlanning";
import { saveWeeklyPlan } from "./weeklyPlanningData";
import { tr } from "./i18n";
import { fmt } from "./model";

export function WeeklySuggestions({
  plan,
  catalog,
  week,
  memberId,
  today,
  storageKey,
  raw,
  catalogRaw,
  selected,
  onApplied,
  onSaved,
}: {
  plan: Plan;
  catalog: CapacityIssue[];
  week: string;
  memberId: string;
  today: string;
  storageKey: string;
  raw: string | null;
  catalogRaw: string | null;
  selected: string[];
  onApplied: () => void;
  onSaved: (plan: Plan) => void;
}) {
  // A preview belongs to the selection and the saved data it was made from; changing either hides it
  // instead of leaving an Apply button that can only fail.
  const sourceKey = JSON.stringify([selected, raw, catalogRaw, today]);
  const [made, setMade] = useState<{
    source: string;
    result: ReturnType<typeof weeklySuggestions>;
  } | null>(null);
  const preview = made?.source === sourceKey ? made.result : null;
  const [failure, setFailure] = useState<{ source: string; text: string } | null>(null);
  const error = failure?.source === sourceKey ? failure.text : "";
  const setError = (text: string) => setFailure(text ? { source: sourceKey, text } : null);
  function apply() {
    if (!preview?.suggestions.length) return;
    try {
      const current = weeklySuggestions(
        plan,
        catalog,
        week,
        memberId,
        selected,
        today,
      );
      if (JSON.stringify(current) !== JSON.stringify(preview))
        throw Error("weekly:stale");
      const next = applyWeeklySuggestions(plan, preview.suggestions, week);
      saveWeeklyPlan(localStorage, storageKey, raw, next, catalogRaw);
      setMade(null);
      onApplied();
      onSaved(next);
    } catch (reason) {
      setMade(null);
      setError(
        tr(
          reason instanceof Error && reason.message.startsWith("weekly:")
            ? reason.message
            : "weekly:saveFailed",
        ),
      );
    }
  }
  const planned = new Set(preview ? [...preview.suggestions.map((row) => row.issue), ...preview.unfilled.map((row) => row.issue)] : []);
  const skippedNoEstimate = preview ? selected.filter((key) => preview.noEstimate.includes(key)) : [];
  const skippedCovered = preview ? selected.filter((key) => !planned.has(key) && !preview.noEstimate.includes(key)) : [];
  return (
    <div className="weekly-suggestions">
      <div className="weekly-queue-actions">
        <span role="status">{tr("weekly:selectedCount")}: {selected.length}</span>
        <button
          type="button"
          className="button-primary"
          disabled={!selected.length}
          onClick={() => {
            setMade({
              source: sourceKey,
              result: weeklySuggestions(plan, catalog, week, memberId, selected, today),
            });
            setError("");
          }}
        >
          {tr("weekly:preview")}
        </button>
      </div>
      <p className="muted">{tr("weekly:suggestHelp")}</p>
      {error && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
      {preview && (
        <div className="weekly-preview" role="region" aria-label={tr("weekly:preview")}>
          {!preview.suggestions.length && <p>{tr("weekly:noSuggestions")}</p>}
          <ul>
            {preview.suggestions.map((row, index) => (
              <li key={index}>
                {row.date} · {row.issue} · {fmt(row.minutes * 60)}
              </li>
            ))}
          </ul>
          {!!preview.unfilled.length && (
            <>
              <h3>{tr("weekly:unfilled")}</h3>
              <ul>
                {preview.unfilled.map((row) => (
                  <li key={row.issue}>
                    {row.issue} · {fmt(row.minutes * 60)}
                  </li>
                ))}
              </ul>
            </>
          )}
          {!!(skippedNoEstimate.length || skippedCovered.length) && (
            <>
              <h3>{tr("weekly:skippedTitle")}</h3>
              <ul>
                {skippedNoEstimate.map((key) => (
                  <li key={key}>{key} · {tr("weekly:skippedNoEstimate")}</li>
                ))}
                {skippedCovered.map((key) => (
                  <li key={key}>{key} · {tr("weekly:skippedCovered")}</li>
                ))}
              </ul>
            </>
          )}
          <p className="muted">{tr("weekly:previewHelp")}</p>
          <div className="weekly-actions">
            <button type="button" onClick={() => setMade(null)}>
              {tr("weekly:cancel")}
            </button>
            <button type="button" className="button-primary" disabled={!preview.suggestions.length} onClick={apply}>
              {tr("weekly:applySuggestions")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
