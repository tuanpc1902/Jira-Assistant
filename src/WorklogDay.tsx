import {
  CircleCheck,
  Clock3,
  CloudUpload,
  Copy,
  FilePenLine,
  MoreHorizontal,
  Pencil,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { tr } from "./i18n";
import {
  clock,
  dateVN,
  fmt,
  label,
  short,
  weekdays,
  type Log,
  type User,
} from "./model";

export function WorklogDay({
  date,
  today,
  dateIndex,
  daily,
  dailytime,
  drafts,
  readyState,
  loadingWeek,
  syncError,
  user,
  offline,
  menu,
  openMenu,
  link,
  create,
  edit,
  remove,
  review,
  notify,
}: {
  date: string;
  today: string;
  dateIndex: number;
  daily: Log[];
  dailytime: number;
  drafts: Log[];
  readyState: boolean;
  loadingWeek: boolean;
  syncError: string;
  user: User | null;
  offline: boolean;
  menu: string;
  openMenu: (id: string) => void;
  link: (key: string) => string;
  create: () => void;
  edit: (log: Log) => void;
  remove: (log: Log) => void;
  review: (logs: Log[]) => void;
  notify: (message: string, tone: "success" | "error") => void;
}) {
  const localAction = tr("csv:save");
  const percent = Math.min(1, dailytime / 28800);
  async function copyDay() {
    try {
      await navigator.clipboard.writeText(
        [
          dateVN(date),
          ...daily.map(
            (log) =>
              "- " +
              [
                label(log.key),
                log.title,
                fmt(log.seconds),
                log.note,
                !log.synced ? tr("worklog:draftLabel") : "",
              ]
                .filter(Boolean)
                .join(" · "),
          ),
        ].join("\n"),
      );
      notify(tr("worklog:copied"), "success");
    } catch {
      notify(tr("common:clipboard"), "error");
    }
  }
  return (
    <section className="workspace-card entries">
      <div className="between entryhead">
        <div>
          <h2>
            {date === today ? tr("calendar:today") : weekdays()[dateIndex]},{" "}
            {short(date)}
          </h2>
          <small>
            {daily.length} {tr("worklog:entries")}
            {dailytime < 28800 && !readyState
              ? ` ${tr("worklog:remaining")} ${fmt(28800 - dailytime)} ${tr("worklog:goal")}`
              : ""}
          </small>
        </div>
        <div className="daytotal">
          <div className="hours">
            {readyState ? "-" : fmt(dailytime)} <span>/ 8h</span>
          </div>
          <div className="track">
            <i style={{ width: percent * 100 + "%" }} />
          </div>
        </div>
      </div>
      {daily.map((log) => (
        <div className="logrow" key={log.id}>
          <div className="interval">
            <b>{clock(log.start)}</b>
            <small>{clock(log.start + log.seconds * 1000)}</small>
          </div>
          <div className="desc">
            {user && (
              <a href={link(log.key)} target="_blank" rel="noreferrer">
                {log.key}
              </a>
            )}
            {offline && <small>{log.key}</small>}
            <strong>{log.title}</strong>
            <small>{log.note || tr("worklog:noNote")}</small>
          </div>
          <span className={log.synced ? "status" : "status draft"}>
            {log.synced ? <CircleCheck /> : <FilePenLine />}
            {log.synced ? tr("worklog:logged") : tr("worklog:draft")}
          </span>
          <strong className="duration">{fmt(log.seconds)}</strong>
          <div className="menubox">
            <button
              aria-label={tr("common:actions") + " " + log.title}
              className="icon"
              onClick={(event) => {
                event.stopPropagation();
                openMenu(menu === log.id ? "" : log.id);
              }}
            >
              <MoreHorizontal />
            </button>
            {menu === log.id && (
              <div className="menu">
                {log.rich ? (
                  <a href={link(log.key)} target="_blank" rel="noreferrer">
                    {tr("worklog:editJira")}
                  </a>
                ) : (
                  <button onClick={() => edit(log)}>
                    <Pencil />
                    {tr("common:edit")}
                  </button>
                )}
                {!log.synced && (
                  <button disabled={readyState} onClick={() => review([log])}>
                    <Send />
                    {user ? tr("worklog:sendDraft") : localAction}
                  </button>
                )}
                <button className="danger" onClick={() => remove(log)}>
                  <Trash2 />
                  {tr("common:delete")}
                </button>
              </div>
            )}
          </div>
        </div>
      ))}
      {!loadingWeek && !daily.length && (
        <div className="empty">
          <Clock3 />
          <strong>
            {syncError ? tr("worklog:failed") : tr("worklog:empty")}
          </strong>
          <button onClick={create}>
            <Plus />
            {tr("worklog:newDraft")}
          </button>
        </div>
      )}
      <div className="between ledgerfoot">
        <button
          className="plain"
          onClick={() => void copyDay()}
          disabled={!daily.length}
        >
          <Copy />
          {tr("worklog:copy")}
        </button>
        <button
          className="button button-secondary"
          disabled={!drafts.length || readyState}
          onClick={() => review(drafts)}
        >
          <CloudUpload />
          {user ? tr("worklog:submit") : localAction} ({drafts.length})
        </button>
      </div>
    </section>
  );
}
