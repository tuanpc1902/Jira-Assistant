import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, CheckCircle2, CircleAlert, Undo2, X } from "lucide-react";
import { shift, validDate, type Plan } from "../shared/capacity";
import { weeklyPlanningSummary, weeklyPrepQueue, weeklyQueueStatus, type WeeklySummary } from "../shared/weeklyPlanning";
import { catalogChangedEvent } from "./capacityCatalog";
import { tr } from "./i18n";
import { day, monday, type Log, type User } from "./model";
import { ReportTabs } from "./ReportTabs";
import { WeeklyDailyAssistant } from "./WeeklyDailyAssistant";
import { WeeklyDays } from "./WeeklyDays";
import { WeeklyDecisions } from "./WeeklyDecisions";
import { WeeklyHours, useWeeklyHours } from "./WeeklyHours";
import { WeeklyNotes } from "./WeeklyNotes";
import { WeeklyOverview, WeeklyToolbar } from "./WeeklyOverview";
import { WeeklyPrepare } from "./WeeklyPrepare";
import { WeeklyQuickPlan, type SelectedWeeklyIssue } from "./WeeklyQuickPlan";
import { readWeeklyCache, saveWeeklyPlan } from "./weeklyPlanningData";
import type { PlanIssue } from "./weeklyUi";
import "./report-navigation.css";
import "./weekly-planning.css";

type WeeklyProps = {
  user: User | null;
  drafts: Log[];
  openDay: (date: string) => void;
  openIssue: (key: string) => void;
  goToWork: () => void;
  goToSchedule: () => void;
};
type Cache = ReturnType<typeof readWeeklyCache>;
type View = "day" | "prepare" | "review" | "hours" | "notes";
type Notice = {
  message: string;
  error?: boolean;
  undo?: { previous: Plan; expected: string; catalogRaw: string | null };
};

const messages = {
  noPlan: "weekly:noPlan",
  planInvalid: "weekly:invalidPlan",
  unmatched: "weekly:unmatched",
  catalogMissing: "weekly:missingCatalog",
  catalogInvalid: "weekly:invalidCatalog",
};

export function WeeklyPlanning(props: WeeklyProps) {
  const { user, goToWork, goToSchedule } = props;
  const site = user?.site || "offline";
  const storageKey = `ja-capacity-v1:${site}:${user?.id || "local"}`;
  const weekKey = storageKey + ":selected-week";
  const groupKey = storageKey + ":selected-group";
  const today = day(Date.now());
  const [week, setWeek] = useState(() => {
    const saved = localStorage.getItem(weekKey);
    return saved && validDate(saved) ? monday(saved) : monday(today);
  });
  const [group, setGroup] = useState(() => localStorage.getItem(groupKey) || "");
  const [mine, setMine] = useState(!!user);
  const [view, setView] = useState<View>("day");
  const [cache, setCache] = useState(() => readWeeklyCache(localStorage, storageKey, site));
  const [notice, setNotice] = useState<Notice | null>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  const { plan, catalog, meta } = cache;

  useEffect(() => {
    try {
      localStorage.setItem(weekKey, week);
    } catch { /* Keep the week in this session. */ }
  }, [weekKey, week]);
  useEffect(() => {
    try {
      localStorage.setItem(groupKey, group);
    } catch { /* Keep the group in this session. */ }
  }, [groupKey, group]);

  useEffect(() => {
    const reload = () => {
      setCache(readWeeklyCache(localStorage, storageKey, site));
      setNotice(null);
    };
    const sync = (event: StorageEvent) => {
      if (event.key === null || [storageKey, storageKey + ":catalog", storageKey + ":catalog-meta"].includes(event.key))
        reload();
    };
    window.addEventListener("storage", sync);
    window.addEventListener(catalogChangedEvent, reload);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(catalogChangedEvent, reload);
    };
  }, [storageKey, site]);
  useEffect(() => {
    if (notice?.undo) undoButton.current?.focus();
  }, [notice]);

  const groups = [...new Set([...(plan?.members || []).map((member) => member.group), group].filter(Boolean))].sort();
  const status = weeklyQueueStatus({
    hasPlan: !!plan, planInvalid: cache.planInvalid,
    catalogMissing: cache.catalogMissing, catalogInvalid: cache.catalogInvalid,
    matched: !mine || !!plan?.members.some((member) => member.id === user?.id),
  });
  const summary = useMemo(() => plan && status !== "unmatched"
    ? weeklyPlanningSummary(plan, catalog, week, mine ? "" : group, mine ? user?.id : "", today)
    : null, [plan, catalog, week, mine, group, user?.id, today, status]);
  const scope = mine ? tr("weekly:mine") : group || tr("weekly:allTeams");
  function reload(feedback: Notice) {
    setCache(readWeeklyCache(localStorage, storageKey, site));
    setNotice(feedback);
  }
  function save(next: Plan) {
    if (!plan) throw Error("weekly:stale");
    const expected = saveWeeklyPlan(localStorage, storageKey, cache.raw, next, cache.catalogRaw);
    reload({ message: "weekly:saved", undo: { previous: plan, expected, catalogRaw: cache.catalogRaw } });
  }
  function undo() {
    if (!notice?.undo) return;
    const { previous, expected, catalogRaw } = notice.undo;
    try {
      // Restore both allocations and the pre-edit dirty set only while the full
      // snapshot still matches. Keep revisions unique for other open tabs.
      saveWeeklyPlan(localStorage, storageKey, expected, { ...previous, revision: crypto.randomUUID() }, catalogRaw);
      reload({ message: "weekly:undone" });
    } catch (reason) {
      if (reason instanceof Error && reason.message === "weekly:stale") reload({ message: "weekly:undoStale", error: true });
      else setNotice({ ...notice, message: "weekly:saveFailed", error: true });
    }
  }

  return (
    <div className="weekly-planning">
      <WeeklyToolbar week={week} today={today} mine={mine} connected={!!user} group={group} groups={groups}
        meta={plan && !cache.catalogInvalid && !cache.catalogMissing ? meta : null} pending={plan?.dirty.length}
        onWeek={(next) => { setWeek(next); setNotice(null); }}
        onScope={(value) => {
          setMine(value);
          if (!value && view === "prepare") setView("day");
          setNotice(null);
        }}
        onGroup={(value) => { setGroup(value); setNotice(null); }}
        reload={() => reload({ message: "weekly:reloaded" })} goToSchedule={goToSchedule} />
      {notice && <div className="weekly-notice" role={notice.error ? "alert" : "status"}>
        {notice.error ? <CircleAlert aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
        <span>{tr(notice.message)}</span>
        {notice.undo && <button type="button" ref={undoButton} onClick={undo}><Undo2 aria-hidden="true" />{tr("weekly:undo")}</button>}
        <button type="button" className="icon" aria-label={tr("common:close")} onClick={() => setNotice(null)}><X aria-hidden="true" /></button>
      </div>}
      {status !== "ready" && (
        <div className="weekly-problem" role={status === "noPlan" ? "status" : "alert"}>
          <CalendarDays aria-hidden="true" />
          <p>{tr(messages[status])}</p>
          <button type="button" onClick={goToWork}>{tr("weekly:openCapacity")}</button>
        </div>
      )}
      {status === "ready" && meta.more && <p className="warn" role="status">{tr("weekly:catalogLimited")}</p>}
      {summary && !summary.members.length && <p className="warn">{tr("weekly:noMembers")}</p>}
      {plan && summary && summary.members.length > 0 ? (
        <WeeklyWorkspace key={`${storageKey}:${week}:${mine}`} {...props}
          view={view} setView={setView} plan={plan} cache={cache} summary={summary} ready={status === "ready"}
          mine={mine} scope={scope} today={today} week={week} onSave={save} />
      ) : <WeeklyNotes key={week} user={user} week={week} scope={scope} />}
    </div>
  );
}

function WeeklyWorkspace({ view, setView, plan, cache, summary, ready, mine, scope, today, week,
  user, drafts, openDay, openIssue, goToWork, onSave }: WeeklyProps & {
  view: View;
  setView: (view: View) => void;
  plan: Plan;
  cache: Cache;
  summary: WeeklySummary;
  ready: boolean;
  mine: boolean;
  scope: string;
  today: string;
  week: string;
  onSave: (next: Plan) => void;
}) {
  const { catalog, meta, raw, catalogRaw } = cache;
  const [date, setDate] = useState(() => summary.days.some((item) => item.date === today)
    ? today : summary.days.find((item) => item.capacity || item.allocated)?.date ?? week);
  const [selection, setSelection] = useState<(SelectedWeeklyIssue & Pick<Cache, "raw" | "catalogRaw"> & { today: string }) | null>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const time = useWeeklyHours(summary, mine ? user?.scope : undefined, week, mine ? drafts : []);
  const personal = mine && ready && user;
  const queue = useMemo(() => personal ? weeklyPrepQueue(plan, catalog, week, personal.id, today) : null,
    [personal, plan, catalog, week, today]);
  const issues = useMemo(() => new Map(catalog.map((issue) => [issue.key, issue])), [catalog]);
  const past = shift(week, 6) < today;
  const onPlan: PlanIssue = (issue, shortage, outsideGroupPlanned) =>
    setSelection({ issue, shortage, outsideGroupPlanned, raw, catalogRaw, today });
  const showIssue = user ? openIssue : undefined;
  const assistant = personal && !past ? { plan, catalog, meta, memberId: personal.id, week, today, openIssue } : null;
  function selectDay(next: string) {
    setView("day");
    setDate(next);
  }
  function prepare() {
    setView("prepare");
    requestAnimationFrame(() => tabs.current?.querySelector<HTMLButtonElement>('[role="tab"][aria-selected="true"]')?.focus());
  }
  const panels: { id: View; label: string; content: React.ReactNode }[] = [
    {
      id: "day", label: tr("weekly:dayView"),
      content: <WeeklyDays summary={summary} week={week} today={today} date={date} mine={mine}
        issues={issues} milestones={plan.milestones} queue={queue} time={time} openDay={openDay}
        openIssue={showIssue} onPlan={onPlan} prepare={prepare}
        onMove={(issue, moving) => setSelection({ issue, moving, shortage: null, raw, catalogRaw, today })}>
        {assistant && date >= today && <WeeklyDailyAssistant {...assistant} mode="day" date={date} />}
      </WeeklyDays>,
    },
  ];
  if (personal && queue) panels.push({
    id: "prepare", label: `${tr("weekly:queueTitle")} (${queue.filter((item) => item.reasons.length).length})`,
    content: <WeeklyPrepare plan={plan} catalog={catalog} queue={queue} summary={summary} week={week} today={today}
      memberId={personal.id} raw={raw} catalogRaw={catalogRaw} openIssue={openIssue}
      onPlan={onPlan} onSave={onSave} />,
  });
  if (ready) panels.push({
    id: "review", label: `${tr("weekly:review")} (${summary.needsDecision.length})`,
    content: <WeeklyDecisions key={scope} summary={summary} mine={mine} week={week} today={today}
      openIssue={showIssue} goToWork={goToWork} onPlan={onPlan}>
      {assistant && <WeeklyDailyAssistant {...assistant} mode="risks" />}
    </WeeklyDecisions>,
  });
  panels.push({
    id: "hours", label: tr("weekly:compare"),
    content: <WeeklyHours summary={summary} mine={mine} time={time} selectedDate={date} openDay={openDay} />,
  }, {
    id: "notes", label: tr("weekly:notes"),
    content: <WeeklyNotes user={user} week={week} scope={scope} summary={summary} />,
  });

  return <>
    {past && <p className="muted weekly-hint">{tr("weekly:pastWeek")}</p>}
    <WeeklyOverview summary={summary} week={week} today={today} selectedDate={date} onSelect={selectDay} />
    <div ref={tabs} className="weekly-views">
      <ReportTabs<View> label={tr("weekly:title")} active={panels.some((panel) => panel.id === view) ? view : "day"}
        onChange={setView} tabs={panels} />
    </div>
    {selection && (
      <WeeklyQuickPlan selection={selection} summary={summary} week={week} today={today} selectedDate={date}
        plan={plan}
        stale={selection.raw !== raw || selection.catalogRaw !== catalogRaw || selection.today !== today}
        onSave={(next, target) => { onSave(next); setSelection(null); if (view === "day") selectDay(target); }}
        onCancel={() => setSelection(null)} />
    )}
  </>;
}
