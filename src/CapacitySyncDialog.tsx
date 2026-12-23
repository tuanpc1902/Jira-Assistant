import { tr } from "./i18n";
import type { Plan } from "../shared/capacity";
import { hours } from "./capacityUi";
import { Modal } from "./uiPrimitives";

const c = (key: string) => tr("capacity:" + key);

export function CapacitySyncDialog({
  plan,
  selected,
  setSelected,
  busy,
  blocked,
  error,
  onSync,
  onClose,
}: {
  plan: Plan;
  selected: string[];
  setSelected: (keys: string[]) => void;
  busy: boolean;
  blocked: boolean;
  error: string;
  onSync: () => void;
  onClose: () => void;
}) {
  const planned = new Map<string, { count: number; minutes: number }>();
  for (const { issue, minutes } of plan.allocations) {
    const value = planned.get(issue) ?? { count: 0, minutes: 0 };
    planned.set(issue, {
      count: value.count + 1,
      minutes: value.minutes + minutes,
    });
  }
  return (
    <Modal
      title={c("sync")}
      close={() => {
        if (!busy) onClose();
      }}
    >
      <div className="modal-scroll-body">
        {error && (
          <p className="warn cp-message" role="alert">
            {error}
          </p>
        )}
        <p>{c("syncIntro")}</p>
        <div className="cp-sync-list">
          {plan.dirty.map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                disabled={busy}
                checked={selected.includes(key)}
                onChange={(event) =>
                  setSelected(
                    event.target.checked
                      ? [...selected, key]
                      : selected.filter((candidate) => candidate !== key),
                  )
                }
              />
              <strong>{key}</strong>
              <span>
                {planned.get(key)?.count ?? 0} {c("allocations")}
              </span>
              <span>{hours(planned.get(key)?.minutes ?? 0)}</span>
            </label>
          ))}
        </div>
      </div>
      <footer>
        <button
          className="button-primary"
          disabled={busy || blocked || !selected.length}
          onClick={onSync}
        >
          {busy ? c("loading") : c("confirm")}
        </button>
      </footer>
    </Modal>
  );
}
