import { useLayoutEffect, useState, type ComponentProps } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { CapacityIssue } from "../shared/capacity";
import { language, tr } from "./i18n";
import { fmt } from "./model";
import { Modal } from "./uiPrimitives";

export const hours = (minutes: number) => fmt(minutes * 60);

export const fullDay = (date: string) => new Date(date + "T12:00:00").toLocaleDateString(
  language === "vi" ? "vi-VN" : "en-US", { weekday: "long", day: "numeric", month: "short", year: "numeric" },
);

export type OpenWeeklyIssue = ((key: string) => void) | undefined;
export type PlanIssue = (issue: CapacityIssue, shortage: number | null, outsideGroupPlanned?: number) => void;

// Capture the trigger before Modal's showModal effect. A saved row may have left
// the current filter, in which case the active tab is the nearest stable target.
export function WeeklyModal(props: ComponentProps<typeof Modal>) {
  useLayoutEffect(() => {
    const trigger = document.activeElement;
    if (!(trigger instanceof HTMLElement)) return;
    const tabs = trigger.closest(".weekly-views");
    return () => queueMicrotask(() => {
      if (document.activeElement !== document.body) return;
      trigger.focus();
      if (document.activeElement === document.body)
        tabs?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
    });
  }, []);
  return <Modal {...props} />;
}

export function WeeklyIssue({ issueKey, title, openIssue }: {
  issueKey: string;
  title: string;
  openIssue: OpenWeeklyIssue;
}) {
  const content = <><b>{issueKey}</b> {title}</>;
  return openIssue ? (
    <button type="button" className="weekly-issue" onClick={() => openIssue(issueKey)}>{content}</button>
  ) : <span className="weekly-issue">{content}</span>;
}

export function WeeklySearch({ query, onChange }: { query: string; onChange: (value: string) => void }) {
  return (
    <label className="weekly-search">
      <Search aria-hidden="true" />
      <input type="search" aria-label={tr("weekly:find")} placeholder={tr("weekly:find")} value={query}
        onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

// Keep every result reachable without rendering a whole Jira catalog at once.
export function useWeeklyPage<T>(rows: T[], filter: string, size = 10) {
  const [cursor, setCursor] = useState({ filter, page: 0 });
  const last = Math.max(0, Math.ceil(rows.length / size) - 1);
  const page = cursor.filter === filter ? Math.min(cursor.page, last) : 0;
  const start = page * size;
  return {
    shown: rows.slice(start, start + size),
    pages: last > 0 && (
      <div className="weekly-pages">
        <button type="button" aria-label={tr("weekly:previousPage")} disabled={!page}
          onClick={() => setCursor({ filter, page: page - 1 })}><ChevronLeft aria-hidden="true" /></button>
        <span role="status">{start + 1}–{Math.min(start + size, rows.length)} / {rows.length}</span>
        <button type="button" aria-label={tr("weekly:nextPage")} disabled={page === last}
          onClick={() => setCursor({ filter, page: page + 1 })}><ChevronRight aria-hidden="true" /></button>
      </div>
    ),
  };
}
