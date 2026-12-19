import { Check } from 'lucide-react';
import { tr } from './i18n';
import { clock, day, fmt, label, overlaps, short, total, type Log, type User } from './model';
import { LoadingStatus, Modal } from './uiPrimitives';

export function WorklogReviewDialog({
  user,
  drafts,
  logs,
  selected,
  onSelectionChange,
  firstDay,
  lastDay,
  ready,
  busy,
  error,
  onClose,
  onSubmit,
}: {
  user: User | null;
  drafts: Log[];
  logs: Log[];
  selected: Log[];
  onSelectionChange: (id: string) => void;
  firstDay: string;
  lastDay: string;
  ready: boolean;
  busy: boolean;
  error: string;
  onClose: () => void;
  onSubmit: () => void;
}) {
  const hasFuture = !!user && selected.some(log => log.start > Date.now());
  const submitLabel = (user ? tr('common:send') + ' ' : tr('csv:save') + ' ') + fmt(total(selected));
  return <Modal title={user ? tr('worklog:send') : tr('csv:saveHours')} close={onClose}>
    <div className="modal-scroll-body">
      <p className="muted">{user
        ? `${tr('worklog:as')} ${user.name} ${tr('worklog:on')} ${user.site}${tr('worklog:keep')}`
        : tr('csv:only')}</p>
      <small>{tr('worklog:during')} {short(firstDay)} - {short(lastDay)}</small>
      {hasFuture && <p className="warn">{tr('worklog:future')}</p>}
      {drafts.map(log => <label className="review" key={log.id}>
        <input disabled={busy} type="checkbox" checked={selected.some(item => item.id === log.id)}
          onChange={() => onSelectionChange(log.id)} />
        <div className="desc">
          <strong>{label(log.key)} {log.title}</strong>
          <small>{short(day(log.start))} · {clock(log.start)} · {log.note}</small>
          {logs.some(item => overlaps(item, log)) && <small className="danger">{tr('worklog:conflict')}</small>}
        </div>
        <b>{fmt(log.seconds)}</b>
      </label>)}
      {error && <p className="warn" role="alert">{error}</p>}
    </div>
    <footer>
      <button type="button" onClick={onClose}>{tr('common:cancel')}</button>
      <button type="button" disabled={!selected.length || busy || ready || hasFuture}
        className="button button-primary" onClick={onSubmit}>
        {busy ? <LoadingStatus label={tr('worklog:sending')} /> : <><Check />{submitLabel}</>}
      </button>
    </footer>
  </Modal>;
}
