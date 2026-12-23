import { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { WeeklySummary } from "../shared/weeklyPlanning";
import { dayLabel, weekdayLabel, weekLabel } from "./capacityUi";
import { tr } from "./i18n";
import type { User } from "./model";
import { useCopyFeedback } from "./useCopyFeedback";
import { hours } from "./weeklyUi";

const fields = ["goal", "decisions", "blockers"] as const;
type Notes = Record<(typeof fields)[number], string>;
const empty: Notes = { goal: "", decisions: "", blockers: "" };

function readNotes(key: string) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return { notes: empty, raw };
    const value = JSON.parse(raw);
    if (value && fields.every((field) => typeof value[field] === "string"))
      return { notes: value as Notes, raw };
  } catch { /* Leave unreadable notes intact. */ }
  return { notes: empty, raw: undefined };
}

function meetingText(week: string, notes: Notes, scope: string, summary?: WeeklySummary) {
  const lines = [`${tr("weekly:title")} · ${weekLabel(week)} · ${scope}`];
  if (summary) {
    lines.push(`${tr("weekly:allocated")} ${hours(summary.allocated)} / ${hours(summary.capacity)} · ${tr("weekly:available")} ${hours(summary.gap)} · ${tr("weekly:excess")} ${hours(summary.excess)}`);
    for (const day of summary.days) {
      if (!day.allocated && !day.capacity) continue;
      const tickets = [...new Set(day.rows.map((row) => row.issue))];
      lines.push([`${weekdayLabel(day.date)} ${dayLabel(day.date)}`, `${hours(day.allocated)} / ${hours(day.capacity)}`,
        tickets.join(", ")].filter(Boolean).join(" · "));
    }
  }
  for (const field of fields) {
    if (notes[field].trim()) lines.push("", tr(`weekly:${field}`), notes[field].trim());
  }
  return lines.join("\n");
}

export function WeeklyNotes({ user, week, scope, summary }: {
  user: User | null;
  week: string;
  scope: string;
  summary?: WeeklySummary;
}) {
  const key = `ja-weekly-planning-v1:${user?.site || "offline"}:${user?.id || "local"}:${week}`;
  const [saved, setSaved] = useState(() => readNotes(key));
  const [failure, setFailure] = useState(saved.raw === undefined ? "weekly:notesInvalid" : "");
  const text = meetingText(week, saved.notes, scope, summary);
  const feedback = useCopyFeedback(text);
  function change(field: keyof Notes, value: string) {
    const notes = { ...saved.notes, [field]: value };
    setSaved({ ...saved, notes });
    if (saved.raw === undefined) return;
    try {
      if (localStorage.getItem(key) !== saved.raw) {
        setFailure("weekly:notesConflict");
        return;
      }
      const raw = JSON.stringify(notes);
      localStorage.setItem(key, raw);
      setSaved({ notes, raw });
      setFailure("");
    } catch {
      setFailure("weekly:notesFailed");
    }
  }
  return (
    <section className="workspace-card weekly-notes">
      <div className="weekly-section-head">
        <h2>{tr("weekly:meetingNotes")}</h2>
        <button type="button" aria-live="polite" onClick={() => void feedback.copy()}>
          {feedback.status === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {tr(feedback.status === "copied" ? "common:copied" : "weekly:copySummary")}
        </button>
      </div>
      <p className="muted weekly-hint">{tr("weekly:notesHelp")}</p>
      {failure && <p className="warn" role="alert">{tr(failure)}</p>}
      {feedback.status === "error" && <p className="warn" role="alert">{tr("common:clipboard")}</p>}
      <div className="weekly-notes-grid">
        <div>
          {fields.map((field) => (
            <label key={field}>
              {tr(`weekly:${field}`)}
              <textarea rows={3} maxLength={4000} value={saved.notes[field]} onChange={(event) => change(field, event.target.value)} />
            </label>
          ))}
        </div>
        <div>
          <h3>{tr("weekly:summaryPreview")}</h3>
          <pre tabIndex={0}>{text}</pre>
        </div>
      </div>
    </section>
  );
}
