import type { ReactNode } from 'react';
import { language, tr } from './i18n';
import { dateVN, short } from './model';
import { Modal } from './uiPrimitives';
import { shift, type Member } from '../shared/capacity';

const c = (key: string) => tr('capacity:' + key);

export const hours = (minutes: number) => `${Number((minutes / 60).toFixed(2))}h`;

const english = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T12:00:00`).toLocaleDateString(language, options);

// "21/12" in Vietnamese, "Dec 21" in English.
export const dayLabel = (date: string) =>
  language === 'vi' ? short(date) : english(date, { month: 'short', day: 'numeric' });

const fullDate = (date: string) =>
  language === 'vi' ? dateVN(date) : english(date, { month: 'short', day: 'numeric', year: 'numeric' });

// The year is shown only when it differs from the week on screen.
export const dateLabel = (date: string, week: string) =>
  date.slice(0, 4) === week.slice(0, 4) ? dayLabel(date) : fullDate(date);

export const weekdayLabel = (date: string) =>
  c('workdayLabels').split(',')[new Date(`${date}T12:00:00Z`).getUTCDay()];

export const weekLabel = (week: string) => `${dayLabel(week)} – ${fullDate(shift(week, 6))}`;

const legend = [
  ['free', '< 50%'],
  ['balanced', '50–84%'],
  ['full', '85–100%'],
  ['over', '> 100%'],
  ['off', ''],
  ['leave', ''],
] as const;

export function Legend() {
  return (
    <ul className="cp-legend">
      {legend.map(([state, range]) => (
        <li key={state}>
          <i className={`cp-${state}`} aria-hidden="true" />
          {c(state)}
          {range && <span>{range}</span>}
        </li>
      ))}
    </ul>
  );
}

export function MemberAvatar({ value, small = false }: { value: Member; small?: boolean }) {
  return (
    <span className={`cp-avatar${small ? ' cp-avatar-small' : ''}`} aria-hidden="true">
      {value.avatarUrl ? (
        <img src={value.avatarUrl} alt="" referrerPolicy="no-referrer" />
      ) : (
        value.name.slice(0, 2).toUpperCase()
      )}
    </span>
  );
}

export function ConfirmDialog({ title, action, disabled, onConfirm, onClose, children }: {
  title: string;
  action: string;
  disabled: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal
      title={title}
      close={onClose}
      footer={
        <>
          <button type="button" onClick={onClose}>{tr('common:cancel')}</button>
          <button type="button" className="button-primary" disabled={disabled} onClick={onConfirm}>{action}</button>
        </>
      }
    >
      {children}
    </Modal>
  );
}
