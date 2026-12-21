import { useState } from "react";
import type { CapacityIssue, Plan } from "../shared/capacity";
import { weeklyPrepQueue, type WeeklyQueueStatus } from "../shared/weeklyPlanning";
import type { CatalogMeta } from "./capacityPersistence";
import { WeeklyQueue } from "./WeeklyQueue";
import { WeeklySuggestions } from "./WeeklySuggestions";

// The ranked queue and the schedule preview share one selection: tick tickets, preview, apply.
export function WeeklyPrepare({
  status,
  plan,
  catalog,
  meta,
  week,
  today,
  memberId,
  storageKey,
  raw,
  catalogRaw,
  openIssue,
  canOpen,
  onSaved,
}: {
  status: WeeklyQueueStatus;
  plan: Plan | null;
  catalog: CapacityIssue[];
  meta: CatalogMeta;
  week: string;
  today: string;
  memberId: string;
  storageKey: string;
  raw: string | null;
  catalogRaw: string | null;
  openIssue: (key: string) => void;
  canOpen: boolean;
  onSaved: (plan: Plan) => void;
}) {
  const [picked, setSelected] = useState<string[]>([]);
  const ready = status === "ready" && !!plan;
  const queue = ready ? weeklyPrepQueue(plan, catalog, week, memberId, today) : [];
  // Keep ticks across refreshes, but drop tickets that left the queue (done, reassigned, removed).
  const inQueue = new Set(queue.map((row) => row.issue.key));
  const selected = picked.filter((key) => inQueue.has(key));
  return (
    <WeeklyQueue
      status={status}
      meta={meta}
      openIssue={openIssue}
      canOpen={canOpen}
      selected={selected}
      onToggleMany={(keys, on) =>
        setSelected(() => (on ? [...new Set([...selected, ...keys])] : selected.filter((key) => !keys.includes(key))))}
      queue={queue}
    >
      {ready && (
        <WeeklySuggestions
          plan={plan}
          catalog={catalog}
          week={week}
          memberId={memberId}
          today={today}
          storageKey={storageKey}
          raw={raw}
          catalogRaw={catalogRaw}
          selected={selected}
          onApplied={() => setSelected([])}
          onSaved={onSaved}
        />
      )}
    </WeeklyQueue>
  );
}
