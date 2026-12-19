import { useEffect, useState } from "react";
import { tr } from "./i18n";
import type { User } from "./model";

type Notes = { goal: string; decisions: string; blockers: string };
const empty: Notes = { goal: "", decisions: "", blockers: "" };

export function WeeklyNotes({
  user,
  week,
}: {
  user: User | null;
  week: string;
}) {
  const key = `ja-weekly-planning-v1:${user?.site || "offline"}:${user?.id || "local"}:${week}`;
  const [notes, setNotes] = useState<Notes>(empty);
  useEffect(() => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(key) || "null");
      setNotes(
        value &&
          typeof value === "object" &&
          ["goal", "decisions", "blockers"].every(
            (field) =>
              typeof (value as Record<string, unknown>)[field] === "string",
          )
          ? (value as Notes)
          : empty,
      );
    } catch {
      setNotes(empty);
    }
  }, [key]);
  function change(field: keyof Notes, value: string) {
    const next = { ...notes, [field]: value };
    setNotes(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* Keep notes for this session. */
    }
  }
  return (
    <section className="workspace-card weekly-notes">
      <h2>{tr("weekly:meetingNotes")}</h2>
      <p className="muted">{tr("weekly:notesHelp")}</p>
      {(["goal", "decisions", "blockers"] as const).map((field) => (
        <label key={field}>
          {tr(`weekly:${field}`)}
          <textarea
            rows={3}
            maxLength={4000}
            value={notes[field]}
            onChange={(event) => change(field, event.target.value)}
          />
        </label>
      ))}
    </section>
  );
}
