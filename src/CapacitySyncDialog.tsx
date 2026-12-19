import { tr } from "./i18n";
import type { Plan } from "../shared/capacity";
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
        {plan.dirty.map((key) => (
          <div className="cp-sync-row" key={key}>
            <label className="cp-checkbox">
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
              {key} ·{" "}
              {
                plan.allocations.filter(
                  (allocation) => allocation.issue === key,
                ).length
              }{" "}
              {c("allocations")}
            </label>
          </div>
        ))}
      </div>
      <footer>
        <button disabled={busy || blocked || !selected.length} onClick={onSync}>
          {busy ? c("loading") : c("confirm")}
        </button>
      </footer>
    </Modal>
  );
}
