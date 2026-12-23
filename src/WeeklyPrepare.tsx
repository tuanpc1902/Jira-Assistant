import { useEffect, useMemo, useState } from "react";
import type { CapacityIssue, Plan } from "../shared/capacity";
import type { weeklyPrepQueue, WeeklySummary } from "../shared/weeklyPlanning";
import { WeeklyQueue } from "./WeeklyQueue";
import { WeeklySuggestions } from "./WeeklySuggestions";
import type { PlanIssue } from "./weeklyUi";

// Both the queue and the preview use the same selection. Retain it when the catalog
// is refreshed, but never reselect an issue that left the queue and later returned.
export function WeeklyPrepare({
  plan, catalog, summary, queue, week, today, memberId, raw, catalogRaw,
  openIssue, onPlan, onSave,
}: {
  plan: Plan;
  catalog: CapacityIssue[];
  summary: WeeklySummary;
  queue: ReturnType<typeof weeklyPrepQueue>;
  week: string;
  today: string;
  memberId: string;
  raw: string | null;
  catalogRaw: string | null;
  openIssue: (key: string) => void;
  onPlan: PlanIssue;
  onSave: (next: Plan) => void;
}) {
  const [picked, setSelected] = useState<string[]>([]);
  const inQueue = useMemo(() => new Set(queue.map((row) => row.issue.key)), [queue]);
  const selected = useMemo(() => picked.filter((key) => inQueue.has(key)), [picked, inQueue]);
  useEffect(() => {
    if (picked.length !== selected.length) setSelected(selected);
  }, [picked, selected]);

  return (
    <WeeklyQueue
      summary={summary}
      week={week}
      today={today}
      openIssue={openIssue}
      onPlan={onPlan}
      selected={selected}
      onToggleMany={(keys, on) => {
        const next = new Set(selected);
        for (const key of keys) {
          if (on) next.add(key);
          else next.delete(key);
        }
        setSelected([...next]);
      }}
      queue={queue}
    >
      <WeeklySuggestions
        plan={plan}
        catalog={catalog}
        days={summary.days}
        week={week}
        memberId={memberId}
        today={today}
        raw={raw}
        catalogRaw={catalogRaw}
        selected={selected}
        onSave={(next) => { onSave(next); setSelected([]); }}
      />
    </WeeklyQueue>
  );
}
