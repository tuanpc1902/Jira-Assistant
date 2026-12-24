import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  GitCompareArrows,
  ListFilter,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  Upload,
  Users,
} from 'lucide-react';
import { language, tr } from './i18n';
import { api, day, local, monday, type Issue, type User } from './model';
import type { ToastTone } from './Toasts';
import { addDevTeamToJql, emptyDevTeamFilter, splitDevTeamFromJql, validDevTeamFilter, type DevTeamFilter } from './jqlBuilder';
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
import { allocationStart, selectCapacityData, type ActualComparison } from './capacitySelectors';
import { issueKey, readBackup, readCatalogMeta, saveCatalog, validSavedFilters, type Backup, type CatalogMeta, type SavedFilter } from './capacityPersistence';
import { ConfirmDialog, dayLabel, hours, weekdayLabel, weekLabel } from './capacityUi';
import { CapacityWorkView } from './CapacityWorkView';
import { CapacityUnplanned } from './CapacityUnplanned';
import { CapacitySummary } from './CapacitySummary';
import { CapacityComparison } from './CapacityComparison';
import { CapacitySourcePanel, type ScopeChoices } from './CapacitySourcePanel';
import { assigneeMe, assigneeNone, defaultJql, readScopeJql, statusDone, statusOpen, teamKey } from './capacityScope';
import { useScopeChoices } from './useScopeChoices';
import { activeTicketFilters, CapacityTicketFilters, FilterOptions, noTicketFilter, type TicketFilter } from './CapacityTicketFilters';
import { CapacityFit } from './CapacityFit';
import { CapacityMemberDialog } from './CapacityMemberDialog';
import { CapacityAssistDialog } from './CapacityAssistDialog';
import { CapacitySyncDialog } from './CapacitySyncDialog';
import { CapacitySettingsDialog } from './CapacitySettingsDialog';
import { CapacityAllocationDialog, type Draft } from './CapacityAllocationDialog';
import { CapacityPeopleView } from './CapacityPeopleView';
import { CapacityHeatmapView } from './CapacityHeatmapView';
import { CapacityScheduleView, type ScheduleMode, type ScheduleTarget } from './CapacityScheduleView';
import './capacity.css';

const c = (key: string) => tr('capacity:' + key);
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
const teamListStatus = (result: CapacityDevTeams | null) =>
  !result ? 'devTeamFieldMissing' : result.truncated ? 'devTeamSampleLimited' : '';
export function CapacityPlanner({
  user,
  recentIssues,
  openIssue,
  view,
  onViewChange,
  notify,
  focusActualComparison = false,
}: {
  user: User | null;
  recentIssues: Issue[];
  openIssue: (key: string) => void;
  view: 'people' | 'work' | 'heatmap' | 'schedule';
  onViewChange: (view: 'people' | 'work' | 'heatmap' | 'schedule') => void;
  notify: (message: string, tone: ToastTone) => void;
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
  const [cachedIssues] = useState<CapacityIssue[] | null>(() => {
    try {
      const cached = JSON.parse(
        localStorage.getItem(storageKey + ':catalog') || 'null',
      );
      if (readBackup({ version: 1, site, plan, issues: cached }, site))
        return cached;
    } catch {
      /* Fall back to current issue list. */
    }
    return null;
  });
  const [issues, setIssues] = useState<CapacityIssue[]>(() => {
    if (cachedIssues) return cachedIssues;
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
  );
  const [search, setSearch] = useState('');
  const [ticketFilter, setTicketFilter] = useState<TicketFilter>(noTicketFilter);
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
    [includeUnassigned, setIncludeUnassigned] = useState(false);
  const [unit, setUnit] = useState('percent');
  // Extra width per working day on top of the width that fits the page.
  const [zoom, setZoom] = useState(0);
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);
  const [scheduleTarget, setScheduleTarget] = useState<ScheduleTarget | null>(null);
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>('plan');
  const clearScheduleTarget = useCallback(() => setScheduleTarget(null), []);
  const [catalogMeta, setCatalogMeta] = useState<CatalogMeta>(() =>
    // Without its catalog, a stored query would describe the fallback list.
    readCatalogMeta(cachedIssues && localStorage.getItem(storageKey + ':catalog-meta')));
  const loadedQuery = catalogMeta.query;
  // The form opens on the scope that is loaded, so a custom JQL is not reported as waiting to load.
  // The team goes back to its own field: inside the JQL, choosing a preset would silently drop it.
  const [loadedForm] = useState(() => catalogMeta.source !== 'jira-full'
    ? { jql: defaultJql, devTeam: emptyDevTeamFilter }
    : splitDevTeamFromJql(loadedQuery) ?? { jql: loadedQuery, devTeam: emptyDevTeamFilter });
  const [jql, setJql] = useState(loadedForm.jql);
  const catalogRef = useRef(catalogMeta);
  const panelId = useId();
  // Someone who has not loaded anything yet starts with the choice of what to load.
  const [panel, setPanel] = useState<'tickets' | 'source' | null>(user && catalogMeta.source === 'local' ? 'source' : null);
  const sourceToggle = useRef<HTMLButtonElement>(null);
  // Set when loading closes the source panel; the button can take focus once the controls are enabled again.
  const focusSource = useRef(false);
  useEffect(() => {
    if (busy || !focusSource.current) return;
    focusSource.current = false;
    sourceToggle.current?.focus();
  }, [busy]);
  const [devTeam, setDevTeam] = useState(loadedForm.devTeam);
  const [myDevTeams, setMyDevTeams] = useState<CapacityDevTeams | null>(null);
  // Detection may fill in the team, so loading waits for it until the user edits the scope.
  const [detectingDevTeam, setDetectingDevTeam] = useState(!!user);
  const [loadingTeams, setLoadingTeams] = useState(!!user);
  const [devTeamStatus, setDevTeamStatus] = useState('');
  const devTeamEdited = useRef(false);
  const scope = user?.scope;
  useEffect(() => {
    if (!scope) return;
    let active = true;
    setDetectingDevTeam(true);
    setLoadingTeams(true);
    // Only a catalog the user has not chosen may be filled in here. A scope loaded from Jira or
    // restored from a backup stays until the user loads another one.
    const chosenCatalog = () => ['jira-full', 'backup'].includes(catalogRef.current.source);
    async function detectTeam() {
      try {
        const result = await api<CapacityDevTeams | null>('capacity', { scope, action: 'myDevTeams' });
        if (!active) return;
        setMyDevTeams(result);
        setLoadingTeams(false);
        setDevTeamStatus(teamListStatus(result));
        if (devTeamEdited.current || !result) return;
        if (!result.defaultValue) {
          if (result.fieldId && !loadedForm.devTeam.value) setDevTeam({ value: '', fieldId: result.fieldId, operator: result.operator });
          return;
        }
        const filter = { value: result.defaultValue, fieldId: result.fieldId, operator: result.operator };
        const teamJql = addDevTeamToJql(defaultJql, filter);
        if (chosenCatalog()) {
          // The loaded scope is unchanged; a scope without a team only gets the field preselected.
          if (!loadedForm.devTeam.value) setDevTeam({ ...filter, value: '' });
          return;
        }
        setDevTeam(filter);
        const project = await api<CapacityResult>('capacity', { scope, action: 'load', jql: teamJql, catalogOnly: true });
        if (!active || devTeamEdited.current || chosenCatalog()) return;
        setIssues(project.issues);
        setCatalogMeta({ source: 'jira-metadata', query: teamJql, at: new Date().toISOString(), more: project.more });
      } catch {
        if (active) setDevTeamStatus('devTeamUnavailable');
      } finally {
        if (active) {
          setDetectingDevTeam(false);
          setLoadingTeams(false);
        }
      }
    }
    void detectTeam();
    return () => { active = false; };
  }, [scope, loadedForm]);

  function changeDevTeam(value: DevTeamFilter) {
    devTeamEdited.current = true;
    setDevTeam(value);
    setDetectingDevTeam(false);
  }
  function changeJql(value: string) {
    changeDevTeam(devTeam);
    setJql(value);
  }
  async function refreshDevTeams() {
    if (!user || busy || blocked || loadingTeams) return;
    setLoadingTeams(true);
    setDevTeamStatus('');
    try {
      const result = await api<CapacityDevTeams | null>('capacity', { scope: user.scope, action: 'myDevTeams' });
      setMyDevTeams(result);
      setDevTeamStatus(teamListStatus(result));
    } catch {
      setDevTeamStatus('devTeamUnavailable');
    } finally {
      setLoadingTeams(false);
    }
  }
  const teamConfigured = !!devTeam.value.trim();
  const teamQuery = addDevTeamToJql(jql, devTeam);
  // Jira refuses a search without any condition.
  const scopeProblem = !teamQuery.replace(/^\s*order\s+by\b[^]*$/i, '').trim() ? 'scopeEmpty'
    : teamQuery.length > 4000 ? 'scopeTooLong'
      : teamConfigured && (!validDevTeamFilter(devTeam) || ((myDevTeams?.fields.length ?? 0) > 1 && !devTeam.fieldId)) ? 'scopeTeamAgain' : '';
  const queryValid = !scopeProblem;
  const siteChoices = useScopeChoices(scope, panel === 'source');
  const people = useMemo(() => new Map([
    ...siteChoices.found.map((row) => [row.id, row.name] as const),
    ...issues.flatMap((issue) => (issue.assignee ? [[issue.assignee.id, issue.assignee.name] as const] : [])),
    ...plan.members.map((row) => [row.id, row.name] as const),
  ]), [siteChoices.found, issues, plan.members]);
  const teams = (myDevTeams?.fields ?? []).flatMap((field, _, all) => field.teams.map((row) => ({
    team: { value: row.value, fieldId: field.fieldId, operator: field.operator },
    value: teamKey({ value: row.value, fieldId: field.fieldId }),
    label: all.filter((other) => other.teams.length).length > 1 ? `${row.label} · ${field.name}` : row.label,
  }))).sort((a, b) => a.label.localeCompare(b.label, language));
  if (teamConfigured && !teams.some((row) => row.value === teamKey(devTeam)))
    teams.unshift({ team: devTeam, value: teamKey(devTeam), label: devTeam.value });
  const siteOptions = siteChoices.data;
  const choices: ScopeChoices = {
    projects: siteOptions?.projects.map((row) => ({ value: row.key, label: `${row.name} (${row.key})` }))
      ?? [...new Set(issues.map((issue) => issue.project))].sort().map((value) => ({ value, label: value })),
    statuses: (siteOptions?.statuses ?? [...new Set(issues.map((issue) => issue.status))].filter(Boolean)).map((value) => ({ value, label: value })),
    people: [...people].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, language)),
    teams,
    loading: siteChoices.loading, loadingTeams, error: siteChoices.error, unavailable: siteOptions?.unavailable ?? [],
    findPeople: siteChoices.findPeople,
    refresh: () => { siteChoices.read(); void refreshDevTeams(); },
  };
  // The loaded scope in words; a JQL the pickers cannot show stays as JQL.
  const loadedLabel = useMemo(() => {
    const split = splitDevTeamFromJql(loadedQuery) ?? { jql: loadedQuery, devTeam: emptyDevTeamFilter };
    const fields = readScopeJql(split.jql);
    if (!fields) return loadedQuery;
    const team = myDevTeams?.fields.find((row) => row.fieldId === split.devTeam.fieldId)?.teams.find((row) => row.value === split.devTeam.value)?.label ?? split.devTeam.value;
    const statuses: Record<string, string> = { [statusOpen]: c('statusOpen'), [statusDone]: c('statusDone') };
    const names: Record<string, string> = { [assigneeMe]: user?.name ?? '', [assigneeNone]: tr('ticket:unassigned') };
    return [
      fields.projects.join(', '), team,
      fields.statuses.map((value) => statuses[value] ?? value).join(', '),
      fields.assignees.map((id) => names[id] ?? people.get(id) ?? id).join(', '),
    ].filter(Boolean).join(' · ');
  }, [loadedQuery, myDevTeams, people, user?.name]);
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
  // The settings dialog shows its own notices; everywhere else they appear as toasts.
  function inform(text: string, tone: ToastTone = 'success') {
    setNotice(text);
    if (text && !settings) notify(text, tone);
  }
  function commit(next: Plan, saved = c('saved')) {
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
      inform(saved);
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
    catalogRef.current = catalogMeta;
    try { saveCatalog(localStorage, storageKey, issues, catalogMeta); }
    catch { setError(c('storageError')); }
  }, [issues, catalogMeta, storageKey]);
  const weekDays = useMemo(() => dates(week, shift(week, 6)), [week]);
  // Recomputed only when a filter, the plan or the catalog changes, not on every keystroke in a
  // dialog or toolbar field that does not affect the selection.
  const selection = useMemo(() => selectCapacityData({
    plan, issues, week, weekDays, loadedQuery, group, search, overOnly,
    includeUnassigned, ...ticketFilter, actualComparison,
  }), [plan, issues, week, weekDays, loadedQuery, group, search, overOnly,
    includeUnassigned, ticketFilter, actualComparison]);
  const { issueMap, members, memberFilterActive, visibleIssues, unassignedOutside, rows, actualKeys, currentActual, fullMemberRows, idleDays, overloaded, totalCapacity, totalBooked, unplanned, latePlanned, groups } = selection;
  const ticketFilterCount = activeTicketFilters(ticketFilter);
  // Local edits kept while loading, next to what Jira holds for the same issues.
  const conflicts = plan.dirty.filter((key) => Object.hasOwn(snapshot, key));
  function clearFilters() {
    setGroup('');
    setSearch('');
    setOverOnly(false);
    setIncludeUnassigned(false);
    setTicketFilter(noTicketFilter);
    setSelectedFilter('');
    setFilterName('');
  }
  function addAllocation(issue = '', person = '', date = '') {
    setError('');
    // Someone else's issue may be assigned to a person outside the plan; the form then needs a choice.
    const owner = plan.members.find((m) => m.id === person) ?? (person ? undefined : members[0] ?? plan.members[0]);
    const start = date || allocationStart(owner, week, day(Date.now()));
    setDraft({
      issue,
      member: owner?.id ?? '',
      date: start,
      end: start,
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
      if (!entries.length) throw Error('capacity:noWorkingDays');
      if (draft.id && entries.length !== 1) throw Error('capacity:invalid');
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
      // Loading one Dev Team names the group of its assignees who have none yet, so the group
      // filter lists the team. A group set by hand is kept.
      const teamGroup = teamConfigured ? (teams.find((row) => row.value === teamKey(devTeam))?.label ?? devTeam.value).trim() : '';
      for (const i of result.issues) {
        if (!i.assignee) continue;
        const index = next.members.findIndex((m) => m.id === i.assignee!.id);
        if (index < 0)
          next.members.push({ ...member(i.assignee.id, i.assignee.name, i.assignee.avatarUrl), group: teamGroup });
        else {
          const current = next.members[index];
          const avatarUrl = i.assignee.avatarUrl || current.avatarUrl;
          const group = current.group || teamGroup;
          if (avatarUrl !== current.avatarUrl || group !== current.group)
            next.members[index] = { ...current, ...(avatarUrl ? { avatarUrl } : {}), group };
        }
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
      if (commit(next, c('loaded'))) {
        setIssues(result.issues);
        setCatalogMeta({ source: 'jira-full', query: teamQuery, at: new Date().toISOString(), more: result.more });
        // A truncated result is reported next to the catalog it describes, for as long as it is in use.
        setError(result.warnings.map((k) => tr(k)).join(' '));
        if (panel === 'source') {
          setPanel(null);
          focusSource.current = true;
        }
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
        inform(c('calendarMissing'), 'info');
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
      if (commit({ ...plan, sharedCalendarIssue: key, sharedCalendarRevision: saved.revision }, c('calendarPublished')))
        setPublishConfirm(false);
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
          }, '')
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
    if (failures.length) inform(c('syncFailed'), 'warning');
    else inform(c('syncDone'));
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
  function applyRemotePlan() {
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
  }
  const allocationLabel = (a: Allocation) => [
    plan.members.find((m) => m.id === a.member)?.name || a.member,
    `${weekdayLabel(a.date)} ${dayLabel(a.date)}`,
  ];
  function deleteLabel() {
    if (!confirmDelete) return '';
    const { type, id } = confirmDelete;
    if (type !== 'allocation')
      return (type === 'member' ? plan.members : plan.milestones).find((item) => item.id === id)?.name;
    const a = plan.allocations.find((row) => row.id === id);
    return a && [a.issue, ...allocationLabel(a), hours(a.minutes)].join(' · ');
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
      id: selectedFilter || uid(), name, group, search, ...ticketFilter,
      overOnly, doneOnly: ticketFilter.statusMode === 'done', includeUnassigned, jql, week,
      devTeam: teamConfigured ? devTeam : undefined,
    };
    setSavedFilters((items) => [value, ...items.filter((item) => item.id !== value.id)].slice(0, 50));
    setSelectedFilter(value.id);
    setFilterName(name);
    inform(c('filterSaved'));
  }
  function applySavedFilter(id: string) {
    setSelectedFilter(id);
    const value = savedFilters.find((item) => item.id === id);
    if (!value) return;
    setFilterName(value.name);
    if (value.week) setWeek(value.week);
    setGroup(value.group);
    setSearch(value.search);
    setOverOnly(value.overOnly);
    setIncludeUnassigned(value.includeUnassigned === true);
    setTicketFilter({
      project: value.project, version: value.version, parent: value.parent, query: value.query,
      statusMode: value.statusMode ?? (value.doneOnly ? 'done' : 'all'),
      deliveredOnly: value.deliveredOnly === true,
    });
    setJql(value.jql);
    changeDevTeam(value.devTeam ?? emptyDevTeamFilter);
  }
  function reloadLocal() {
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
  }
  const errorNotice = error && (
    <p className="warn cp-message" role="alert">
      {error}
    </p>
  );
  const inUse = catalogMeta.at &&
    new Date(catalogMeta.at).toLocaleString(language, { dateStyle: 'short', timeStyle: 'short' });
  const toggle = (name: 'tickets' | 'source') => setPanel(panel === name ? null : name);
  const importField = (
    <label className="cp-file">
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
  );
  const loadButton = (
    <button type="button" onClick={() => void loadJira()} disabled={busy || blocked || detectingDevTeam || !queryValid}>
      <RefreshCw />{c('loadSource')}
    </button>
  );
  return (
    <div className="capacity-page" data-source-pending={sourcePending}>
      {blocked ? (
        <section className="cp-blocked" role="alert">
          <p>{error || c('storageConflict')}</p>
          <button type="button" className="button-primary" onClick={reloadLocal}>{c('reloadLocal')}</button>
          {importField}
        </section>
      ) : errorNotice}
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
            <button type="button" title={plan.dirty.length ? `${plan.dirty.length} ${c('localChanges')}` : c('planSynced')}
              disabled={!user || !plan.dirty.length} onClick={() => { setSelectedSync([...plan.dirty]); setSyncDialog(true); }}>
              <Upload />{c('sync')} ({plan.dirty.length})
            </button>
            <button type="button" className="cp-collapsible" title={c('settings')} aria-label={c('settings')} onClick={() => { setNotice(''); setSettings(true); }}>
              <Users /><span>{c('settings')}</span>
            </button>
            <button ref={actualButton} type="button" onClick={() => void loadActualComparison()} disabled={!user || !actualKeys.length}>
              <GitCompareArrows />{c('planActual')}
            </button>
            <button type="button" className="icon" title={c('export')} aria-label={c('export')} onClick={exportPlan}>
              <Download />
            </button>
            <button type="button" className="button-primary" onClick={() => addAllocation()} disabled={!plan.members.length}>
              <Plus />{c('add')}
            </button>
          </div>
        </div>
        <div className="workspace-card cp-scope">
          <div className="cp-scope-bar">
            <div className="cp-week">
              <button type="button" className="icon" title={tr('calendar:previous')} aria-label={tr('calendar:previous')} onClick={() => setWeek(shift(week, -7))}>
                <ChevronLeft />
              </button>
              <label>
                {c('week')}
                <input type="date" required value={week} onChange={(e) => {
                  if (validDate(e.target.value)) setWeek(monday(e.target.value));
                }} />
              </label>
              <button type="button" className="icon" title={tr('calendar:next')} aria-label={tr('calendar:next')} onClick={() => setWeek(shift(week, 7))}>
                <ChevronRight />
              </button>
              <button type="button" onClick={() => setWeek(monday(day(Date.now())))}>{c('today')}</button>
            </div>
            <label>
              {c('group')}
              <select aria-label={c('group')} value={group} onChange={(e) => setGroup(e.target.value)}>
                <FilterOptions items={groups} current={group} />
                {!groups.length && <option disabled value="-">{c('noGroupsYet')}</option>}
              </select>
            </label>
            <label>
              {c('search')}
              <span className="inputicon search">
                <Search aria-hidden="true" />
                <input type="search" list={`${panelId}-people`} value={search} onChange={(e) => setSearch(e.target.value)} />
              </span>
              <datalist id={`${panelId}-people`}>
                {plan.members.filter((m) => !group || m.group === group).map((m) => <option key={m.id} value={m.name} />)}
              </datalist>
            </label>
            <label className="cp-checkbox">
              <input type="checkbox" checked={overOnly} onChange={(e) => setOverOnly(e.target.checked)} />
              {c('overOnly')}
            </label>
          </div>
          <div className="cp-scope-foot">
            <div className="cp-scope-info">
              <p role="status">
                <strong>{weekLabel(week)}</strong>
                <span>{members.length}/{plan.members.length} {c('peopleCount')}</span>
                <span>{visibleIssues.length}/{issues.length} {c('issues')}</span>
                {unassignedOutside > 0 && (
                  <span>
                    {c(includeUnassigned ? 'unassignedShown' : 'unassignedHidden').replace('{n}', String(unassignedOutside))}{' '}
                    <button type="button" className="plain" onClick={() => setIncludeUnassigned(!includeUnassigned)}>{c(includeUnassigned ? 'hide' : 'show')}</button>
                  </span>
                )}
                {(memberFilterActive || ticketFilterCount > 0) && (
                  <button type="button" className="plain" onClick={clearFilters}>{c('resetViewFilters')}</button>
                )}
              </p>
              <div className="cp-scope-source">
                <p title={loadedQuery || undefined}>
                  {busy
                    ? <span role="status"><LoaderCircle className="spin" aria-hidden="true" /> {c('loading')}</span>
                    : <>{c(`catalog_${catalogMeta.source}`)}{inUse && ` · ${inUse}`}{loadedLabel && ` · ${loadedLabel}`}</>}
                </p>
                {user && !sourcePending && (
                  <button type="button" className="icon" title={c('reload')} aria-label={c('reload')} onClick={() => void loadJira()}>
                    <RefreshCw />
                  </button>
                )}
              </div>
            </div>
            <div className="cp-scope-actions">
              <button type="button" aria-expanded={panel === 'tickets'} aria-controls={`${panelId}-tickets`} data-active={ticketFilterCount > 0} onClick={() => toggle('tickets')}>
                <ListFilter />{c('ticketFilters')}{ticketFilterCount > 0 && ` (${ticketFilterCount})`}
                <ChevronDown className="dropdown-chevron" aria-hidden="true" />
              </button>
              {user && (
                <button ref={sourceToggle} type="button" aria-expanded={panel === 'source'} aria-controls={`${panelId}-source`} onClick={() => toggle('source')}>
                  <Database />{c('jiraSourceFilters')}
                  <ChevronDown className="dropdown-chevron" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
          {panel === 'tickets' && (
            <CapacityTicketFilters id={`${panelId}-tickets`} issues={issues} filter={ticketFilter}
              change={(patch) => setTicketFilter((current) => ({ ...current, ...patch }))}
              deliveredStatuses={plan.deliveredStatuses ?? []}
              saved={{
                items: savedFilters, selected: selectedFilter, name: filterName,
                canSave: !teamConfigured || validDevTeamFilter(devTeam),
                apply: applySavedFilter, rename: setFilterName, save: saveFilter,
                remove: () => {
                  setSavedFilters((items) => items.filter((item) => item.id !== selectedFilter));
                  setSelectedFilter('');
                  setFilterName('');
                },
              }} />
          )}
          {panel === 'source' && user && (
            <CapacitySourcePanel id={`${panelId}-source`} jql={jql} changeJql={changeJql} devTeam={devTeam} changeDevTeam={changeDevTeam}
              choices={choices} teamStatus={devTeamStatus} query={teamQuery} loadedQuery={loadedQuery} problem={scopeProblem}
              canLoad={queryValid && !detectingDevTeam} load={() => void loadJira()}
              reset={() => { setJql(defaultJql); changeDevTeam(emptyDevTeamFilter); }} />
          )}
          {sourcePending && (
            <div className="cp-scope-pending" role="alert">
              <span>
                {c('scopePending')}
                {detectingDevTeam && panel !== 'source' && <small><LoaderCircle className="spin" aria-hidden="true" /> {c('devTeamDetecting')}</small>}
              </span>
              {panel !== 'source' && loadButton}
            </div>
          )}
          {catalogMeta.more && <p className="cp-scope-limit">{c('truncated')}</p>}
          {!user && <p className="muted">{c('connect')}</p>}
        </div>
      </fieldset>
      {conflicts.length > 0 && (
        <details className="workspace-card cp-conflicts">
          <summary>{c('conflictCompare')} ({conflicts.length})<ChevronDown className="dropdown-chevron" aria-hidden="true" /></summary>
          {conflicts.map((key) => (
            <div className="cp-conflict" key={key}>
              <span>
                <strong>{key}</strong> · {c('localRows')}:{' '}
                {plan.allocations.filter((a) => a.issue === key).length} ·{' '}
                {c('remoteRows')}: {snapshot[key]?.allocations.length || 0}
              </span>
              <button type="button" disabled={busy || blocked} onClick={() => setRemoteKey(key)}>{c('useRemote')}</button>
            </div>
          ))}
        </details>
      )}
      <div className="cp-overview">
        <CapacitySummary selection={selection} />
        <CapacityFit plan={plan} issues={issues} week={week} busy={busy} blocked={blocked} onApply={commit} onError={setError} />
      </div>
      {currentActual && <CapacityComparison plan={plan} week={week} selection={selection} onClose={() => { setActualComparison(null); actualButton.current?.focus(); }} />}
      {view === 'work' ? (
        <CapacityWorkView visibleIssues={visibleIssues} overloaded={overloaded} plan={plan} week={week} empty={c(issues.length ? 'noData' : 'noIssues')}
          busy={busy} blocked={blocked} user={user} openIssue={openIssue} addAllocation={addAllocation} />
      ) : !members.length ? (
        <section className="workspace-card cp-empty">
          <p>{c(plan.members.length ? 'noPeopleMatch' : 'emptyMembers')}</p>
          <div className="cp-row">
            {plan.members.length
              ? <button type="button" onClick={clearFilters}>{c('resetViewFilters')}</button>
              : <>
                  <button type="button" disabled={busy || blocked} onClick={() => openMember(member('', ''))}><Plus />{c('addMember')}</button>
                  {user && panel !== 'source' && !sourcePending && loadButton}
                </>}
          </div>
        </section>
      ) : (
        <>
          {view === 'people' && <CapacityPeopleView members={members} fullMemberRows={fullMemberRows} rows={rows} weekDays={weekDays} busy={busy} blocked={blocked} user={user} openMember={openMember} openIssue={openIssue}
            openDay={(id, date) => {
              const target = plan.members.find((m) => m.id === id);
              setCollapsedGroups((names) => names.filter((name) => name !== target?.group));
              setScheduleTarget({ member: id, date });
              onViewChange('schedule');
            }} />}
          {view === 'heatmap' && <CapacityHeatmapView members={members} fullMemberRows={fullMemberRows} weekDays={weekDays} idleDays={idleDays} unit={unit} setUnit={setUnit} busy={busy} blocked={blocked} addAllocation={addAllocation} totalBooked={totalBooked} totalCapacity={totalCapacity} />}
          {view === 'schedule' && <CapacityScheduleView plan={plan} members={members} weekDays={weekDays} idleDays={idleDays} fullMemberRows={fullMemberRows} rows={rows} issueMap={issueMap} busy={busy} blocked={blocked} user={user} setWeek={setWeek} move={move} editAllocation={editAllocation} openIssue={openIssue} addAllocation={addAllocation} zoom={zoom} setZoom={setZoom} collapsedGroups={collapsedGroups} setCollapsedGroups={setCollapsedGroups} target={scheduleTarget} onTargetShown={clearScheduleTarget} mode={scheduleMode} setMode={setScheduleMode} issues={issues} visibleIssues={visibleIssues} />}
        </>
      )}
      <CapacityUnplanned unplanned={unplanned} latePlanned={latePlanned} week={week} busy={busy} blocked={blocked} memberCount={plan.members.length} view={view} user={user} onSuggest={() => setAssistOpen(true)} addAllocation={addAllocation} openIssue={openIssue} />
      <p className="muted cp-hint">{c('localNotice')}</p>
      {draft && <CapacityAllocationDialog issues={issues} draft={draft} setDraft={setDraft} plan={plan} busy={busy} blocked={blocked} errorNotice={errorNotice} onSave={saveAllocation} onClose={() => setDraft(null)} onDelete={(id) => setConfirmDelete({ type: 'allocation', id })} />}
      {settings && <CapacitySettingsDialog plan={plan} week={week} user={user} busy={busy} blocked={blocked}
        error={error} notice={notice} statuses={selection.deliveredOptions} onError={setError} onNotice={setNotice} onSave={commit} onOpenMember={openMember}
        onDelete={(type, id) => setConfirmDelete({ type, id })} onExport={exportPlan} importField={importField}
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
      {remoteKey && (
        <ConfirmDialog title={c('useRemote')} action={c('confirm')} disabled={busy || blocked} onConfirm={applyRemotePlan} onClose={() => setRemoteKey('')}>
          <p>{c('confirmRemote')} <strong>{remoteKey}</strong></p>
          <ul className="cp-setting-list">
            {(snapshot[remoteKey]?.allocations || []).map((a) => (
              <li key={a.id}><span><strong>{hours(a.minutes)}</strong><small>{[...allocationLabel(a), a.note].filter(Boolean).join(' · ')}</small></span></li>
            ))}
          </ul>
        </ConfirmDialog>
      )}
      {incoming && (
        <ConfirmDialog title={c('importConfirm')} action={c('confirm')} disabled={busy} onConfirm={applyImport} onClose={() => setIncoming(null)}>
          {errorNotice}
          <p>
            {incoming.plan.members.length} {c('peopleCount')} ·{' '}
            {incoming.plan.allocations.length} {c('allocations')}
          </p>
        </ConfirmDialog>
      )}
      {confirmDelete && (
        <ConfirmDialog title={c('deleteConfirm')} action={c('remove')} disabled={busy || blocked}
          onConfirm={() => {
            deleteItem();
            if (confirmDelete.type === 'allocation') setDraft(null);
          }}
          onClose={() => setConfirmDelete(null)}>
          <p>{deleteLabel()}</p>
        </ConfirmDialog>
      )}
      {assistOpen && <CapacityAssistDialog plan={plan} group={group} week={week} unplanned={unplanned}
        busy={busy} blocked={blocked} error={error} onError={setError} onSave={commit}
        onClose={() => setAssistOpen(false)} />}
    </div>
  );
}
