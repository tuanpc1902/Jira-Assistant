import { CatalogTicketInput } from './IssuePicker';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  RefreshCw,
  Upload,
  Users,
} from 'lucide-react';
import { tr } from './i18n';
import { api, day, local, monday, type Issue, type User } from './model';
import { Modal } from './uiPrimitives';
import { DevTeamFields } from './DevTeamFields';
import { addDevTeamToJql, emptyDevTeamFilter, validDevTeamFilter, type DevTeamFilter } from './jqlBuilder';
import type { CapacityDevTeams } from '../shared/capacityJira';
import {
  available,
  dates,
  defaultWeek,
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
} from '../shared/capacity';
import { selectCapacityData, type ActualComparison } from './capacitySelectors';
import { issueKey, readBackup, readCatalogMeta, validSavedFilters, type Backup, type CatalogMeta, type SavedFilter } from './capacityPersistence';
import { CapacityWorkView } from './CapacityWorkView';
import { CapacityUnplanned } from './CapacityUnplanned';
import { CapacitySummary } from './CapacitySummary';
import { CapacityFit } from './CapacityFit';
import { CapacityMemberDialog } from './CapacityMemberDialog';
import { CapacityAssistDialog } from './CapacityAssistDialog';
import { CapacitySyncDialog } from './CapacitySyncDialog';
import { CapacitySettingsDialog } from './CapacitySettingsDialog';
import { CapacityAllocationDialog, type Draft } from './CapacityAllocationDialog';
import { CapacityPeopleView } from './CapacityPeopleView';
import { CapacityHeatmapView } from './CapacityHeatmapView';
import { CapacityScheduleView } from './CapacityScheduleView';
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
const defaultJql = 'statusCategory != Done ORDER BY updated DESC';
export function CapacityPlanner({
  user,
  recentIssues,
  openIssue,
  view,
  onViewChange,
  focusActualComparison = false,
}: {
  user: User | null;
  recentIssues: Issue[];
  openIssue: (key: string) => void;
  view: 'people' | 'work' | 'heatmap' | 'schedule';
  onViewChange: (view: 'people' | 'work' | 'heatmap' | 'schedule') => void;
  focusActualComparison?: boolean;
}) {
  const site = user?.site || 'offline';
  const storageKey = `ja-capacity-v1:${site}:${user?.id || 'local'}`;
  const filterStorageKey = `${storageKey}:filters`;
  const raw = useRef<string | null>(null);
  const actualButton = useRef<HTMLButtonElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focusActualComparison) return;
    const button = actualButton.current;
    if (button && !button.matches(':disabled')) button.focus();
    else toolbar.current?.focus();
  }, [focusActualComparison]);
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
  const weekStorageKey = `${storageKey}:selected-week`;
  const groupStorageKey = `${storageKey}:selected-group`;
  const [week, setWeek] = useState(() => {
    const saved = localStorage.getItem(weekStorageKey);
    return saved && validDate(saved) ? monday(saved) : monday(day(Date.now()));
  });
  useEffect(() => { try { localStorage.setItem(weekStorageKey, week); } catch { /* Keep session week. */ } }, [weekStorageKey, week]);
  const [group, setGroup] = useState(() =>
    localStorage.getItem(groupStorageKey) ?? plan.members.find((m) => m.id === user?.id)?.group ?? '',
  ),
    [search, setSearch] = useState(''),
    [project, setProject] = useState(''),
    [version, setVersion] = useState(''),
    [parent, setParent] = useState(''),
    [query, setQuery] = useState('');
  useEffect(() => { try { localStorage.setItem(groupStorageKey, group); } catch { /* Keep session group. */ } }, [groupStorageKey, group]);
  const [savedFilters, setSavedFilters] = useState<SavedFilter[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(filterStorageKey) || '[]');
      return validSavedFilters(parsed) ? parsed : [];
    } catch { return []; }
  });
  const [filterName, setFilterName] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('');
  const [overOnly, setOverOnly] = useState(false),
    [statusMode, setStatusMode] = useState<'all' | 'open' | 'done'>('all'),
    [includeUnassigned, setIncludeUnassigned] = useState(false),
    [deliveredOnly, setDeliveredOnly] = useState(false);
  const [unit, setUnit] = useState('percent');
  const [zoom, setZoom] = useState(190);
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);
  const [jql, setJql] = useState(defaultJql);
  const [catalogMeta, setCatalogMeta] = useState<CatalogMeta>(() => readCatalogMeta(localStorage.getItem(storageKey + ':catalog-meta')));
  const loadedQuery = catalogMeta.query;
  const loadedAt = catalogMeta.at;
  const [devTeam, setDevTeam] = useState(emptyDevTeamFilter);
  const [myDevTeams, setMyDevTeams] = useState<CapacityDevTeams | null>(null);
  const devTeamFields = myDevTeams?.fields ?? [];
  const selectedDevTeamField = devTeamFields.find(field => field.fieldId === devTeam.fieldId);
  const selectedAtlassianTeamField = !!selectedDevTeamField && myDevTeams?.atlassianTeamFieldIds?.includes(selectedDevTeamField.fieldId) === true;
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
        if (!result) {
          setDevTeamStatus('devTeamFieldMissing');
          return;
        }
        if (!result?.defaultValue) {
          setDevTeamStatus(result?.truncated ? 'devTeamSampleLimited' : 'devTeamChoose');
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
        setCatalogMeta({ source: 'jira-metadata', query: addDevTeamToJql(defaultJql, filter), at: new Date().toISOString(), more: project.more });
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
  async function refreshDevTeams() {
    if (!user || busy || blocked || detectingDevTeam) return;
    setDetectingDevTeam(true);
    setDevTeamStatus('');
    try {
      const result = await api<CapacityDevTeams | null>('capacity', { scope: user.scope, action: 'myDevTeams' });
      setMyDevTeams(result);
      setDevTeamStatus(result ? (result.truncated ? 'devTeamSampleLimited' : 'devTeamOptionsSynced') : 'devTeamFieldMissing');
    } catch {
      setDevTeamStatus('devTeamUnavailable');
    } finally {
      setDetectingDevTeam(false);
    }
  }
  const teamConfigured = !!devTeam.value.trim();
  const teamQuery = addDevTeamToJql(jql, devTeam);
  const queryValid = !!teamQuery.trim() && teamQuery.length <= 4000 &&
    (!teamConfigured || (validDevTeamFilter(devTeam) && (!myDevTeams || myDevTeams.fields.length <= 1 || !!devTeam.fieldId)));
  const sourcePending = !!user && (catalogMeta.source !== 'jira-full' || loadedQuery !== teamQuery);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editor, setEditor] = useState<Member | null>(null);
  const editingMember = useRef<string | null>(null);
  function openMember(value: Member) {
    editingMember.current = value.id || null;
    setEditor(structuredClone(value));
  }
  const [settings, setSettings] = useState(false),
    [syncDialog, setSyncDialog] = useState(false);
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
  const [assistOpen, setAssistOpen] = useState(false);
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
    try { localStorage.setItem(storageKey + ':catalog-meta', JSON.stringify(catalogMeta)); }
    catch { setError(c('storageError')); }
  }, [catalogMeta, storageKey]);
  const weekDays = useMemo(() => dates(week, shift(week, 6)), [week]);
  // Recomputed only when a filter, the plan or the catalog changes, not on every keystroke in a
  // dialog or toolbar field that does not affect the selection.
  const selection = useMemo(() => selectCapacityData({
    plan, issues, week, weekDays, loadedQuery, group, search, overOnly,
    includeUnassigned, project, version, parent, statusMode, deliveredOnly, query, actualComparison,
  }), [plan, issues, week, weekDays, loadedQuery, group, search, overOnly,
    includeUnassigned, project, version, parent, statusMode, deliveredOnly, query, actualComparison]);
  const { issueMap, members, memberFilterActive, visibleIssues, rows, actualKeys, fullMemberRows, totalCapacity, totalBooked, unplanned, latePlanned, groups } = selection;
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
        setCatalogMeta({ source: 'jira-full', query: teamQuery, at: new Date().toISOString(), more: result.more });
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
    if (!user || busy || blocked || !actualKeys.length) return;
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
    setPublishConfirm(false);
    try {
      const value = await api<SharedCalendar | null>('capacity', { scope: user.scope, action: 'calendar-load', key });
      if (!value) {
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
      setCatalogMeta({ source: 'backup', query: '', at: new Date().toISOString(), more: false });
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
  function saveFilter() {
    const name = filterName.trim();
    if (!name || (teamConfigured && !validDevTeamFilter(devTeam))) return;
    const value: SavedFilter = {
      id: selectedFilter || uid(), name, group, search, project, version,
      parent, query, overOnly, doneOnly: statusMode === 'done', statusMode, includeUnassigned, deliveredOnly, jql, week,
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
    if (value.week) setWeek(value.week);
    setGroup(value.group); setSearch(value.search); setProject(value.project);
    setVersion(value.version); setParent(value.parent); setQuery(value.query);
    setOverOnly(value.overOnly); setStatusMode(value.statusMode ?? (value.doneOnly ? 'done' : 'all'));
    setIncludeUnassigned(value.includeUnassigned === true); setDeliveredOnly(value.deliveredOnly === true); setJql(value.jql);
    changeDevTeam(value.devTeam ?? emptyDevTeamFilter);
  }
  const options = (items: string[], current = '') => (
    <>
      <option value="">{c('all')}</option>
      {[...new Set([...items, current].filter(Boolean))].sort().map((v) => (
        <option key={v}>{v}</option>
      ))}
    </>
  );
  const errorNotice = error && (
    <p className="warn cp-message" role="alert">
      {error}
    </p>
  );
  return (
    <div className="capacity-page" data-source-pending={sourcePending}>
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
        <div className="cp-toolbar" ref={toolbar} tabIndex={-1}>
          <nav aria-label={c('views')}>
            {(['people', 'work', 'heatmap', 'schedule'] as const).map((item) => (
              <button key={item} type="button" aria-pressed={view === item} onClick={() => onViewChange(item)}>
                {c(item)}
              </button>
            ))}
          </nav>
          <div className="cp-actions">
            <button type="button" disabled={!user || !plan.dirty.length} onClick={() => { setSelectedSync([...plan.dirty]); setSyncDialog(true); }}>
              <Upload />{c('sync')} ({plan.dirty.length})
            </button>
            <button onClick={() => { setNotice(''); setSettings(true); }}>
              <Users />
              {c('settings')}
            </button>
            <button ref={actualButton} type="button" onClick={() => void loadActualComparison()} disabled={!user || !actualKeys.length}>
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
        <p className="cp-scope-status" role="status">
          {c('catalogScope')}: {c(`catalog_${catalogMeta.source}`)} · {loadedQuery || c('catalogCached')} · {issues.length} {c('issues')} {loadedAt && `· ${new Date(loadedAt).toLocaleString()}`}
          {catalogMeta.more && <strong> · {c('truncated')}</strong>}
          {' · '}{plan.dirty.length ? `${plan.dirty.length} ${c('localChanges')}` : c('planSynced')}
        </p>
        {sourcePending && <div className="cp-scope-pending" role="alert">
          <span>{c('scopePending')}</span><button type="button" onClick={() => void loadJira()} disabled={busy || blocked || detectingDevTeam || !queryValid}>{c('loadSource')}</button>
        </div>}
        {!user && <p className="muted">{c('connect')}</p>}
        <h3 className="cp-filter-heading">{c('timeAndPeopleFilters')}</h3>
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
              {options(groups, group)}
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
          {memberFilterActive && <label className="cp-checkbox"><input type="checkbox" checked={includeUnassigned} onChange={(e) => setIncludeUnassigned(e.target.checked)} />{c('includeUnassigned')}</label>}
        </div>
        <p className="muted cp-filter-count">{c('filterCount')}: {members.length}/{plan.members.length} {c('people')} · {visibleIssues.length}/{issues.length} {c('issues')}</p>
        <p className="cp-team-hint">{c('teamMembersHint')}</p>
        {user && <div className="cp-filter-grid cp-dev-team">
          <strong className="cp-filter-grid-title">{c('jiraSourceFilters')}</strong>
          {!!devTeamFields.length && <label>{c('devTeamField')}<select value={devTeam.fieldId} onChange={(event) => {
            const field = devTeamFields.find(item => item.fieldId === event.target.value);
            changeDevTeam({ value: '', fieldId: field?.fieldId || '', operator: field?.operator || '=' });
          }}><option value="">{c('devTeamChooseField')}</option>{devTeamFields.map(field => <option key={field.fieldId} value={field.fieldId}>{field.name} · cf[{field.fieldId}]</option>)}</select></label>}
          {!!selectedDevTeamField?.teams.length && <label>{c('devTeamKnown')}<select value={selectedDevTeamField.teams.some(team => team.value === devTeam.value) ? devTeam.value : ''} onChange={(event) => changeDevTeam({ ...devTeam, value: event.target.value })}><option value="">{c('devTeamEnterManual')}</option>{selectedDevTeamField.teams.map(team => <option key={team.value} value={team.value}>{team.label}</option>)}</select></label>}
          <DevTeamFields filter={devTeam} change={changeDevTeam} teams={selectedDevTeamField?.teams || []} showHint={false}
            fieldLabel={selectedDevTeamField?.name} allowContains={!selectedAtlassianTeamField} />
          <button type="button" onClick={() => void refreshDevTeams()} disabled={busy || blocked || detectingDevTeam}>
            <RefreshCw className={detectingDevTeam ? 'spin' : ''} />{c('refreshDevTeams')}
          </button>
          <button type="button" onClick={() => void loadJira()} disabled={detectingDevTeam || busy || !queryValid}>
            <RefreshCw />{c('loadSource')}
          </button>
          <small className="muted cp-dev-team-hint">{selectedAtlassianTeamField ? tr('ticket:jqlAtlassianTeamIdHint') : tr('ticket:jqlDevTeamHint')}</small>
          {(detectingDevTeam || devTeamStatus) && <small className="muted" role="status">
            {detectingDevTeam ? c('devTeamDetecting') : c(devTeamStatus)}
            {devTeamStatus === 'devTeamDetected' && ` ${myDevTeams?.teams.find(team => team.value === devTeam.value)?.label ?? devTeam.value}`}
          </small>}
        </div>}
        <details className="cp-advanced">
          <summary>
            {c('ticketFilters')} · {c('jql')} · {c('project')}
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
            <button type="button" onClick={() => setJql(defaultJql)}>{c('planningScope')}</button>
            <button type="button" onClick={() => setJql('statusCategory = Done ORDER BY updated DESC')}>{c('reviewScope')}</button>
            <button type="button" onClick={() => setJql('assignee = currentUser() AND statusCategory != Done ORDER BY updated DESC')}>{c('myWorkScope')}</button>
            <button type="button" onClick={() => { setJql(defaultJql); changeDevTeam(emptyDevTeamFilter); }}>{c('resetSource')}</button>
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
            <button disabled={!user || !queryValid || busy || detectingDevTeam}>
              <RefreshCw />
              {c('reload')}
            </button>
          </form>
          <div className="cp-filter-grid">
            <label>
              {c('project')}
              <select
                value={project}
                onChange={(e) => setProject(e.target.value)}
              >
                {options([...new Set(issues.map((i) => i.project))], project)}
              </select>
            </label>
            <label>
              {c('version')}
              <select
                value={version}
                onChange={(e) => setVersion(e.target.value)}
              >
                {options([...new Set(issues.flatMap((i) => i.versions))], version)}
              </select>
            </label>
            <label>
              {c('parent')}
              <select
                value={parent}
                onChange={(e) => setParent(e.target.value)}
              >
                {options([...new Set(issues.map((i) => i.parent).filter(Boolean))], parent)}
              </select>
            </label>
            <CatalogTicketInput issues={issues} type="search" labelText={c('query')} value={query} onChange={setQuery} />
            <label>{c('statusMode')}<select value={statusMode} onChange={(e) => setStatusMode(e.target.value as 'all' | 'open' | 'done')}><option value="all">{c('all')}</option><option value="open">{c('statusOpen')}</option><option value="done">{c('statusDone')}</option></select></label>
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
          {statusMode === 'done' && !issues.some((issue) => issue.category === 'done') && <p className="warn">{c('doneNeedsSource')}</p>}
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
              setStatusMode('all');
              setIncludeUnassigned(false);
              setDeliveredOnly(false);
              setSelectedFilter('');
              setFilterName('');
            }}
          >
            {c('resetViewFilters')}
          </button>
        </details>
      </fieldset>
      <CapacitySummary plan={plan} week={week} selection={selection} />
      <CapacityFit plan={plan} issues={issues} week={week} busy={busy} blocked={blocked} onApply={commit} onError={setError} />
      {!members.length && (
        <div className="cp-empty">
          {plan.members.length ? c('noData') : c('emptyMembers')}
        </div>
      )}
      {view === 'work' && <CapacityWorkView visibleIssues={visibleIssues} plan={plan} week={week} user={user} openIssue={openIssue} addAllocation={addAllocation} />}
      {view === 'people' && <CapacityPeopleView members={members} fullMemberRows={fullMemberRows} rows={rows} weekDays={weekDays} busy={busy} blocked={blocked} user={user} openMember={openMember} openIssue={openIssue} goToSchedule={() => onViewChange('schedule')} />}
      {view === 'heatmap' && <CapacityHeatmapView members={members} fullMemberRows={fullMemberRows} weekDays={weekDays} unit={unit} setUnit={setUnit} busy={busy} blocked={blocked} addAllocation={addAllocation} totalBooked={totalBooked} totalCapacity={totalCapacity} />}
      {view === 'schedule' && <CapacityScheduleView plan={plan} members={members} weekDays={weekDays} fullMemberRows={fullMemberRows} rows={rows} issueMap={issueMap} busy={busy} blocked={blocked} user={user} setWeek={setWeek} move={move} editAllocation={editAllocation} openIssue={openIssue} addAllocation={addAllocation} zoom={zoom} setZoom={setZoom} collapsedGroups={collapsedGroups} setCollapsedGroups={setCollapsedGroups} />}
      <CapacityUnplanned unplanned={unplanned} latePlanned={latePlanned} busy={busy} blocked={blocked} memberCount={plan.members.length} view={view} user={user} onSuggest={() => setAssistOpen(true)} addAllocation={addAllocation} openIssue={openIssue} />
      <p className="muted cp-hint">{c('localNotice')}</p>
      {draft && <CapacityAllocationDialog issues={issues} draft={draft} setDraft={setDraft} plan={plan} busy={busy} blocked={blocked} errorNotice={errorNotice} onSave={saveAllocation} onClose={() => setDraft(null)} onDelete={(id) => setConfirmDelete({ type: 'allocation', id })} />}
      {settings && <CapacitySettingsDialog plan={plan} week={week} user={user} busy={busy} blocked={blocked}
        error={error} notice={notice} onError={setError} onNotice={setNotice} onSave={commit} onOpenMember={openMember}
        onDelete={(type, id) => setConfirmDelete({ type, id })} onImport={file => void importPlan(file)}
        shared={{
          issue: sharedIssue, issues, incoming: incomingCalendar, publishConfirm,
          busy, blocked, connected: !!user,
          changeIssue: issue => { setSharedIssue(issue); setIncomingCalendar(null); setPublishConfirm(false); },
          load: () => void loadSharedCalendar(), apply: applySharedCalendar,
          requestPublish: () => setPublishConfirm(true), cancelPublish: () => setPublishConfirm(false),
          publish: () => void publishSharedCalendar(),
        }}
        onClose={() => setSettings(false)} />}
      {editor && <CapacityMemberDialog key={editor.id} initial={editor} week={week} plan={plan}
        editingId={editingMember.current} busy={busy} blocked={blocked} error={error}
        onSave={commit} onClose={() => setEditor(null)} onError={setError} />}
      {syncDialog && <CapacitySyncDialog plan={plan} selected={selectedSync} setSelected={setSelectedSync}
        busy={busy} blocked={blocked} error={error} onSync={() => void syncJira()}
        onClose={() => setSyncDialog(false)} />}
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
      {assistOpen && <CapacityAssistDialog plan={plan} group={group} week={week} unplanned={unplanned}
        busy={busy} blocked={blocked} error={error} onError={setError} onSave={commit}
        onClose={() => setAssistOpen(false)} />}
    </div>
  );
}
