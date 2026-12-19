import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { tr } from "./i18n";
import type { User } from "./model";
import { defaultWeek, type Member, type Plan } from "../shared/capacity";
import { Modal } from "./uiPrimitives";
import { MemberAvatar } from "./capacityUi";
import { CapacityRoster } from "./CapacityRoster";
import {
  CapacitySharedCalendar,
  type SharedCalendarControls,
} from "./CapacitySharedCalendar";

const c = (key: string) => tr("capacity:" + key);
const hours = (minutes: number) => `${Number((minutes / 60).toFixed(2))}h`;
const member = (id: string, name: string, avatarUrl?: string): Member => ({
  id,
  name,
  avatarUrl,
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
  onError,
  onNotice,
  onSave,
  onOpenMember,
  onDelete,
  onImport,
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
  onError: (message: string) => void;
  onNotice: (message: string) => void;
  onSave: (plan: Plan) => boolean;
  onOpenMember: (member: Member) => void;
  onDelete: (type: "member" | "milestone", id: string) => void;
  onImport: (file?: File) => void;
  shared: SharedCalendarControls;
  onClose: () => void;
}) {
  const [milestoneName, setMilestoneName] = useState("");
  const [milestoneDate, setMilestoneDate] = useState(week);
  const [milestoneKind, setMilestoneKind] = useState("Release");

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
      {error && (
        <p className="warn cp-message" role="alert">
          {error}
        </p>
      )}
      {notice && <p className="cp-message" role="status">{notice}</p>}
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
      <div className="cp-member-list">
        {plan.members.map((person) => (
          <div key={person.id}>
            <span>
              <span className="cp-member-identity">
                <MemberAvatar value={person} small />
                <strong>{person.name}</strong>
              </span>
              <small>
                {person.group} ·{" "}
                {hours(person.week.reduce((sum, value) => sum + value, 0))}
              </small>
            </span>
            <button
              disabled={busy || blocked}
              onClick={() => onOpenMember(person)}
            >
              {c("edit")}
            </button>
            <button
              disabled={busy || blocked}
              onClick={() => onDelete("member", person.id)}
            >
              {c("remove")}
            </button>
          </div>
        ))}
      </div>
      <button
        disabled={busy || blocked}
        onClick={() => onOpenMember(member("", ""))}
      >
        <Plus />
        {c("addMember")}
      </button>
      <h3>{c("milestones")}</h3>
      <form className="cp-form-grid" onSubmit={addMilestone}>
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
            value={milestoneKind}
            onChange={(event) => setMilestoneKind(event.target.value)}
          />
        </label>
        <button disabled={busy || blocked}>{c("addMilestone")}</button>
      </form>
      <ul>
        {plan.milestones.map((milestone) => (
          <li key={milestone.id}>
            {milestone.date} · {milestone.kind}: {milestone.name}{" "}
            <button
              disabled={busy || blocked}
              onClick={() => onDelete("milestone", milestone.id)}
            >
              {c("remove")}
            </button>
          </li>
        ))}
      </ul>
      <h3>{c("import")}</h3>
      <p>{c("backup")}</p>
      <label>
        {c("import")}
        <input
          disabled={busy || blocked}
          type="file"
          accept="application/json,.json"
          onChange={(event) => {
            onImport(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </label>
    </Modal>
  );
}
