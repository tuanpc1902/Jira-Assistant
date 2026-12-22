import { tr, language } from './i18n';
import { available, bookedLookup, level, percent, type Allocation, type Member } from '../shared/capacity';
import { Legend, MemberAvatar } from './capacityUi';

const c = (key: string) => tr('capacity:' + key);
const hours = (minutes: number) => `${Number((minutes / 60).toFixed(2))}h`;

export function CapacityHeatmapView({ members, fullMemberRows, weekDays, unit, setUnit, busy, blocked, addAllocation, totalBooked, totalCapacity }: {
  members: Member[];
  fullMemberRows: Allocation[];
  weekDays: string[];
  unit: string;
  setUnit: (unit: string) => void;
  busy: boolean;
  blocked: boolean;
  addAllocation: (issue?: string, person?: string, date?: string) => void;
  totalBooked: number;
  totalCapacity: number;
}) {
  const booked = bookedLookup(fullMemberRows);
  return (

        <section className="workspace-card cp-heatmap">
          <div className="cp-panel-head">
            <h2>{c('heatmap')}</h2>
            <label>
              {c('units')}
              <select
                aria-label={c('units')}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              >
                <option value="percent">%</option>
                <option value="hours">{c('hours')}</option>
              </select>
            </label>
          </div>
          <div
            className="cp-matrix-scroll"
            tabIndex={0}
            role="region"
            aria-label={c('heatmap')}
          >
            <table className="cp-matrix">
              <thead>
                <tr>
                  <th>{c('person')}</th>
                  {weekDays.map((d) => (
                    <th key={d}>
                      {new Date(d + 'T12:00:00').toLocaleDateString(language, {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </th>
                  ))}
                  <th>{c('total')}</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id}>
                    <th scope="row">
                      <span className="cp-member-identity"><MemberAvatar value={m} small /><span>{m.name}</span></span>
                      <small>{m.group}</small>
                    </th>
                    {weekDays.map((d) => {
                      const used = booked(m.id, d),
                        cap = available(m, d),
                        state = level(used, cap),
                        exception = m.exceptions[d];
                      return (
                        <td key={d} className={`cp-${state}`}>
                          <button
                            disabled={busy || blocked}
                            onClick={() => addAllocation('', m.id, d)}
                            title={`${hours(used)} / ${hours(cap)}${exception ? ' · ' + exception.reason : ''}`}
                          >
                            <strong>
                              {unit === 'percent'
                                ? percent(used, cap)
                                : hours(used)}
                            </strong>
                            <small>
                              {exception ? c('leave') : c(state)}
                              {!cap && used > 0 ? ' !' : ''}
                            </small>
                          </button>
                        </td>
                      );
                    })}
                    <td>
                      {hours(booked(m.id))} /{' '}
                      {hours(weekDays.reduce((n, d) => n + available(m, d), 0))}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th>{c('teamAverage')}</th>
                  {weekDays.map((d) => {
                    const cap = members.reduce(
                        (n, m) => n + available(m, d),
                        0,
                      ),
                      used = fullMemberRows
                        .filter((a) => a.date === d)
                        .reduce((n, a) => n + a.minutes, 0);
                    return (
                      <td key={d}>
                        {unit === 'percent' ? percent(used, cap) : hours(used)}
                      </td>
                    );
                  })}
                  <td>
                    {unit === 'percent'
                      ? percent(totalBooked, totalCapacity)
                      : hours(totalBooked)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <Legend />
        </section>
      
  );
}
