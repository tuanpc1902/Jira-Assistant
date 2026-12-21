import { available, dates, shift, type CapacityIssue, type Plan } from './capacity.ts';
import { weeklyCandidates } from './weeklyPlanning.ts';

export function dailyWorkPlanning(plan: Plan, catalog: CapacityIssue[], memberId: string, week: string, date: string, today: string) {
  const member = plan.members.find(person => person.id === memberId);
  if (!member) return null;
  const byKey = new Map(catalog.map(issue => [issue.key, issue]));
  const bookedByDay = new Map<string, number>();
  const allocationsByIssue = new Map<string, typeof plan.allocations>();
  for (const row of plan.allocations) {
    if (row.member === memberId) bookedByDay.set(row.date, (bookedByDay.get(row.date) ?? 0) + row.minutes);
    const rows = allocationsByIssue.get(row.issue) ?? [];
    rows.push(row);
    allocationsByIssue.set(row.issue, rows);
  }
  const capacity = available(member, date);
  const booked = bookedByDay.get(date) ?? 0;
  const gap = Math.max(0, capacity - booked);
  const assigned = weeklyCandidates(catalog, memberId).sort((a, b) =>
    (a.due || '9999-12-31').localeCompare(b.due || '9999-12-31') || a.key.localeCompare(b.key));
  const assignedKeys = new Set(assigned.map(issue => issue.key));
  const scheduled = new Map<string, number>();
  for (const row of plan.allocations) {
    if (row.member === memberId && row.date === date) scheduled.set(row.issue, (scheduled.get(row.issue) ?? 0) + row.minutes);
  }
  const priorities = [...scheduled].map(([key, minutes]) => ({ key, minutes, issue: byKey.get(key) }))
    .filter(row => row.issue?.category !== 'done')
    .sort((a, b) => (a.issue?.due || '9999-12-31').localeCompare(b.issue?.due || '9999-12-31') || a.key.localeCompare(b.key));
  const from = today > week ? today : week;
  const end = shift(week, 6);
  const free = new Map(dates(week, end).filter(d => d >= from).map(d =>
    [d, Math.max(0, available(member, d) - (bookedByDay.get(d) ?? 0))]));
  const candidates = new Map(assigned.map(issue => [issue.key, issue]));
  for (const issue of catalog) {
    if (issue.category !== 'done' && allocationsByIssue.get(issue.key)?.some(row => row.member === memberId && row.date >= from && row.date <= end))
      candidates.set(issue.key, issue);
  }
  const risks = [...candidates.values()].sort((a, b) =>
    (a.due || '9999-12-31').localeCompare(b.due || '9999-12-31') || a.key.localeCompare(b.key)).map(issue => {
    const { start, due, remaining } = issue;
    const future = (allocationsByIssue.get(issue.key) ?? []).filter(row => row.date >= from);
    const late = !!due && future.some(row => row.member === memberId && row.date > due);
    const overdue = !!due && due < today;
    const inWindow = (d: string) => (!start || d >= start) && d <= due;
    const planned = future.filter(row => row.member === memberId && inWindow(row.date)).reduce((sum, row) => sum + row.minutes, 0);
    const shared = issue.assignee?.id !== memberId || future.some(row => row.member !== memberId);
    const assessable = !!due && due >= from && due <= end && from <= end && remaining !== null && !shared && assignedKeys.has(issue.key) &&
      !future.some(row => row.member === memberId && row.date <= end && inWindow(row.date) &&
        (bookedByDay.get(row.date) ?? 0) > available(member, row.date));
    let simulated = 0;
    let shortfall: number | null = null;
    if (assessable) {
      let left = Math.max(0, remaining - planned);
      for (const [d, minutes] of free) {
        if (!left) break;
        if (!inWindow(d)) continue;
        const used = Math.min(left, minutes);
        free.set(d, minutes - used);
        simulated += used;
        left -= used;
      }
      shortfall = left;
    }
    return { issue, late, overdue, planned: due ? planned : null, simulated, shortfall, shared };
  });
  const backups = assigned.filter(issue => {
    if (date < today || scheduled.has(issue.key) || !issue.remaining || (issue.start && issue.start > date) || (issue.due && issue.due < date)) return false;
    const covered = (allocationsByIssue.get(issue.key) ?? []).filter(row => row.date >= today)
      .reduce((sum, row) => sum + row.minutes, 0);
    return covered < issue.remaining;
  });
  return { capacity, booked, gap, priorities, risks, backups };
}
