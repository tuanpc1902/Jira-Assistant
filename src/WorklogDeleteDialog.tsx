import { tr } from './i18n';
import { day, dateVN, fmt, type Log } from './model';
import { LoadingStatus, Modal } from './uiPrimitives';

export function WorklogDeleteDialog({
  item,
  user,
  busy,
  error,
  onClose,
  onDelete,
}: {
  item: Log;
  user: boolean;
  busy: boolean;
  error: string;
  onClose: () => void;
  onDelete: () => void;
}) {
  return <Modal title={tr('worklog:deleteConfirm')} close={onClose}>
    <div className="modal-scroll-body">
      <p>{item.title} · {fmt(item.seconds)} · {dateVN(day(item.start))}</p>
      {user && item.synced && <p className="warn">{tr('worklog:warning')}</p>}
      {error && <p className="warn" role="alert">{error}</p>}
    </div>
    <footer>
      <button type="button" onClick={onClose}>{tr('common:cancel')}</button>
      <button type="button" disabled={busy} className="remove" onClick={onDelete}>
        {busy ? <LoadingStatus label={tr('common:processing')} /> : tr('worklog:delete')}
      </button>
    </footer>
  </Modal>;
}
