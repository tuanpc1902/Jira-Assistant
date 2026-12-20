import { useEffect, useRef, type ReactNode } from 'react';
import { Bookmark, Bug, LoaderCircle, SquareCheck, X } from 'lucide-react';
import { tr } from './i18n';
import type { User } from './model';

export function LoadingStatus({ label, skeleton }: { label: string; skeleton?: 'list' | 'detail' | 'dashboard' }) {
  return (
    <span className="loading-status" role="status">
      <span>{!skeleton && <LoaderCircle aria-hidden="true" />}{label}</span>
      {skeleton === 'list' && (
        <span className="loading-skeleton skeleton-list" aria-hidden="true">
          {[0, 1, 2].map((row) => (
            <span className="skeleton-row" key={row}>
              <i className="skeleton-icon" />
              <span><i className="skeleton-line" /><i className="skeleton-line skeleton-short" /></span>
              <i className="skeleton-pill" />
            </span>
          ))}
        </span>
      )}
      {skeleton === 'detail' && (
        <span className="loading-skeleton skeleton-detail" aria-hidden="true">
          <i className="skeleton-pill" />
          <i className="skeleton-line skeleton-heading" />
          <span className="skeleton-fields"><i /><i /><i /></span>
          <i className="skeleton-line" /><i className="skeleton-line skeleton-short" />
        </span>
      )}
      {skeleton === 'dashboard' && (
        <span className="loading-skeleton skeleton-dashboard" aria-hidden="true">
          <span className="skeleton-fields"><i /><i /><i /></span>
          <span className="skeleton-panels"><i /><i /></span>
        </span>
      )}
    </span>
  );
}

export function Modal({ title, close, children, footer, titleAction, overlay }: {
  title: string;
  close: () => void;
  children: ReactNode;
  footer?: ReactNode;
  titleAction?: ReactNode;
  overlay?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={(event) => { event.preventDefault(); close(); }} aria-label={title}>
      <div className="between modalhead">
        {titleAction ? <div className="modal-title-with-action"><h2>{title}</h2>{titleAction}</div> : <h2>{title}</h2>}
        <button type="button" className="icon" onClick={close} aria-label={tr('common:close')}><X /></button>
      </div>
      <div className="modal-content">{children}</div>
      {overlay}
      {footer && <footer className="modal-actions">{footer}</footer>}
    </dialog>
  );
}

export function Kind({ kind }: { kind?: string }) {
  return <span className={'kind ' + (kind === 'Bug' ? 'bug' : kind === 'Story' ? 'story' : '')}>
    {kind === 'Bug' ? <Bug /> : kind === 'Story' ? <Bookmark /> : <SquareCheck />}
  </span>;
}

export function AccountAvatar({ user }: { user: User }) {
  return <span className="jira-account-avatar" aria-hidden="true">
    {(user.name.trim() || user.site).slice(0, 2).toUpperCase()}
    {user.avatarUrl && <img key={user.avatarUrl} src={user.avatarUrl} alt="" referrerPolicy="no-referrer"
      onError={(event) => { event.currentTarget.hidden = true; }} />}
  </span>;
}
