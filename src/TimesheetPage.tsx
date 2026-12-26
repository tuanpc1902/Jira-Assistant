import { tr } from './i18n';
import { day, fmt, label, short, total, weekdays, type Log } from './model';

export function TimesheetPage({ logs, drafts, days, loadingWeek, weektime, readyState, review, selectDay }: {
  logs: Log[];
  drafts: Log[];
  days: string[];
  loadingWeek: boolean;
  weektime: number;
  readyState: boolean;
  review: (drafts: Log[]) => void;
  selectDay: (date: string) => void;
}) {
  const byTicket = Array.from(new Set(logs.map((log) => log.key)));
  const rows = (date: string) => logs.filter((log) => day(log.start) === date);
  const logged = (items: Log[]) => total(items.filter((item) => item.synced));
  return (

          <section className="workspace-card sheet">
            <div className="between entryhead">
              <h2>{tr('worklog:total')}</h2>
              <button
                className="button button-secondary"
                disabled={!drafts.length || !!readyState}
                onClick={() => review(drafts)}
              >
                {tr('worklog:review')}
                {drafts.length})
              </button>
            </div>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>{tr('ticket:issues')}</th>
                    {days.map((d, i) => (
                      <th key={d}>
                        {weekdays()[i]}
                        <br />
                        {short(d)}
                      </th>
                    ))}
                    <th>{tr('common:sum')}</th>
                  </tr>
                </thead>
                <tbody>
                  {byTicket.map((k) => {
                    const group = logs.filter((l) => l.key === k);
                    return (
                      <tr key={k}>
                        <td>
                          {label(k) && <small>{k} </small>}
                          {group[0].title}
                        </td>
                        {days.map((d) => {
                          const n = logged(group.filter((l) => day(l.start) === d));
                          return (
                            <td key={d}>
                              <button
                                className="plain"
                                onClick={() => selectDay(d)}
                              >
                                {n ? fmt(n) : '-'}
                              </button>
                            </td>
                          );
                        })}
                        <td>{fmt(logged(group))}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td>{tr('common:total')}</td>
                    {days.map((d) => (
                      <td key={d}>{fmt(logged(rows(d)))}</td>
                    ))}
                    <td>{loadingWeek ? '—' : fmt(weektime)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        
  );
}
