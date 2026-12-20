import { language, tr } from './i18n';
import { day, fmt, label, local, short, total, weekdays, type Log } from './model';

export function TimesheetPage({ logs, drafts, days, loadingWeek, weektime, weekUnavailable, review, selectDay }: {
  logs: Log[];
  drafts: Log[];
  days: string[];
  loadingWeek: boolean;
  weektime: number;
  weekUnavailable: boolean;
  review: (drafts: Log[]) => void;
  selectDay: (date: string) => void;
}) {
  const byTicket = new Map<string, Log[]>();
  for (const log of logs) {
    const group = byTicket.get(log.key);
    if (group) group.push(log);
    else byTicket.set(log.key, [log]);
  }
  const dayNames = weekdays();
  const logged = (items: Log[]) => total(items.filter((item) => item.synced));
  const status = weekUnavailable
    ? tr(loadingWeek ? 'worklog:loading' : 'worklog:failed')
    : !logs.length ? tr('worklog:empty') : '';

  return (
    <section className="workspace-card sheet">
      <div className="between entryhead">
        <h2>{tr('worklog:total')}</h2>
        <button
          type="button"
          className="button button-secondary"
          disabled={!drafts.length || weekUnavailable}
          onClick={() => review(drafts)}
        >
          {tr('worklog:review')}{drafts.length})
        </button>
      </div>
      <div className="sheet-status muted" role="status">{status}</div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">{tr('ticket:issues')}</th>
              {days.map((date, index) => {
                const value = new Date(local(date));
                const fullDate = value.toLocaleDateString(language, { day: 'numeric', month: 'long', year: 'numeric' });
                const shortDate = language === 'vi'
                  ? short(date)
                  : value.toLocaleDateString(language, { day: '2-digit', month: '2-digit' });
                const openDay = tr('worklog:sheetOpenDay') + ' ' + fullDate;
                return (
                  <th key={date} scope="col">
                    <button type="button" className="plain sheet-day" aria-label={openDay} title={openDay}
                      onClick={() => selectDay(date)}>
                      {dayNames[index]}<br />{shortDate}
                    </button>
                  </th>
                );
              })}
              <th scope="col">{tr('common:sum')}</th>
            </tr>
          </thead>
          <tbody>
            {Array.from(byTicket, ([key, group]) => (
              <tr key={key}>
                <th scope="row">
                  {label(key) && <><small>{key}</small>{' '}</>}
                  {group[0].title}
                </th>
                {days.map((date) => {
                  const entries = group.filter((log) => day(log.start) === date);
                  const actual = logged(entries);
                  const draft = total(entries.filter((entry) => !entry.synced));
                  let actualLabel = '-';
                  if (!weekUnavailable) actualLabel = actual ? fmt(actual) : draft ? '' : '-';
                  return (
                    <td key={date}>
                      {actualLabel}
                      {draft > 0 && <small className="sheet-draft">{fmt(draft)} {tr('worklog:draftLabel')}</small>}
                    </td>
                  );
                })}
                <td>{weekUnavailable ? '-' : fmt(logged(group))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{tr('common:total')}</th>
              {days.map((date) => (
                <td key={date}>{weekUnavailable ? '-' : fmt(logged(logs.filter((log) => day(log.start) === date)))}</td>
              ))}
              <td>{weekUnavailable ? '-' : fmt(weektime)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
