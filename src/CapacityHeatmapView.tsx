import { tr } from './i18n';
import { day } from './model';
import { available, bookedLookup, percent, type Allocation, type Member } from '../shared/capacity';
import { dayLoad } from './capacitySelectors';
import { dayLabel, hours, Legend, MemberAvatar, weekdayLabel } from './capacityUi';

const c = (key: string) => tr('capacity:' + key);

export function CapacityHeatmapView({ members, fullMemberRows, weekDays, idleDays, unit, setUnit, busy, blocked, addAllocation, totalBooked, totalCapacity }: {
  members: Member[];
  fullMemberRows: Allocation[];
  weekDays: string[];
  idleDays: Set<string>;
  unit: string;
  setUnit: (unit: string) => void;
  busy: boolean;
  blocked: boolean;
  addAllocation: (issue?: string, person?: string, date?: string) => void;
  totalBooked: number;
  totalCapacity: number;
}) {
  const today = day(Date.now());
  const booked = bookedLookup(fullMemberRows);
  const inPercent = unit === 'percent';
  // The chosen unit leads; the hours behind it stay visible underneath.
  const figures = (used: number, capacity: number) => used || capacity
    ? <>
        <strong>{inPercent ? percent(used, capacity) : hours(used)}</strong>
        <small>{inPercent ? `${hours(used)} / ${hours(capacity)}` : `/ ${hours(capacity)}`}</small>
      </>
    : <strong>-</strong>;
  return (
    <section className="workspace-card cp-heatmap">
      <div className="cp-view-bar">
        <Legend />
        <label className="cp-inline-field">
          {c('units')}
          <select aria-label={c('units')} value={unit} onChange={(e) => setUnit(e.target.value)}>
            <option value="percent">%</option>
            <option value="hours">{c('hours')}</option>
          </select>
        </label>
      </div>
      <div className="cp-scroll" tabIndex={0} role="region" aria-label={c('heatmap')}>
        <table className="cp-matrix">
          <colgroup>
            <col className="cp-col-person" />
            {weekDays.map((d) => <col key={d} className={idleDays.has(d) ? 'cp-col-idle' : undefined} />)}
            <col className="cp-col-total" />
          </colgroup>
          <thead>
            <tr>
              <th>{c('person')}</th>
              {weekDays.map((d) => (
                <th key={d} className={d === today ? 'cp-today' : undefined}>
                  {weekdayLabel(d)} <b>{dayLabel(d)}</b>
                </th>
              ))}
              <th>{c('total')}</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id}>
                <th scope="row">
                  <span className="cp-member-identity">
                    <MemberAvatar value={m} small />
                    <span><strong>{m.name}</strong><small>{m.group || c('noGroup')}</small></span>
                  </span>
                </th>
                {weekDays.map((d) => {
                  const used = booked(m.id, d);
                  const { capacity, reduced, state } = dayLoad(m, d, used);
                  const exception = m.exceptions[d];
                  const notes = [
                    state === 'over' ? c('over') : '',
                    exception ? exception.reason || (reduced ? c('leave') : '') : '',
                  ].filter(Boolean).join(' · ');
                  const label = `${m.name} · ${weekdayLabel(d)} ${dayLabel(d)}: ${hours(used)} / ${hours(capacity)}, ${c(state)}${exception?.reason ? ` · ${exception.reason}` : ''}. ${c('add')}`;
                  return (
                    <td key={d} className={`cp-cell cp-${state}${reduced ? ' cp-reduced' : ''}`}>
                      <button type="button" disabled={busy || blocked} title={label} aria-label={label} onClick={() => addAllocation('', m.id, d)}>
                        {figures(used, capacity)}
                        {notes && <small className="cp-cell-note">{notes}</small>}
                      </button>
                    </td>
                  );
                })}
                <td className="cp-cell">{figures(booked(m.id), weekDays.reduce((n, d) => n + available(m, d), 0))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{c('teamAverage')}</th>
              {weekDays.map((d) => (
                <td key={d} className="cp-cell">
                  {figures(
                    fullMemberRows.filter((a) => a.date === d).reduce((n, a) => n + a.minutes, 0),
                    members.reduce((n, m) => n + available(m, d), 0),
                  )}
                </td>
              ))}
              <td className="cp-cell">{figures(totalBooked, totalCapacity)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
