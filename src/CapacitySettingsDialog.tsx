import { useState, type FormEvent, type ReactNode } from "react";
import { Download, Pencil, Plus, Trash2 } from "lucide-react";
import { tr } from "./i18n";
import type { User } from "./model";
import { defaultWeek, type Member, type Plan } from "../shared/capacity";
import { Modal } from "./uiPrimitives";
import { dateLabel, hours, MemberAvatar } from "./capacityUi";
import { CapacityRoster } from "./CapacityRoster";
import {
  CapacitySharedCalendar,
  type SharedCalendarControls,
} from "./CapacitySharedCalendar";

const c = (key: string) => tr("capacity:" + key);
const blankMember = (): Member => ({
  id: "",
  name: "",
  group: "",
  week: [...defaultWeek],
  exceptions: {},
});
export function CapacitySettingsDialog({
  plan,
  week,
  user,
  busy,
  blocked,
  error,
  notice,
  statuses,
  onError,
  onNotice,
  onSave,
  onOpenMember,
  onDelete,
  onExport,
  importField,
  shared,
  onClose,
}: {
  plan: Plan;
  week: string;
  user: User | null;
  busy: boolean;
  blocked: boolean;
  error: string;
  notice: string;
  statuses: string[];
  onError: (message: string) => void;
  onNotice: (message: string) => void;
  onSave: (plan: Plan) => boolean;
  onOpenMember: (member: Member) => void;
  onDelete: (type: "member" | "milestone", id: string) => void;
  onExport: () => void;
  importField: ReactNode;
  shared: SharedCalendarControls;
  onClose: () => void;
}) {
  const [milestoneName, setMilestoneName] = useState("");
  const [milestoneDate, setMilestoneDate] = useState(week);
  const [milestoneKind, setMilestoneKind] = useState("Release");
  const locked = busy || blocked;
  const delivered = plan.deliveredStatuses ?? [];
  // Statuses already chosen stay listed even when the loaded issues no longer use them.
  const statusChoices = [...new Set([...statuses, ...delivered])].sort();

  function addMilestone(event: FormEvent) {
    event.preventDefault();
    if (
      onSave({
        ...plan,
        milestones: [
          ...plan.milestones,
          {
            id: crypto.randomUUID(),
            name: milestoneName,
            date: milestoneDate,
            kind: milestoneKind,
          },
        ],
      })
    )
      setMilestoneName("");
  }

  return (
    <Modal title={c("settings")} close={onClose}>
      <div className="cp-settings">
        {error && (
          <p className="warn cp-message" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="cp-message" role="status">
            {notice}
          </p>
        )}
        <section>
          <div className="cp-section-head">
            <h3>
              {c("memberList")} ({plan.members.length})
            </h3>
            <button
              type="button"
              disabled={locked}
              onClick={() => onOpenMember(blankMember())}
            >
              <Plus />
              {c("addMember")}
            </button>
          </div>
          {plan.members.length ? (
            <ul className="cp-setting-list">
              {plan.members.map((person) => (
                <li key={person.id}>
                  <span className="cp-member-identity">
                    <MemberAvatar value={person} small />
                    <span>
                      <strong>{person.name}</strong>
                      <small>
                        {person.group || c("noGroup")} ·{" "}
                        {hours(
                          person.week.reduce((sum, value) => sum + value, 0),
                        )}
                      </small>
                    </span>
                  </span>
                  <button
                    type="button"
                    className="icon"
                    title={c("edit")}
                    aria-label={`${c("edit")} · ${person.name}`}
                    disabled={locked}
                    onClick={() => onOpenMember(person)}
                  >
                    <Pencil />
                  </button>
                  <button
                    type="button"
                    className="icon"
                    title={c("remove")}
                    aria-label={`${c("remove")} · ${person.name}`}
                    disabled={locked}
                    onClick={() => onDelete("member", person.id)}
                  >
                    <Trash2 />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{c("emptyMembers")}</p>
          )}
        </section>
        <section>
          <h3>{c("milestones")}</h3>
          <form className="cp-fields" onSubmit={addMilestone}>
            <label>
              {c("milestoneName")}
              <input
                required
                maxLength={255}
                value={milestoneName}
                onChange={(event) => setMilestoneName(event.target.value)}
              />
            </label>
            <label>
              {c("date")}
              <input
                type="date"
                required
                value={milestoneDate}
                onChange={(event) => setMilestoneDate(event.target.value)}
              />
            </label>
            <label>
              {c("kind")}
              <input
                required
                maxLength={255}
                placeholder="Release, QAT, UAT…"
                value={milestoneKind}
                onChange={(event) => setMilestoneKind(event.target.value)}
              />
            </label>
            <button disabled={locked}>
              <Plus />
              {c("addMilestone")}
            </button>
          </form>
          {!!plan.milestones.length && (
            <ul className="cp-setting-list">
              {[...plan.milestones]
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((milestone) => (
                  <li key={milestone.id}>
                    <span>
                      <strong>{milestone.name}</strong>
                      <small>
                        {milestone.kind} · {dateLabel(milestone.date, week)}
                      </small>
                    </span>
                    <button
                      type="button"
                      className="icon"
                      title={c("remove")}
                      aria-label={`${c("remove")} · ${milestone.name}`}
                      disabled={locked}
                      onClick={() => onDelete("milestone", milestone.id)}
                    >
                      <Trash2 />
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </section>
        <section>
          <h3>{c("deliveredMapping")}</h3>
          <p className="muted">
            {c(
              statusChoices.length
                ? "deliveredConfigureHint"
                : "deliveredNeedIssues",
            )}
          </p>
          {!!statusChoices.length && (
            <div
              className="cp-row"
              role="group"
              aria-label={c("deliveredMapping")}
            >
              {statusChoices.map((status) => (
                <label className="cp-checkbox" key={status}>
                  <input
                    type="checkbox"
                    disabled={locked}
                    checked={delivered.includes(status)}
                    onChange={(event) =>
                      onSave({
                        ...plan,
                        deliveredStatuses: event.target.checked
                          ? [...delivered, status]
                          : delivered.filter((item) => item !== status),
                      })
                    }
                  />
                  {status}
                </label>
              ))}
            </div>
          )}
        </section>
        <CapacityRoster
          plan={plan}
          user={user}
          busy={busy}
          blocked={blocked}
          onError={onError}
          onNotice={onNotice}
          onSave={onSave}
        />
        <CapacitySharedCalendar controls={shared} />
        <section>
          <h3>{c("backupTitle")}</h3>
          <p className="muted">{c("backup")}</p>
          <div className="cp-row">
            <button type="button" onClick={onExport}>
              <Download />
              {c("export")}
            </button>
            {importField}
          </div>
        </section>
      </div>
    </Modal>
  );
}
