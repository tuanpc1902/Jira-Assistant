import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  CalendarRange,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  RefreshCw,
  Upload,
  Users,
} from 'lucide-react';
import { tr, language } from './i18n';
import { api, day, local, monday, type Issue, type User } from './model';
import { Modal } from './components';
import { DevTeamFields } from './DevTeamFields';
import { addDevTeamToJql, emptyDevTeamFilter, validDevTeamFilter, type DevTeamFilter } from './jqlBuilder';
import type { CapacityDevTeams } from '../shared/capacityJira';
import {
  available,
  booked,
  dates,
  defaultWeek,
  fit,
  level,
  percent,
  shift,
  validDate,
  validPlan,
  type Allocation,
  type CapacityIssue,
  type CapacityResult,
  type Member,
  type Plan,
  type RemotePlan,
  type SharedCalendar,
  suggestSchedule,
} from '../shared/capacity';
import './capacity.css';

const c = (key: string) => tr('capacity:' + key);
const hours = (minutes: number) => `${Number((minutes / 60).toFixed(2))}h`;
const uid = () => crypto.randomUUID();
const message = (e: unknown) =>
  e instanceof Error
    ? e.message.startsWith('capacity:') || e.message.startsWith('errors:')
      ? tr(e.message)
      : e.message
    : c('invalid');
const blank = (): Plan => ({
  version: 1,
  revision: uid(),
  members: [],
  allocations: [],
  milestones: [],
  remote: {},
  dirty: [],
  deliveredStatuses: [],
});
const member = (id: string, name: string, avatarUrl?: string): Member => ({
  id,
  name,
  avatarUrl,
  group: '',
  week: [...defaultWeek],
  exceptions: {},
});
const mark = (plan: Plan, keys: string[]): Plan => ({
  ...plan,
  dirty: [...new Set([...plan.dirty, ...keys])],
});
const issueKey = /^[A-Z][A-Z0-9_]*-\d+$/;
const defaultJql = 'assignee IS NOT EMPTY AND statusCategory != Done ORDER BY updated DESC';
type Draft = {
  id?: string;
  issue: string;
  member: string;
  date: string;
  end: string;
  minutes: number;
  note: string;
  workingOnly: boolean;
};
type Backup = { version: 1; site: string; plan: Plan; issues: CapacityIssue[] };
type ActualComparison = {
  week: string;
  keys: string[];
  totals: Record<string, Record<string, number>>;
  names: Record<string, string>;
};
type SavedFilter = {
  id: string; name: string; group: string; search: string; project: string;
  version: string; parent: string; query: string; overOnly: boolean;
  doneOnly: boolean; deliveredOnly?: boolean; jql: string; devTeam?: DevTeamFilter;
};
function validSavedFilters(value: unknown): value is SavedFilter[] {
  return Array.isArray(value) && value.length <= 50 && value.every((item: any) =>
    item && typeof item.id === 'string' && item.id.length <= 100 &&
    typeof item.name === 'string' && item.name.trim().length > 0 && item.name.length <= 80 &&
    ['group', 'search', 'project', 'version', 'parent', 'query', 'jql'].every((key) => typeof item[key] === 'string' && item[key].length <= (key === 'jql' ? 4000 : 500)) &&
    typeof item.overOnly === 'boolean' && typeof item.doneOnly === 'boolean' &&
    (item.devTeam === undefined || validDevTeamFilter(item.devTeam)) &&
    (item.deliveredOnly === undefined || typeof item.deliveredOnly === 'boolean'));
}
function readBackup(value: any, site: string): value is Backup {
  return (
    value?.version === 1 &&
    value.site === site &&
    validPlan(value.plan) &&
    Array.isArray(value.issues) &&
    value.issues.length <= 10000 &&
    value.issues.every(
      (i: any) =>
        i &&
        typeof i.key === 'string' &&
        issueKey.test(i.key) &&
        typeof i.title === 'string' &&
        typeof i.project === 'string' &&
        typeof i.parent === 'string' &&
        Array.isArray(i.versions) &&
        i.versions.every((v: any) => typeof v === 'string') &&
        typeof i.category === 'string' &&
        typeof i.status === 'string' &&
        typeof i.due === 'string' &&
        typeof i.start === 'string' &&
        Number.isFinite(i.estimate) &&
        (i.remaining === null || Number.isFinite(i.remaining)) &&
        (!i.assignee ||
          (typeof i.assignee.id === 'string' &&
            typeof i.assignee.name === 'string' &&
            (i.assignee.avatarUrl === undefined ||
              (typeof i.assignee.avatarUrl === 'string' &&
                i.assignee.avatarUrl.length <= 2048 &&
                /^https:\/\//i.test(i.assignee.avatarUrl))))),
    )
  );
}

export function CapacityPlanner({
  user,
  recentIssues,
  openIssue,
}: {
  user: User | null;
  recentIssues: Issue[];
  openIssue: (key: string) => void;
}) {
  const site = user?.site || 'offline';
  const storageKey = `ja-capacity-v1:${site}:${user?.id || 'local'}`;
  const filterStorageKey = `${storageKey}:filters`;
  const raw = useRef<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<Plan>(() => {
    raw.current = localStorage.getItem(storageKey);
    try {
      const v = JSON.parse(raw.current || 'null');
      if (validPlan(v)) return v;
    } catch {
      /* Preserve invalid storage until explicitly reloaded or restored. */
    }
    return blank();
  });
  const latest = useRef(plan);
  const [issues, setIssues] = useState<CapacityIssue[]>(() => {
    try {
      const cached = JSON.parse(
        localStorage.getItem(storageKey + ':catalog') || 'null',
      );
      if (readBackup({ version: 1, site, plan, issues: cached }, site))
        return cached;
    } catch {
      /* Fall back to current issue list. */
    }
    return recentIssues.map((i) => ({
      ...i,
      project: i.key.split('-')[0],
      parent: '',
      versions: [],
      due: '',
      start: '',
      updated: i.updated || '',
      estimate: Math.round((i.estimate || 0) / 60),
      remaining: i.remaining == null ? null : Math.round(i.remaining / 60),
    }));
  });
  const [snapshot, setSnapshot] = useState<CapacityResult['plans']>({});
  const [view, setView] = useState<'people' | 'heatmap' | 'schedule'>('people');
  const [week, setWeek] = useState(monday(day(Date.now())));
  const [group, setGroup] = useState(() =>
    plan.members.find((m) => m.id === user?.id)?.group || '',
  ),
    [search, setSearch] = useState(''),
    [project, setProject] = useState(''),
    [version, setVersion] = useState(''),
    [parent, setParent] = useState(''),
    [query, setQuery] = useState('');
  const [savedFilters, setSavedFilters] = useState<SavedFilter[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(filterStorageKey) || '[]');
      return validSavedFilters(parsed) ? parsed : [];
    } catch { return []; }
  });
  const [filterName, setFilterName] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('');
  const [overOnly, setOverOnly] = useState(false),
    [doneOnly, setDoneOnly] = useState(false),
    [deliveredOnly, setDeliveredOnly] = useState(false);
  const [unit, setUnit] = useState('percent'),
    [zoom, setZoom] = useState(190);
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);
  const [jql, setJql] = useState(defaultJql);
  const [devTeam, setDevTeam] = useState(emptyDevTeamFilter);
  const [devTeamApplied, setDevTeamApplied] = useState(false);
  const [myDevTeams, setMyDevTeams] = useState<CapacityDevTeams | null>(null);
  const [detectingDevTeam, setDetectingDevTeam] = useState(!!user);
  const [devTeamStatus, setDevTeamStatus] = useState('');
  const devTeamEdited = useRef(false);
  const scope = user?.scope;
  useEffect(() => {
    if (!scope) return;
    let active = true;
    setDetectingDevTeam(true);
    async function detectTeam() {
      try {
        const result = await api<CapacityDevTeams | null>('capacity', { scope, action: 'myDevTeams' });
        if (!active || devTeamEdited.current) return;
        setMyDevTeams(result);
        if (!result?.defaultValue) {
          setDevTeamStatus('devTeamChoose');
          if (result?.fieldId) setDevTeam({ value: '', fieldId: result.fieldId, operator: result.operator });
          return;
        }
        const filter = { value: result.defaultValue, fieldId: result.fieldId, operator: result.operator };
        setDevTeam(filter);
        const project = await api<CapacityResult>('capacity', {
          scope, action: 'load', jql: addDevTeamToJql(defaultJql, filter), catalogOnly: true,
        });
        if (!active || devTeamEdited.current) return;
        setIssues(project.issues);
        setDevTeamApplied(true);
        setDevTeamStatus(project.more ? 'truncated' : 'devTeamDetected');
      } catch {
        if (active && !devTeamEdited.current) setDevTeamStatus('devTeamUnavailable');
      } finally {
        if (active) setDetectingDevTeam(false);
      }
    }
    void detectTeam();
    return () => { active = false; };
  }, [scope]);

  function changeDevTeam(value: DevTeamFilter) {
    devTeamEdited.current = true;
    setDevTeam(value);
    setDevTeamStatus('');
    setDetectingDevTeam(false);
  }
  const teamConfigured = !!devTeam.value.trim();
  const teamQuery = addDevTeamToJql(jql, devTeam);
  const queryValid = !!teamQuery.trim() && teamQuery.length <= 4000 && (!teamConfigured || validDevTeamFilter(devTeam));
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editor, setEditor] = useState<Member | null>(null);
  const editingMember = useRef<string | null>(null);
  function openMember(value: Member) {
    editingMember.current = value.id || null;
    setEditor(structuredClone(value));
  }
  const [settings, setSettings] = useState(false),
    [syncDialog, setSyncDialog] = useState(false);
  const [jiraGroupQuery, setJiraGroupQuery] = useState('');
  const [jiraGroups, setJiraGroups] = useState<Array<{ id: string; name: string }>>([]);
  const [jiraGroupId, setJiraGroupId] = useState('');
  const [jiraGroupName, setJiraGroupName] = useState('');
  const [jiraMembers, setJiraMembers] = useState<Array<{ id: string; name: string; avatarUrl?: string }>>([]);
  const [importTeam, setImportTeam] = useState('');
  const [rosterBusy, setRosterBusy] = useState(false);
  const [sharedIssue, setSharedIssue] = useState(plan.sharedCalendarIssue || ''),
    [incomingCalendar, setIncomingCalendar] = useState<SharedCalendar | null>(null),
    [publishConfirm, setPublishConfirm] = useState(false),
    [actualComparison, setActualComparison] = useState<ActualComparison | null>(null);
  const [selectedSync, setSelectedSync] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<{
    type: 'allocation' | 'member' | 'milestone';
    id: string;
  } | null>(null);
  const [incoming, setIncoming] = useState<Backup | null>(null),
    [remoteKey, setRemoteKey] = useState('');
  const [fitPerson, setFitPerson] = useState(''),
    [fitIssue, setFitIssue] = useState(''),
    [fitHours, setFitHours] = useState(8),
    [fitFrom, setFitFrom] = useState(week),
    [fitTo, setFitTo] = useState(shift(week, 4));
  const [fitPreview, setFitPreview] = useState<ReturnType<typeof fit> | null>(
    null,
  );
  const [assistOpen, setAssistOpen] = useState(false);
  const [assistFrom, setAssistFrom] = useState(week);
  const [assistTo, setAssistTo] = useState(shift(week, 4));
  const [assistPreview, setAssistPreview] = useState<ReturnType<typeof suggestSchedule> | null>(null);
  const [exceptionFrom, setExceptionFrom] = useState(week),
    [exceptionTo, setExceptionTo] = useState(week),
    [exceptionHours, setExceptionHours] = useState(0),
    [exceptionReason, setExceptionReason] = useState('');
  const [milestoneName, setMilestoneName] = useState(''),
    [milestoneDate, setMilestoneDate] = useState(week),
    [milestoneKind, setMilestoneKind] = useState('Release');
  const timeline = useRef<HTMLDivElement>(null);

  function commit(next: Plan) {
    try {
      if (localStorage.getItem(storageKey) !== raw.current) {
        setBlocked(true);
        throw Error('capacity:storageConflict');
      }
      const updated = { ...next, revision: uid() };
      if (!validPlan(updated)) throw Error('capacity:invalid');
      const value = JSON.stringify(updated);
      localStorage.setItem(storageKey, value);
      raw.current = value;
      latest.current = updated;
      setPlan(updated);
      setNotice(c('saved'));
      setError('');
      setFitPreview(null);
      return true;
    } catch (e) {
      setError(
        e instanceof Error && e.message.startsWith('capacity:')
          ? message(e)
          : c('storageError'),
      );
      return false;
    }
  }
  useEffect(() => {
    function changed(e: StorageEvent) {
      if (e.key === storageKey) {
        setBlocked(true);
        setError(c('storageConflict'));
      }
    }
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, [storageKey]);
  useEffect(() => {
    try { localStorage.setItem(filterStorageKey, JSON.stringify(savedFilters)); }
    catch { setError(c('storageError')); }
  }, [savedFilters, filterStorageKey]);
  useEffect(() => {
    try {
      if (raw.current && !validPlan(JSON.parse(raw.current))) throw Error();
    } catch {
      setBlocked(true);
      setError(c('invalid'));
    }
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey + ':catalog', JSON.stringify(issues));
    } catch {
      setError(c('storageError'));
    }
  }, [issues, storageKey]);
  useEffect(() => {
    setFitPreview(null);
  }, [fitPerson, fitIssue, fitHours, fitFrom, fitTo]);
  const weekDays = useMemo(() => dates(week, shift(week, 6)), [week]);
  const issueMap = useMemo(
    () => new Map(issues.map((i) => [i.key, i])),
    [issues],
  );
  const matchesIssue = (key: string) => {
    const i = issueMap.get(key);
    return (
      (!devTeamApplied || !!i) &&
      (!project || (i?.project || key.split('-')[0]) === project) &&
      (!version || i?.versions.includes(version)) &&
      (!parent || i?.parent === parent) &&
      (!doneOnly || i?.category === 'done') &&
      (!deliveredOnly || (!!i && (plan.deliveredStatuses || []).includes(i.status))) &&
      (!query ||
        `${key} ${i?.title || ''}`.toLowerCase().includes(query.toLowerCase()))
    );
  };
  const scopeRows = plan.allocations.filter(
    (a) => weekDays.includes(a.date) && matchesIssue(a.issue),
  );
  const actualKeys = [...new Set(scopeRows.map((row) => row.issue))].sort();
  const currentActual = actualComparison?.week === week && actualComparison.keys.join('|') === actualKeys.join('|')
    ? actualComparison
    : null;
  const members = plan.members.filter(
    (m) =>
      (!group || m.group === group) &&
      `${m.name} ${m.id}`.toLowerCase().includes(search.toLowerCase()) &&
      (!overOnly ||
        booked(scopeRows, m.id) >
          weekDays.reduce((n, d) => n + available(m, d), 0) ||
        weekDays.some((d) => booked(scopeRows, m.id, d) > available(m, d))),
  );
  const rows = scopeRows.filter((a) => members.some((m) => m.id === a.member));
  const deliveredOptions = [...new Set(issues.map((issue) => issue.status).filter(Boolean))].sort();
  const actualRows = (() => {
    if (!currentActual) return [];
    const result = new Map<string, { member: string; issue: string; planned: number; actual: number }>();
    for (const row of rows) {
      const key = `${row.member}\u0000${row.issue}`;
      const value = result.get(key) || { member: row.member, issue: row.issue, planned: 0, actual: 0 };
      value.planned += row.minutes;
      result.set(key, value);
    }
    for (const [memberId, byIssue] of Object.entries(currentActual.totals)) {
      if (!members.some((person) => person.id === memberId)) continue;
      for (const [issue, seconds] of Object.entries(byIssue)) {
        const key = `${memberId}\u0000${issue}`;
        const value = result.get(key) || { member: memberId, issue, planned: 0, actual: 0 };
        value.actual += Math.round(seconds / 60);
        result.set(key, value);
      }
    }
    return [...result.values()].sort((a, b) => a.member.localeCompare(b.member) || a.issue.localeCompare(b.issue));
  })();
  const totalCapacity = members.reduce(
    (n, m) => n + weekDays.reduce((s, d) => s + available(m, d), 0),
    0,
  );
  const totalBooked = rows.reduce((n, a) => n + a.minutes, 0);
  const overs = members.filter((m) =>
    weekDays.some((d) => booked(rows, m.id, d) > available(m, d)),
  );
  const risks = new Set(
    rows
      .filter((a) => {
        const i = issueMap.get(a.issue);
        const m = plan.members.find((m) => m.id === a.member)!;
        return (
          (i?.due && a.date > i.due) ||
          booked(rows, m.id, a.date) > available(m, a.date)
        );
      })
      .map((a) => a.issue),
  );
  const unplanned = issues
    .filter(
      (i) =>
        i.category !== 'done' &&
        matchesIssue(i.key) &&
        ((!group && !search && !overOnly) ||
          members.some((m) => m.id === i.assignee?.id)),
    )
    .map((i) => ({
      ...i,
      left:
        i.remaining === null
          ? null
          : Math.max(
              0,
              i.remaining -
                plan.allocations
                  .filter((a) => a.issue === i.key && a.date >= week)
                  .reduce((n, a) => n + a.minutes, 0),
            ),
    }))
    .filter((i) => i.left === null || i.left > 0);
  const groups = [
    ...new Set(plan.members.map((m) => m.group).filter(Boolean)),
  ].sort();
  const h = (value: string) => Math.round(Number(value) * 60);
  function addAllocation(issue = '', person = '', date = week) {
    setError('');
    setDraft({
      issue,
      member: person || plan.members[0]?.id || '',
      date,
      end: date,
      minutes: 60,
      note: '',
      workingOnly: true,
    });
  }
  function editAllocation(a: Allocation) {
    setError('');
    setDraft({ ...a, end: a.date, workingOnly: false });
  }
  function saveAllocation(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    try {
      const selected = plan.members.find((m) => m.id === draft.member);
      if (!selected || !issueKey.test(draft.issue))
        throw Error('capacity:invalid');
      const entries = dates(draft.date, draft.end)
        .filter((d) => !draft.workingOnly || available(selected, d) > 0)
        .map((date) => ({
          id: draft.id || uid(),
          member: draft.member,
          issue: draft.issue,
          date,
          minutes: draft.minutes,
          note: draft.note,
        }));
      if (!entries.length || (draft.id && entries.length !== 1))
        throw Error('capacity:invalid');
      const old = plan.allocations.find((a) => a.id === draft.id);
      if (
        commit(
          mark(
            {
              ...plan,
              allocations: [
                ...plan.allocations.filter((a) => a.id !== draft.id),
                ...entries,
              ],
            },
            [draft.issue, ...(old ? [old.issue] : [])],
          ),
        )
      )
        setDraft(null);
    } catch (e) {
      setError(message(e));
    }
  }
  function move(id: string, target: string, date: string) {
    const a = plan.allocations.find((a) => a.id === id);
    if (!a || blocked || busy) return;
    commit(
      mark(
        {
          ...plan,
          allocations: plan.allocations.map((row) =>
            row.id === id ? { ...row, member: target, date } : row,
          ),
        },
        [a.issue],
      ),
    );
  }
  async function loadJira() {
    if (!user || busy || blocked || detectingDevTeam) return;
    if (!queryValid) { setError(tr('errors:jql')); return; }
    setBusy(true);
    setError('');
    try {
      const result = await api<CapacityResult>('capacity', {
        scope: user.scope,
        action: 'load',
        jql: teamQuery,
      });
      const next = structuredClone(latest.current);
      for (const i of result.issues) {
        if (!i.assignee) continue;
        const index = next.members.findIndex((m) => m.id === i.assignee!.id);
        if (index < 0)
          next.members.push(member(i.assignee.id, i.assignee.name, i.assignee.avatarUrl));
        else if (i.assignee.avatarUrl && next.members[index].avatarUrl !== i.assignee.avatarUrl)
          next.members[index] = { ...next.members[index], avatarUrl: i.assignee.avatarUrl };
      }
      for (const [key, remote] of Object.entries(result.plans)) {
        if (next.dirty.includes(key)) continue;
        next.allocations = next.allocations
          .filter((a) => a.issue !== key)
          .concat(remote?.allocations || []);
        next.remote[key] = remote?.revision || null;
      }
      for (const a of next.allocations)
        if (!next.members.some((m) => m.id === a.member))
          next.members.push(member(a.member, a.member));
      setSnapshot(result.plans);
      if (commit(next)) {
        setIssues(result.issues);
        setDevTeamApplied(teamConfigured);
        setError(
          [
            ...result.warnings.map((k) => tr(k)),
            ...(result.more ? [c('truncated')] : []),
          ].join(' '),
        );
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function loadActualComparison() {
    if (!user || busy || blocked || !actualKeys.length || actualKeys.length > 100) return;
    setBusy(true);
    setError('');
    try {
      const result = await api<Omit<ActualComparison, 'week' | 'keys'>>('capacity', {
        scope: user.scope,
        action: 'actual',
        keys: actualKeys,
        start: local(week),
        end: local(shift(week, 7)),
      });
      setActualComparison({ ...result, week, keys: actualKeys });
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function loadSharedCalendar() {
    const key = sharedIssue.trim().toUpperCase();
    if (!user || busy || blocked || !issueKey.test(key)) {
      setError(c('calendarKeyInvalid'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const value = await api<SharedCalendar | null>('capacity', { scope: user.scope, action: 'calendar-load', key });
      if (!value) {
        commit({ ...plan, sharedCalendarIssue: key, sharedCalendarRevision: null });
        setIncomingCalendar(null);
        setNotice(c('calendarMissing'));
      } else {
        setIncomingCalendar(value);
        setNotice('');
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  function applySharedCalendar() {
    if (!incomingCalendar) return;
    const sharedIds = new Set(incomingCalendar.members.map((person) => person.id));
    const usedIds = new Set(plan.allocations.map((allocation) => allocation.member));
    const retain = plan.members.filter((person) => !sharedIds.has(person.id) && usedIds.has(person.id));
    if (commit({
      ...plan,
      sharedCalendarIssue: sharedIssue.trim().toUpperCase(),
      sharedCalendarRevision: incomingCalendar.revision,
      members: [...incomingCalendar.members, ...retain],
      milestones: incomingCalendar.milestones,
      deliveredStatuses: incomingCalendar.deliveredStatuses,
    })) {
      setSharedIssue(sharedIssue.trim().toUpperCase());
      setIncomingCalendar(null);
      setPublishConfirm(false);
    }
  }
  async function publishSharedCalendar() {
    const key = sharedIssue.trim().toUpperCase();
    if (!user || busy || blocked || !issueKey.test(key)) {
      setError(c('calendarKeyInvalid'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const value: SharedCalendar = {
        version: 1,
        revision: uid(),
        members: plan.members,
        milestones: plan.milestones,
        deliveredStatuses: plan.deliveredStatuses || [],
      };
      const saved = await api<SharedCalendar>('capacity', {
        scope: user.scope,
        action: 'calendar-sync',
        key,
        expected: plan.sharedCalendarIssue === key ? plan.sharedCalendarRevision ?? null : null,
        value,
      });
      if (commit({ ...plan, sharedCalendarIssue: key, sharedCalendarRevision: saved.revision })) {
        setPublishConfirm(false);
        setNotice(c('calendarPublished'));
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function syncJira() {
    if (!user || busy || blocked) return;
    setBusy(true);
    setError('');
    const failures: string[] = [];
    for (const key of selectedSync) {
      const current = latest.current;
      const value: RemotePlan = {
        version: 1,
        revision: uid(),
        allocations: current.allocations.filter((a) => a.issue === key),
      };
      try {
        const saved = await api<RemotePlan>('capacity', {
          scope: user.scope,
          action: 'sync',
          key,
          expected: current.remote[key] ?? null,
          value,
        });
        if (
          !commit({
            ...latest.current,
            remote: { ...latest.current.remote, [key]: saved.revision },
            dirty: latest.current.dirty.filter((k) => k !== key),
          })
        ) {
          failures.push(`${key}: ${c('storageError')}`);
          break;
        }
      } catch (e) {
        failures.push(`${key}: ${message(e)}`);
      }
    }
    setBusy(false);
    setSyncDialog(false);
    setNotice(failures.length ? c('syncFailed') : c('syncDone'));
    setError(failures.join('\n'));
  }
  function exportPlan() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify({ version: 1, site, plan, issues }, null, 2)], {
        type: 'application/json',
      }),
    );
    link.download = `capacity-${site}-${day(Date.now())}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  async function importPlan(file?: File) {
    if (!file) return;
    try {
      if (file.size > 10000000) throw Error('capacity:importWrong');
      const v = JSON.parse(await file.text());
      if (!readBackup(v, site)) throw Error('capacity:importWrong');
      setIncoming(v);
    } catch (e) {
      setError(message(e));
    }
  }
  function applyImport() {
    if (!incoming) return;
    const next = mark(
      { ...incoming.plan, remote: plan.remote, dirty: plan.dirty },
      [
        ...plan.allocations.map((a) => a.issue),
        ...incoming.plan.allocations.map((a) => a.issue),
      ],
    );
    if (commit(next)) {
      setIssues(incoming.issues);
      setDevTeamApplied(false);
      setSharedIssue(next.sharedCalendarIssue || '');
      setIncoming(null);
      setBlocked(false);
    }
  }
  function deleteItem() {
    if (!confirmDelete) return;
    const { type, id } = confirmDelete;
    if (type === 'member' && plan.allocations.some((a) => a.member === id)) {
      setError(c('memberUsed'));
      setConfirmDelete(null);
      return;
    }
    const a = plan.allocations.find((a) => a.id === id);
    const next =
      type === 'allocation'
        ? mark(
            {
              ...plan,
              allocations: plan.allocations.filter((a) => a.id !== id),
            },
            a ? [a.issue] : [],
          )
        : type === 'member'
          ? { ...plan, members: plan.members.filter((m) => m.id !== id) }
          : { ...plan, milestones: plan.milestones.filter((m) => m.id !== id) };
    if (commit(next)) setConfirmDelete(null);
  }
  async function searchJiraGroups() {
    if (!user || !jiraGroupQuery.trim()) return;
    setRosterBusy(true); setError(''); setJiraMembers([]);
    try {
      const result = await api<{ groups: Array<{ id: string; name: string }> }>('capacity', {
        scope: user.scope, action: 'groupSearch', query: jiraGroupQuery,
      });
      setJiraGroups(result.groups);
      if (result.groups.length) {
        setJiraGroupId(result.groups[0].id);
        setJiraGroupName(result.groups[0].name);
        setImportTeam(result.groups[0].name);
      } else { setJiraGroupId(''); setJiraGroupName(''); setImportTeam(''); }
    } catch (e) { setError(message(e)); }
    finally { setRosterBusy(false); }
  }
  async function loadJiraGroup() {
    if (!user || !jiraGroupId) return;
    setRosterBusy(true); setError('');
    try {
      const result = await api<{ members: Array<{ id: string; name: string; avatarUrl?: string }>; total: number; truncated: boolean }>('capacity', {
        scope: user.scope, action: 'groupMembers', groupId: jiraGroupId,
      });
      setJiraMembers(result.members);
      if (result.truncated) setNotice(c('rosterTruncated'));
    } catch (e) { setError(message(e)); }
    finally { setRosterBusy(false); }
  }
  function importJiraMembers() {
    const targetGroup = importTeam.trim();
    if (!targetGroup || !jiraMembers.length || blocked || busy) return;
    const next = structuredClone(latest.current);
    for (const incoming of jiraMembers) {
      const current = next.members.find((person) => person.id === incoming.id);
      if (current) {
        current.name = incoming.name;
        current.group = targetGroup;
        if (incoming.avatarUrl) current.avatarUrl = incoming.avatarUrl;
      } else next.members.push({ ...member(incoming.id, incoming.name, incoming.avatarUrl), group: targetGroup });
    }
    if (commit(next)) {
      setNotice(c('rosterImported').replace('{{count}}', String(jiraMembers.length)));
      setJiraMembers([]);
      setJiraGroups([]);
      setJiraGroupId('');
      setJiraGroupName('');
      setJiraGroupQuery('');
    }
  }
  function saveFilter() {
    const name = filterName.trim();
    if (!name || (teamConfigured && !validDevTeamFilter(devTeam))) return;
    const value: SavedFilter = {
      id: selectedFilter || uid(), name, group, search, project, version,
      parent, query, overOnly, doneOnly, deliveredOnly, jql,
      devTeam: teamConfigured ? devTeam : undefined,
    };
    setSavedFilters((items) => [value, ...items.filter((item) => item.id !== value.id)].slice(0, 50));
    setSelectedFilter(value.id);
    setFilterName(name);
    setNotice(c('filterSaved'));
  }
  function applySavedFilter(id: string) {
    setSelectedFilter(id);
    const value = savedFilters.find((item) => item.id === id);
    if (!value) return;
    setFilterName(value.name);
    setGroup(value.group); setSearch(value.search); setProject(value.project);
    setVersion(value.version); setParent(value.parent); setQuery(value.query);
    setOverOnly(value.overOnly); setDoneOnly(value.doneOnly); setDeliveredOnly(value.deliveredOnly === true); setJql(value.jql);
    changeDevTeam(value.devTeam ?? emptyDevTeamFilter);
  }
  function previewSchedule() {
    try {
      const candidates = plan.members.filter((m) => !group || m.group === group);
      setAssistPreview(suggestSchedule(
        plan,
        unplanned.map((item) => ({ key: item.key, remaining: item.left, due: item.due, assignee: item.assignee })),
        candidates.map((m) => m.id), assistFrom, assistTo,
      ));
      setError('');
    } catch (e) { setError(message(e)); }
  }
  function applyScheduleSuggestions() {
    if (!assistPreview?.suggestions.length || blocked || busy) return;
    const keys = [...new Set(assistPreview.suggestions.map((item) => item.issue))];
    const allocations: Allocation[] = assistPreview.suggestions.map((item) => ({ ...item, id: uid(), note: '' }));
    if (commit(mark({ ...plan, allocations: [...plan.allocations, ...allocations] }, keys))) {
      setAssistOpen(false);
      setAssistPreview(null);
    }
  }
  const options = (items: string[]) => (
    <>
      <option value="">{c('all')}</option>
      {items.map((v) => (
        <option key={v}>{v}</option>
      ))}
    </>
  );
  const issueOptions = (
    <datalist id="capacity-issues">
      {issues.map((i) => (
        <option key={i.key} value={i.key}>
          {i.title}
        </option>
      ))}
    </datalist>
  );
  const errorNotice = error && (
    <p className="warn cp-message" role="alert">
      {error}
    </p>
  );
  return (
    <div className="capacity-page">
      {errorNotice}
      {notice && (
        <p className="cp-message" role="status">
          {notice}
        </p>
      )}
      {blocked && (
        <button
          onClick={() => {
            try {
              const value = localStorage.getItem(storageKey);
              const parsed = JSON.parse(value || 'null');
              if (!validPlan(parsed)) throw Error('capacity:invalid');
              raw.current = value;
              latest.current = parsed;
              setPlan(parsed);
              setSharedIssue(parsed.sharedCalendarIssue || '');
              setBlocked(false);
              setDraft(null);
              setEditor(null);
              setIncoming(null);
              setError('');
            } catch (e) {
              setError(message(e));
            }
          }}
        >
          {c('reloadLocal')}
        </button>
      )}
      {blocked && (
        <label>
          {c('import')}
          <input
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              void importPlan(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
      )}
      <fieldset className="cp-controls" disabled={busy || blocked}>
        <div className="cp-toolbar">
          <nav aria-label={c('title')}>
            {(['people', 'heatmap', 'schedule'] as const).map((v) => (
              <button
                key={v}
                aria-pressed={view === v}
                onClick={() => setView(v)}
              >
                {c(v)}
              </button>
            ))}
          </nav>
          <div className="cp-actions">
            <button onClick={() => setSettings(true)}>
              <Users />
              {c('settings')}
            </button>
              <button onClick={() => void loadActualComparison()} disabled={!user || !actualKeys.length || actualKeys.length > 100}>
                <RefreshCw />
                {c('planActual')}
              </button>
            <button onClick={exportPlan}>
              <Download />
              {c('export')}
            </button>
            <button
              className="button-primary"
              onClick={() => addAllocation()}
              disabled={!plan.members.length}
            >
              <Plus />
              {c('add')}
            </button>
          </div>
        </div>
        {!user && <p className="muted">{c('connect')}</p>}
        <div className="cp-filters">
          <div className="cp-week">
            <button
              aria-label={tr('calendar:previous')}
              onClick={() => setWeek(shift(week, -7))}
            >
              <ChevronLeft />
            </button>
            <label>
              {c('week')}
              <input
                type="date"
                required
                value={week}
                onChange={(e) => {
                  if (validDate(e.target.value))
                    setWeek(monday(e.target.value));
                }}
              />
            </label>
            <button
              aria-label={tr('calendar:next')}
              onClick={() => setWeek(shift(week, 7))}
            >
              <ChevronRight />
            </button>
            <button onClick={() => setWeek(monday(day(Date.now())))}>
              {c('today')}
            </button>
          </div>
          <label>
            {c('group')}
            <select
              aria-label={c('group')}
              value={group}
              onChange={(e) => setGroup(e.target.value)}
            >
              {options(groups)}
            </select>
          </label>
          <label>
            {c('search')}
            <input value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <label className="cp-checkbox">
            <input
              type="checkbox"
              checked={overOnly}
              onChange={(e) => setOverOnly(e.target.checked)}
            />
            {c('overOnly')}
          </label>
        </div>
        <p className="cp-team-hint">{c('teamMembersHint')}</p>
        {user && <div className="cp-filter-grid cp-dev-team">
          <DevTeamFields filter={devTeam} change={changeDevTeam} teams={myDevTeams?.teams} />
          <button type="button" onClick={() => void loadJira()} disabled={detectingDevTeam || busy || !teamQuery.trim()}>
            <RefreshCw />{c('devTeamApply')}
          </button>
          {(detectingDevTeam || devTeamStatus) && <small className="muted" role="status">
            {detectingDevTeam ? c('devTeamDetecting') : c(devTeamStatus)}
            {devTeamStatus === 'devTeamDetected' && ` ${myDevTeams?.teams.find(team => team.value === devTeam.value)?.label ?? devTeam.value}`}
          </small>}
        </div>}
        <details className="cp-advanced">
          <summary>
            {c('jql')} · {c('project')} · {c('version')}
            <ChevronDown className="dropdown-chevron" aria-hidden="true" />
          </summary>
          <div className="cp-saved-filter">
            <label>
              {c('savedFilters')}
              <select value={selectedFilter} onChange={(e) => applySavedFilter(e.target.value)}>
                <option value="">{c('chooseFilter')}</option>
                {savedFilters.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label>
              {c('filterName')}
              <input maxLength={80} value={filterName} onChange={(e) => setFilterName(e.target.value)} />
            </label>
            <button type="button" disabled={!filterName.trim() || (teamConfigured && !validDevTeamFilter(devTeam))} onClick={saveFilter}>{c('saveFilter')}</button>
            <button type="button" disabled={!selectedFilter} onClick={() => {
              setSavedFilters((items) => items.filter((item) => item.id !== selectedFilter));
              setSelectedFilter(''); setFilterName('');
            }}>{c('deleteFilter')}</button>
          </div>
          <form
            className="cp-jql"
            onSubmit={(e) => {
              e.preventDefault();
              void loadJira();
            }}
          >
            <label>
              {c('jql')}
              <input
                value={jql}
                maxLength={4000}
                onChange={(e) => {
                  changeDevTeam(devTeam);
                  setJql(e.target.value);
                }}
              />
            </label>
            <button disabled={!user || !teamQuery.trim() || busy || detectingDevTeam}>
              <RefreshCw />
              {c('reload')}
            </button>
            <button
              type="button"
              disabled={!user || !plan.dirty.length}
              onClick={() => {
                setSelectedSync([...plan.dirty]);
                setSyncDialog(true);
              }}
            >
              <Upload />
              {c('sync')} ({plan.dirty.length})
            </button>
          </form>
          <div className="cp-filter-grid">
            <label>
              {c('project')}
              <select
                value={project}
                onChange={(e) => setProject(e.target.value)}
              >
                {options([...new Set(issues.map((i) => i.project))].sort())}
              </select>
            </label>
            <label>
              {c('version')}
              <select
                value={version}
                onChange={(e) => setVersion(e.target.value)}
              >
                {options(
                  [...new Set(issues.flatMap((i) => i.versions))].sort(),
                )}
              </select>
            </label>
            <label>
              {c('parent')}
              <select
                value={parent}
                onChange={(e) => setParent(e.target.value)}
              >
                {options(
                  [
                    ...new Set(issues.map((i) => i.parent).filter(Boolean)),
                  ].sort(),
                )}
              </select>
            </label>
            <label>
              {c('query')}
              <input value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <label className="cp-checkbox">
              <input
                type="checkbox"
                checked={doneOnly}
                onChange={(e) => setDoneOnly(e.target.checked)}
              />
              {c('doneOnly')}
            </label>
            <label className="cp-checkbox" title={plan.deliveredStatuses?.join(', ') || c('deliveredConfigureHint')}>
              <input
                type="checkbox"
                checked={deliveredOnly}
                disabled={!plan.deliveredStatuses?.length}
                onChange={(e) => setDeliveredOnly(e.target.checked)}
              />
              {c('deliveredOnly')}
            </label>
          </div>
          <p className="muted">{c('filtered')}</p>
          <button
            type="button"
            onClick={() => {
              setGroup('');
              setSearch('');
              setProject('');
              setVersion('');
              setParent('');
              setQuery('');
              setOverOnly(false);
              setDoneOnly(false);
              setDeliveredOnly(false);
              setSelectedFilter('');
              setFilterName('');
            }}
          >
            {tr('common:reset')}
          </button>
        </details>
      </fieldset>
      <div className="cp-kpis">
        {[
          [c('booked'), hours(totalBooked)],
          [c('capacity'), hours(totalCapacity)],
          [c('utilization'), percent(totalBooked, totalCapacity)],
          [c('over'), String(overs.length)],
          [c('unplanned'), String(unplanned.length)],
          [c('atRisk'), String(risks.size)],
        ].map(([label, value]) => (
          <article key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
          </article>
        ))}
      </div>
      {actualKeys.length > 100 && <p className="muted cp-message">{c('actualLimit')}</p>}
      {currentActual && (
        <section className="workspace-card cp-reconciliation">
          <div className="cp-panel-head">
            <h2>{c('planActual')}</h2>
            <span>{week} · {shift(week, 6)}</span>
          </div>
          <p className="muted">{c('actualNote')}</p>
          <div className="cp-matrix-scroll" tabIndex={0} role="region" aria-label={c('planActual')}>
            <table className="cp-matrix">
              <thead><tr><th>{c('person')}</th><th>{c('issue')}</th><th>{c('planned')}</th><th>{c('actual')}</th><th>{c('variance')}</th></tr></thead>
              <tbody>
                {actualRows.map((row) => {
                  const person = plan.members.find((m) => m.id === row.member)?.name || currentActual.names[row.member] || row.member;
                  return <tr key={`${row.member}-${row.issue}`}><th scope="row">{person}</th><td>{row.issue}</td><td>{hours(row.planned)}</td><td>{hours(row.actual)}</td><td>{hours(row.actual - row.planned)}</td></tr>;
                })}
                {!actualRows.length && <tr><td colSpan={5}>{c('actualEmpty')}</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <details className="cp-fit workspace-card">
        <summary>{c('fit')}</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            try {
              setFitPreview(
                fit(plan, fitPerson, fitFrom, fitTo, Math.round(fitHours * 60)),
              );
              setError('');
            } catch (err) {
              setError(message(err));
            }
          }}
        >
          <div className="cp-filter-grid">
            <label>
              {c('person')}
              <select
                aria-label={c('person')}
                required
                value={fitPerson}
                onChange={(e) => setFitPerson(e.target.value)}
              >
                <option value="">{c('choose')}</option>
                {plan.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {c('issue')}
              <input
                required
                pattern="[A-Z][A-Z0-9_]*-[0-9]+"
                list="capacity-issues"
                value={fitIssue}
                onChange={(e) => setFitIssue(e.target.value.toUpperCase())}
              />
            </label>
            <label>
              {c('from')}
              <input
                type="date"
                required
                value={fitFrom}
                onChange={(e) => setFitFrom(e.target.value)}
              />
            </label>
            <label>
              {c('to')}
              <input
                type="date"
                required
                min={fitFrom}
                value={fitTo}
                onChange={(e) => setFitTo(e.target.value)}
              />
            </label>
            <label>
              {c('hours')}
              <input
                type="number"
                min="0.25"
                max="8784"
                step="0.25"
                required
                value={fitHours}
                onChange={(e) => setFitHours(Number(e.target.value))}
              />
            </label>
            <button disabled={busy || blocked}>{c('check')}</button>
          </div>
        </form>
        {fitPreview && (
          <div className="cp-fit-result">
            <strong>
              {fitPreview.left
                ? `${c('shortage')}: ${hours(fitPreview.left)}`
                : c('fits')}
            </strong>
            <p>
              {fitPreview.slots
                .map((s) => `${s.date}: ${hours(s.minutes)}`)
                .join(' · ')}
            </p>
            <button
              disabled={busy || blocked || !!fitPreview.left}
              onClick={() => {
                const current = fit(
                  plan,
                  fitPerson,
                  fitFrom,
                  fitTo,
                  Math.round(fitHours * 60),
                );
                if (current.left || !issueKey.test(fitIssue)) return;
                commit(
                  mark(
                    {
                      ...plan,
                      allocations: [
                        ...plan.allocations,
                        ...current.slots.map((s) => ({
                          ...s,
                          id: uid(),
                          member: fitPerson,
                          issue: fitIssue,
                          note: '',
                        })),
                      ],
                    },
                    [fitIssue],
                  ),
                );
              }}
            >
              {c('applyFit')}
            </button>
          </div>
        )}
      </details>
      {!members.length && (
        <div className="cp-empty">
          {plan.members.length ? c('noData') : c('emptyMembers')}
        </div>
      )}
      {view === 'people' && (
        <div className="cp-people">
          {members.map((m) => {
            const used = booked(rows, m.id),
              cap = weekDays.reduce((n, d) => n + available(m, d), 0);
            const status = weekDays.some(
              (d) => booked(rows, m.id, d) > available(m, d),
            )
              ? 'over'
              : level(used, cap);
            return (
              <article key={m.id} className={`cp-person cp-${status}`}>
                <div className="cp-person-heading">
                  <MemberAvatar value={m} />
                  <div>
                    <strong>{m.name}</strong>
                    <small>
                      {m.group || '-'} · {c(status)}
                    </small>
                  </div>
                  <div className="cp-person-total">
                    <strong>{percent(used, cap)}</strong>
                    <small>
                      {hours(used)} / {hours(cap)}
                    </small>
                  </div>
                  <button
                    disabled={busy || blocked}
                    onClick={() => openMember(m)}
                  >
                    {c('edit')}
                  </button>
                </div>
                <div className="cp-track">
                  <i
                    style={{
                      width: `${cap ? Math.min(100, (used / cap) * 100) : used ? 100 : 0}%`,
                    }}
                  />
                </div>
                <div className="cp-person-footer">
                  <span>
                    {used > cap ? c('excess') : c('available')}:{' '}
                    {hours(Math.abs(cap - used))}
                  </span>
                  <div>
                    {[
                      ...new Set(
                        rows
                          .filter((a) => a.member === m.id)
                          .map((a) => a.issue),
                      ),
                    ].map((key) => (
                      <button
                        className="cp-issue-link"
                        key={key}
                        disabled={!user}
                        onClick={() => openIssue(key)}
                      >
                        {key}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="cp-person-days">
                  {weekDays.map((d) => (
                    <button
                      key={d}
                      title={`${d}: ${hours(booked(rows, m.id, d))} / ${hours(available(m, d))}`}
                      className={`cp-${level(booked(rows, m.id, d), available(m, d))}`}
                      disabled={busy || blocked}
                      onClick={() => {
                        setView('schedule');
                      }}
                    >
                      <span>{d.slice(5)}</span>
                      <strong>{hours(booked(rows, m.id, d))}</strong>
                    </button>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
      {view === 'heatmap' && (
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
                      const used = booked(rows, m.id, d),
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
                      {hours(booked(rows, m.id))} /{' '}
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
                      used = rows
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
      )}
      {view === 'schedule' && (
        <section className="workspace-card cp-schedule">
          <div className="cp-panel-head">
            <h2>{c('schedule')}</h2>
            <label>
              {c('zoom')}
              <input
                aria-label={c('zoom')}
                type="range"
                min="140"
                max="320"
                step="10"
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
              />
            </label>
            <button
              onClick={() => {
                setWeek(monday(day(Date.now())));
                if (timeline.current)
                  timeline.current.scrollLeft = Math.max(
                    0,
                    ((new Date().getDay() + 6) % 7) * zoom,
                  );
              }}
            >
              {c('recenter')}
            </button>
          </div>
          <p className="muted cp-hint">{c('drop')}</p>
          <div
            className="cp-timeline"
            ref={timeline}
            tabIndex={0}
            role="region"
            aria-label={c('schedule')}
          >
            <table
              style={{
                width: `calc(var(--cp-person-width, 220px) + ${7 * zoom}px)`,
                tableLayout: 'fixed',
              }}
            >
              <colgroup>
                <col style={{ width: 'var(--cp-person-width, 220px)' }} />
                {weekDays.map((d) => (
                  <col key={d} style={{ width: zoom }} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th>{c('person')}</th>
                  {weekDays.map((d) => (
                    <th
                      key={d}
                      className={d === day(Date.now()) ? 'cp-today' : ''}
                    >
                      <strong>
                        {new Date(d + 'T12:00:00').toLocaleDateString(
                          language,
                          { weekday: 'short', month: 'short', day: 'numeric' },
                        )}
                      </strong>
                      {d === day(Date.now()) && (
                        <small>{tr('calendar:today')}</small>
                      )}
                      {plan.milestones
                        .filter((m) => m.date === d)
                        .map((m) => (
                          <span key={m.id} className="cp-milestone">
                            {m.kind}: {m.name}
                          </span>
                        ))}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...members]
                  .sort(
                    (a, b) =>
                      a.group.localeCompare(b.group) ||
                      a.name.localeCompare(b.name),
                  )
                  .map((m, index, sorted) => (
                    <Fragment key={m.id}>
                      {(index === 0 || sorted[index - 1].group !== m.group) && (
                        <tr className="cp-group-row">
                          <th colSpan={8}>
                            <button
                              aria-expanded={!collapsedGroups.includes(m.group)}
                              onClick={() =>
                                setCollapsedGroups(
                                  collapsedGroups.includes(m.group)
                                    ? collapsedGroups.filter(
                                        (g) => g !== m.group,
                                      )
                                    : [...collapsedGroups, m.group],
                                )
                              }
                            >
                              {collapsedGroups.includes(m.group) ? '▸' : '▾'}{' '}
                              {m.group || c('people')} ·{' '}
                              {
                                sorted.filter(
                                  (person) => person.group === m.group,
                                ).length
                              }
                            </button>
                          </th>
                        </tr>
                      )}
                      <tr hidden={collapsedGroups.includes(m.group)}>
                        <th scope="row">
                          <span className="cp-member-identity"><MemberAvatar value={m} small /><strong>{m.name}</strong></span>
                          <small>{m.group}</small>
                          <span>
                            {hours(booked(rows, m.id))} /{' '}
                            {hours(
                              weekDays.reduce((n, d) => n + available(m, d), 0),
                            )}
                          </span>
                        </th>
                        {weekDays.map((d) => (
                          <td
                            key={d}
                            className={d === day(Date.now()) ? 'cp-today' : ''}
                            onDragOver={(e) => {
                              if (!busy && !blocked) e.preventDefault();
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              move(
                                e.dataTransfer.getData(
                                  'application/x-capacity-allocation',
                                ),
                                m.id,
                                d,
                              );
                            }}
                          >
                            <div
                              className={`cp-day-total cp-${level(booked(rows, m.id, d), available(m, d))}`}
                            >
                              {hours(booked(rows, m.id, d))} /{' '}
                              {hours(available(m, d))}
                              {m.exceptions[d] && (
                                <small>
                                  {m.exceptions[d].reason || c('leave')}
                                </small>
                              )}
                            </div>
                            {rows
                              .filter((a) => a.member === m.id && a.date === d)
                              .map((a) => {
                                const i = issueMap.get(a.issue);
                                return (
                                  <article
                                    key={a.id}
                                    className={`cp-allocation${i?.due && a.date > i.due ? ' cp-late' : ''}`}
                                    draggable={!busy && !blocked}
                                    onDragStart={(e) =>
                                      e.dataTransfer.setData(
                                        'application/x-capacity-allocation',
                                        a.id,
                                      )
                                    }
                                  >
                                    <button
                                      className="cp-card-title"
                                      disabled={busy || blocked}
                                      onClick={() => editAllocation(a)}
                                    >
                                      <strong>
                                        {a.issue} · {hours(a.minutes)}
                                      </strong>
                                      <span>{i?.title || a.issue}</span>
                                    </button>
                                    <small>
                                      {i?.status || '-'}
                                      {i?.due ? ` · ${c('due')}: ${i.due}` : ''}
                                    </small>
                                    {i?.versions.length ? (
                                      <small>{i.versions.join(', ')}</small>
                                    ) : null}
                                    {i?.start && (
                                      <small>
                                        {c('start')}: {i.start}
                                      </small>
                                    )}
                                    {a.note && <p>{a.note}</p>}
                                    <div className="cp-card-actions">
                                      <button
                                        disabled={busy || blocked}
                                        onClick={() => editAllocation(a)}
                                      >
                                        {c('edit')}
                                      </button>
                                      <button
                                        disabled={!user}
                                        onClick={() => openIssue(a.issue)}
                                      >
                                        {c('open')}
                                      </button>
                                    </div>
                                  </article>
                                );
                              })}
                            <button
                              className="cp-add-cell"
                              aria-label={`${c('add')} · ${m.name} · ${d}`}
                              disabled={busy || blocked}
                              onClick={() => addAllocation('', m.id, d)}
                            >
                              <Plus />
                            </button>
                          </td>
                        ))}
                      </tr>
                    </Fragment>
                  ))}
              </tbody>
            </table>
          </div>
          <Legend />
        </section>
      )}
      <details
        className="workspace-card cp-unplanned"
        open={view === 'schedule'}
      >
        <summary>
          {c('unplanned')} ({unplanned.length})
        </summary>
        <div className="cp-unplanned-toolbar">
          <button type="button" disabled={busy || blocked || !unplanned.length || !plan.members.length} onClick={() => {
            setAssistFrom(week); setAssistTo(shift(week, 4)); setAssistPreview(null); setAssistOpen(true);
          }}>{c('suggestSchedule')}</button>
        </div>
        <div className="cp-unplanned-list">
          {unplanned.length ? (
            unplanned.map((i) => (
              <article key={i.key}>
                <div>
                  <strong>
                    {i.key} · {i.title}
                  </strong>
                  <small>
                    {i.assignee?.name || '-'} · {i.status} ·{' '}
                    {i.left === null ? c('unknown') : hours(i.left)}
                  </small>
                </div>
                <button
                  disabled={busy || blocked || !plan.members.length}
                  onClick={() => {
                    addAllocation(i.key, i.assignee?.id);
                  }}
                >
                  {c('assign')}
                </button>
              </article>
            ))
          ) : (
            <p>{c('noData')}</p>
          )}
        </div>
      </details>
      <p className="muted cp-hint">{c('localNotice')}</p>
      {issueOptions}
      {draft && (
        <Modal
          title={c(draft.id ? 'edit' : 'add')}
          close={() => !busy && setDraft(null)}
        >
          {errorNotice}
          <form onSubmit={saveAllocation}>
            <div className="modal-scroll-body">
              <fieldset disabled={busy || blocked} className="cp-form-grid">
                <label>
                  {c('issue')}
                  <input
                    required
                    list="capacity-issues"
                    pattern="[A-Z][A-Z0-9_]*-[0-9]+"
                    value={draft.issue}
                    onChange={(e) =>
                      setDraft({ ...draft, issue: e.target.value.toUpperCase() })
                    }
                  />
                </label>
                <label>
                  {c('person')}
                  <select
                    aria-label={c('person')}
                    required
                    value={draft.member}
                    onChange={(e) =>
                      setDraft({ ...draft, member: e.target.value })
                    }
                  >
                    <option value="">{c('choose')}</option>
                    {plan.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {c('from')}
                  <input
                    type="date"
                    required
                    value={draft.date}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        date: e.target.value,
                        end:
                          draft.id || draft.end < e.target.value
                            ? e.target.value
                            : draft.end,
                      })
                    }
                  />
                </label>
                {!draft.id && (
                  <label>
                    {c('to')}
                    <input
                      type="date"
                      required
                      min={draft.date}
                      value={draft.end}
                      onChange={(e) =>
                        setDraft({ ...draft, end: e.target.value })
                      }
                    />
                  </label>
                )}
                <label>
                  {c('dailyHours')}
                  <input
                    type="number"
                    required
                    min="0.25"
                    max="24"
                    step="0.25"
                    value={draft.minutes / 60}
                    onChange={(e) =>
                      setDraft({ ...draft, minutes: h(e.target.value) })
                    }
                  />
                </label>
                {!draft.id && (
                  <label className="cp-checkbox">
                    <input
                      type="checkbox"
                      checked={draft.workingOnly}
                      onChange={(e) =>
                        setDraft({ ...draft, workingOnly: e.target.checked })
                      }
                    />
                    {c('weekdaysOnly')}
                  </label>
                )}
                <label className="cp-span">
                  {c('note')}
                  <textarea
                    maxLength={1000}
                    value={draft.note}
                    onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                  />
                </label>
              </fieldset>
            </div>
            <footer>
              {draft.id && (
                <button
                  type="button"
                  disabled={busy || blocked}
                  onClick={() =>
                    setConfirmDelete({ type: 'allocation', id: draft.id! })
                  }
                >
                  {c('remove')}
                </button>
              )}
              <button disabled={busy || blocked} className="button-primary">
                {c('save')}
              </button>
            </footer>
          </form>
        </Modal>
      )}
      {settings && (
        <Modal title={c('settings')} close={() => setSettings(false)}>
          {errorNotice}
          <section className="cp-jira-roster">
            <h3>{c('importJiraTeam')}</h3>
            <p className="muted">{c('jiraRosterHelp')}</p>
            <div className="cp-roster-search">
              <label>{c('jiraGroupSearch')}<input value={jiraGroupQuery} onChange={(e) => setJiraGroupQuery(e.target.value)} maxLength={255} /></label>
              <button type="button" disabled={!user || rosterBusy || !jiraGroupQuery.trim()} onClick={() => void searchJiraGroups()}>{rosterBusy ? c('loading') : c('searchGroups')}</button>
            </div>
            {!!jiraGroups.length && (
              <div className="cp-roster-pick">
                <label>{c('jiraGroup')}<select value={jiraGroupId} onChange={(e) => {
                  const selected = jiraGroups.find((item) => item.id === e.target.value);
                  setJiraGroupId(e.target.value); setJiraGroupName(selected?.name || '');
                  setImportTeam(selected?.name || ''); setJiraMembers([]);
                }}>{jiraGroups.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                <button type="button" disabled={rosterBusy || !jiraGroupId} onClick={() => void loadJiraGroup()}>{rosterBusy ? c('loading') : c('loadRoster')}</button>
              </div>
            )}
            {!!jiraMembers.length && (
              <>
                <label className="cp-roster-team">{c('localTeam')}<input value={importTeam} onChange={(e) => setImportTeam(e.target.value)} maxLength={255} /></label>
                <p className="muted">{jiraGroupName} · {jiraMembers.length} {c('people')}</p>
                <div className="cp-roster-preview">
                  {jiraMembers.slice(0, 100).map((person) => (
                    <div key={person.id}><MemberAvatar value={{ ...member(person.id, person.name, person.avatarUrl), group: importTeam }} small /><span>{person.name}</span></div>
                  ))}
                  {jiraMembers.length > 100 && <small>{c('rosterPreviewLimit')}</small>}
                </div>
                <button type="button" className="button-primary" disabled={blocked || busy || !importTeam.trim()} onClick={importJiraMembers}>{c('importRoster')}</button>
              </>
            )}
          </section>
          <div className="cp-member-list">
            {plan.members.map((m) => (
              <div key={m.id}>
                <span>
                  <span className="cp-member-identity"><MemberAvatar value={m} small /><strong>{m.name}</strong></span>
                  <small>
                    {m.group} · {hours(m.week.reduce((n, v) => n + v, 0))}
                  </small>
                </span>
                <button
                  disabled={busy || blocked}
                  onClick={() => openMember(m)}
                >
                  {c('edit')}
                </button>
                <button
                  disabled={busy || blocked}
                  onClick={() => setConfirmDelete({ type: 'member', id: m.id })}
                >
                  {c('remove')}
                </button>
              </div>
            ))}
          </div>
          <button
            disabled={busy || blocked}
            onClick={() => openMember(member('', ''))}
          >
            <Plus />
            {c('addMember')}
          </button>
          <h3>{c('milestones')}</h3>
          <form
            className="cp-form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              if (
                commit({
                  ...plan,
                  milestones: [
                    ...plan.milestones,
                    {
                      id: uid(),
                      name: milestoneName,
                      date: milestoneDate,
                      kind: milestoneKind,
                    },
                  ],
                })
              )
                setMilestoneName('');
            }}
          >
            <label>
              {c('milestoneName')}
              <input
                required
                maxLength={255}
                value={milestoneName}
                onChange={(e) => setMilestoneName(e.target.value)}
              />
            </label>
            <label>
              {c('date')}
              <input
                type="date"
                required
                value={milestoneDate}
                onChange={(e) => setMilestoneDate(e.target.value)}
              />
            </label>
            <label>
              {c('kind')}
              <input
                required
                maxLength={255}
                value={milestoneKind}
                onChange={(e) => setMilestoneKind(e.target.value)}
              />
            </label>
            <button disabled={busy || blocked}>{c('addMilestone')}</button>
          </form>
          <ul>
            {plan.milestones.map((m) => (
              <li key={m.id}>
                {m.date} · {m.kind}: {m.name}{' '}
                <button
                  disabled={busy || blocked}
                  onClick={() =>
                    setConfirmDelete({ type: 'milestone', id: m.id })
                  }
                >
                  {c('remove')}
                </button>
              </li>
            ))}
          </ul>
          <h3>{c('import')}</h3>
          <p>{c('backup')}</p>
          <label>
            {c('import')}
            <input
              disabled={busy || blocked}
              type="file"
              accept="application/json,.json"
              onChange={(e) => {
                void importPlan(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </Modal>
      )}
      {editor && (
        <Modal title={c('rename')} close={() => setEditor(null)}>
          {errorNotice}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const id = editor.id || uid();
              const exists = plan.members.some((m) => m.id === id);
              if (exists && editingMember.current !== id) {
                setError(c('invalid'));
                return;
              }
              if (
                commit({
                  ...plan,
                  members: exists
                    ? plan.members.map((m) =>
                        m.id === id ? { ...editor, id } : m,
                      )
                    : [...plan.members, { ...editor, id }],
                })
              )
                setEditor(null);
            }}
          >
            <div className="modal-scroll-body">
              <label>
                {c('name')}
                <input
                  required
                  maxLength={255}
                  value={editor.name}
                  onChange={(e) => setEditor({ ...editor, name: e.target.value })}
                />
              </label>
              <label>
                {c('memberId')}
                <input
                  maxLength={200}
                  disabled={editingMember.current !== null}
                  value={editor.id}
                  onChange={(e) => setEditor({ ...editor, id: e.target.value })}
                />
              </label>
              <label>
                {c('group')}
                <input
                  maxLength={255}
                  value={editor.group}
                  onChange={(e) =>
                    setEditor({ ...editor, group: e.target.value })
                  }
                />
              </label>
              <h3>{c('weekly')}</h3>
              <div className="cp-form-grid">
                {c('workdayLabels')
                  .split(',')
                  .map((label, index) => (
                    <label key={index}>
                      {label}
                      <input
                        required
                        type="number"
                        min="0"
                        max="24"
                        step="0.25"
                        value={editor.week[index] / 60}
                        onChange={(e) =>
                          setEditor({
                            ...editor,
                            week: editor.week.map((v, n) =>
                              n === index ? h(e.target.value) : v,
                            ),
                          })
                        }
                      />
                    </label>
                  ))}
              </div>
              <h3>{c('exceptions')}</h3>
              <div className="cp-form-grid">
                <label>
                  {c('from')}
                  <input
                    type="date"
                    value={exceptionFrom}
                    onChange={(e) => setExceptionFrom(e.target.value)}
                  />
                </label>
                <label>
                  {c('to')}
                  <input
                    type="date"
                    value={exceptionTo}
                    onChange={(e) => setExceptionTo(e.target.value)}
                  />
                </label>
                <label>
                  {c('override')}
                  <input
                    type="number"
                    min="0"
                    max="24"
                    step="0.25"
                    value={exceptionHours}
                    onChange={(e) => setExceptionHours(Number(e.target.value))}
                  />
                </label>
                <label>
                  {c('reason')}
                  <input
                    maxLength={255}
                    value={exceptionReason}
                    onChange={(e) => setExceptionReason(e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const overrides = Object.fromEntries(
                        dates(exceptionFrom, exceptionTo).map((d) => [
                          d,
                          {
                            minutes: Math.round(exceptionHours * 60),
                            reason: exceptionReason,
                          },
                        ]),
                      );
                      setEditor({
                        ...editor,
                        exceptions: { ...editor.exceptions, ...overrides },
                      });
                    } catch (e) {
                      setError(message(e));
                    }
                  }}
                >
                  {c('add')}
                </button>
              </div>
              <div className="cp-exceptions">
                {Object.entries(editor.exceptions)
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([d, v]) => (
                    <div key={d}>
                      {d} · {hours(v.minutes)} · {v.reason}
                      <button
                        type="button"
                        onClick={() =>
                          setEditor({
                            ...editor,
                            exceptions: Object.fromEntries(
                              Object.entries(editor.exceptions).filter(
                                ([date]) => date !== d,
                              ),
                            ),
                          })
                        }
                      >
                        {c('remove')}
                      </button>
                    </div>
                  ))}
              </div>
            </div>
            <footer>
              <button disabled={busy || blocked} className="button-primary">
                {c('save')}
              </button>
            </footer>
          </form>
        </Modal>
      )}
      {syncDialog && (
        <Modal title={c('sync')} close={() => !busy && setSyncDialog(false)}>
          <div className="modal-scroll-body">
            {errorNotice}
            <p>{c('syncIntro')}</p>
            {plan.dirty.map((key) => (
              <div className="cp-sync-row" key={key}>
                <label className="cp-checkbox">
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={selectedSync.includes(key)}
                    onChange={(e) =>
                      setSelectedSync(
                        e.target.checked
                          ? [...selectedSync, key]
                          : selectedSync.filter((k) => k !== key),
                      )
                    }
                  />
                  {key} · {plan.allocations.filter((a) => a.issue === key).length}{' '}
                  {c('allocations')}
                </label>
              </div>
            ))}
          </div>
          <footer>
            <button
              disabled={busy || blocked || !selectedSync.length}
              onClick={() => void syncJira()}
            >
              {busy ? c('loading') : c('confirm')}
            </button>
          </footer>
        </Modal>
      )}
      {!!plan.dirty.length && Object.keys(snapshot).length > 0 && (
        <details className="cp-advanced">
          <summary>{c('conflictCompare')}</summary>
          {plan.dirty
            .filter((k) => Object.hasOwn(snapshot, k))
            .map((key) => (
              <div className="cp-sync-row" key={key}>
                <span>
                  {key} · {c('localRows')}:{' '}
                  {plan.allocations.filter((a) => a.issue === key).length} ·{' '}
                  {c('remoteRows')}: {snapshot[key]?.allocations.length || 0}
                </span>
                <button
                  disabled={busy || blocked}
                  onClick={() => setRemoteKey(key)}
                >
                  {c('useRemote')}
                </button>
              </div>
            ))}
        </details>
      )}
      {remoteKey && (
        <Modal title={c('confirm')} close={() => setRemoteKey('')}>
          <p>
            {c('confirmRemote')} {remoteKey}
          </p>
          <div className="cp-exceptions">
            {(snapshot[remoteKey]?.allocations || []).map((a) => (
              <div key={a.id}>
                {a.date} ·{' '}
                {plan.members.find((m) => m.id === a.member)?.name || a.member}{' '}
                · {hours(a.minutes)}
                <span>{a.note}</span>
              </div>
            ))}
          </div>
          <button
            disabled={busy || blocked}
            onClick={() => {
              const value = snapshot[remoteKey];
              const allocations = plan.allocations
                .filter((a) => a.issue !== remoteKey)
                .concat(value?.allocations || []);
              const next = {
                ...plan,
                allocations,
                members: [...plan.members],
                dirty: plan.dirty.filter((k) => k !== remoteKey),
                remote: {
                  ...plan.remote,
                  [remoteKey]: value?.revision || null,
                },
              };
              for (const a of allocations)
                if (!next.members.some((m) => m.id === a.member))
                  next.members.push(member(a.member, a.member));
              if (commit(next)) setRemoteKey('');
            }}
          >
            {c('confirm')}
          </button>
        </Modal>
      )}
      {incoming && (
        <Modal title={c('importConfirm')} close={() => setIncoming(null)}>
          {errorNotice}
          <p>
            {incoming.plan.members.length} {c('people')} ·{' '}
            {incoming.plan.allocations.length} {c('allocations')}
          </p>
          <button disabled={busy} onClick={applyImport}>
            {c('confirm')}
          </button>
        </Modal>
      )}
      {confirmDelete && (
        <Modal title={c('confirm')} close={() => setConfirmDelete(null)}>
          <p>{c('deleteConfirm')}</p>
          <button
            disabled={busy || blocked}
            onClick={() => {
              deleteItem();
              if (confirmDelete.type === 'allocation') setDraft(null);
            }}
          >
            {c('remove')}
          </button>
        </Modal>
      )}
      {assistOpen && (
        <Modal title={c('suggestSchedule')} close={() => setAssistOpen(false)}>
          <div className="modal-scroll-body">
            {errorNotice}
            <p>{c('scheduleAssistIntro')}</p>
            <form className="cp-schedule-assist" onSubmit={(e) => { e.preventDefault(); previewSchedule(); }}>
              <label>{c('from')}<input type="date" required value={assistFrom} onChange={(e) => { setAssistFrom(e.target.value); setAssistPreview(null); }} /></label>
              <label>{c('to')}<input type="date" required min={assistFrom} value={assistTo} onChange={(e) => { setAssistTo(e.target.value); setAssistPreview(null); }} /></label>
              <button disabled={busy || blocked || !plan.members.length}>{c('previewSchedule')}</button>
            </form>
            {assistPreview && (
              <div className="cp-schedule-preview">
                <strong>{assistPreview.suggestions.length} {c('suggestedSlots')}</strong>
                {!!assistPreview.noEstimate.length && <p>{c('unknown')}: {assistPreview.noEstimate.join(', ')}</p>}
                {!!assistPreview.unfilled.length && <p>{c('unfilled')}: {assistPreview.unfilled.map((item) => `${item.issue} (${hours(item.minutes)})`).join(', ')}</p>}
                <div className="cp-schedule-preview-list">
                  {assistPreview.suggestions.map((item, index) => (
                    <div key={`${item.issue}-${item.member}-${item.date}-${index}`}>
                      <strong>{item.issue}</strong><span>{item.date}</span>
                      <span>{plan.members.find((person) => person.id === item.member)?.name || item.member}</span>
                      <b>{hours(item.minutes)}</b>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          {assistPreview && (
            <footer>
              <button type="button" onClick={() => setAssistPreview(null)}>{tr('common:cancel')}</button>
              <button type="button" className="button-primary" disabled={busy || blocked || !assistPreview.suggestions.length} onClick={applyScheduleSuggestions}>{c('applySuggestions')}</button>
            </footer>
          )}
        </Modal>
      )}
    </div>
  );
}

function Legend() {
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

function MemberAvatar({ value, small = false }: { value: Member; small?: boolean }) {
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
