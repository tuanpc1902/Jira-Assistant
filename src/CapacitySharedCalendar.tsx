import { tr } from "./i18n";
import { CatalogTicketInput } from "./IssuePicker";
import type { CapacityIssue, SharedCalendar } from "../shared/capacity";

const c = (key: string) => tr("capacity:" + key);

export type SharedCalendarControls = {
  issue: string;
  issues: CapacityIssue[];
  incoming: SharedCalendar | null;
  publishConfirm: boolean;
  busy: boolean;
  blocked: boolean;
  connected: boolean;
  changeIssue: (issue: string) => void;
  load: () => void;
  apply: () => void;
  requestPublish: () => void;
  cancelPublish: () => void;
  publish: () => void;
};

export function CapacitySharedCalendar({
  controls,
}: {
  controls: SharedCalendarControls;
}) {
  const disabled = controls.busy || controls.blocked || !controls.connected;
  return (
    <section>
      <h3>{c("sharedCalendar")}</h3>
      <p className="muted">{c("sharedCalendarIntro")}</p>
      <CatalogTicketInput
        issues={controls.issues}
        labelText={c("sharedIssue")}
        value={controls.issue}
        maxLength={100}
        placeholder="PROJ-123"
        disabled={controls.busy || controls.blocked}
        onChange={(value) => controls.changeIssue(value.toUpperCase())}
      />
      <div className="cp-row">
        <button type="button" disabled={disabled} onClick={controls.load}>
          {c("loadSharedCalendar")}
        </button>
        <button
          type="button"
          disabled={disabled || !!controls.incoming}
          onClick={controls.requestPublish}
        >
          {c("publishSharedCalendar")}
        </button>
      </div>
      {controls.incoming && (
        <div className="cp-panel" role="status">
          <p>
            {c("sharedPreview")
              .replace("{members}", String(controls.incoming.members.length))
              .replace(
                "{milestones}",
                String(controls.incoming.milestones.length),
              )}
          </p>
          <button type="button" disabled={disabled} onClick={controls.apply}>
            {c("applySharedCalendar")}
          </button>
        </div>
      )}
      {controls.publishConfirm && (
        <div className="cp-panel">
          <p>{c("sharedVisibility")}</p>
          <div className="cp-row">
            <button
              type="button"
              disabled={controls.busy}
              onClick={controls.cancelPublish}
            >
              {tr("common:cancel")}
            </button>
            <button
              type="button"
              className="button-primary"
              disabled={disabled}
              onClick={controls.publish}
            >
              {c("confirmPublish")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
