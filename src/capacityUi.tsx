import { tr } from './i18n';
import type { Member } from '../shared/capacity';

const c = (key: string) => tr('capacity:' + key);

export function Legend() {
  return (
    <div className="cp-legend">
      {['free', 'balanced', 'full', 'over', 'off', 'leave'].map((state) => (
        <span key={state}>
          <i className={`cp-${state}`} />
          {c(state)}
        </span>
      ))}
    </div>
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
