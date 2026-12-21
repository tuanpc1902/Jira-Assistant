import { useEffect, useRef, useState } from 'react';
import { tr } from './i18n';
import { api, defaults, errorText, type Issue, type User } from './model';
import { buildIssueJql, emptyIssueJqlFields, quickSearchJql, readIssueJqlFields, readIssueJqlPresets, setJqlOrder, type IssueJqlFields, type IssueJqlPreset } from './jqlBuilder';

export type SearchOptions = { projects: { key: string; name: string }[]; statuses: string[]; issueTypes: string[]; priorities: string[]; labels: string[]; unavailable: string[] };
export type FavouriteFilter = { id: string; name: string; jql: string };

export function useIssueSearch(user: User | null, issues: Issue[]) {
  const [query, type] = useState(''),
    [queryError, hint] = useState(''),
    [results, found] = useState<Issue[] | null>(null);
  const [searching, setSearching] = useState(false);
  // '' keeps the order written in the JQL; anything else replaces it.
  const [order, setOrder] = useState('');
  const [page, setPage] = useState<{ jql: string; next?: string } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const searchVersion = useRef(0);
  const presetStorageKey = `ja-jql-presets-v1:${encodeURIComponent(user?.site || 'offline')}:${encodeURIComponent(user?.id || 'local')}`;
  const builderStorageKey = `ja-jql-builder-v1:${encodeURIComponent(user?.site || 'offline')}:${encodeURIComponent(user?.id || 'local')}`;
  const [jqlBuilderOpen, setJqlBuilderOpen] = useState(false),
    [jqlFields, setJqlFields] = useState<IssueJqlFields>(() => readIssueJqlFields(localStorage.getItem(builderStorageKey))),
    [jqlPresets, setJqlPresets] = useState<IssueJqlPreset[]>(() => readIssueJqlPresets(localStorage.getItem(presetStorageKey))),
    [jqlPresetName, setJqlPresetName] = useState(''),
    [selectedJqlPreset, setSelectedJqlPreset] = useState('');
  const builtJql = buildIssueJql(jqlFields);
  const jqlMode = !!user && query.trimStart().startsWith('jql:');
  useEffect(() => {
    try { localStorage.setItem(presetStorageKey, JSON.stringify(jqlPresets)); } catch { /* Presets remain available in this tab. */ }
  }, [presetStorageKey, jqlPresets]);
  // The builder is kept per Jira account, like the presets, so it reopens as it was left.
  const [builderKey, setBuilderKey] = useState(builderStorageKey);
  if (builderKey !== builderStorageKey) {
    setBuilderKey(builderStorageKey);
    setJqlFields(readIssueJqlFields(localStorage.getItem(builderStorageKey)));
  }
  useEffect(() => {
    try { localStorage.setItem(builderKey, JSON.stringify(jqlFields)); } catch { /* The builder remains available in this tab. */ }
  }, [builderKey, jqlFields]);
  const [options, setOptions] = useState<{ scope: string; data?: SearchOptions; error?: string } | null>(null);
  const [favourites, setFavourites] = useState<{ scope: string; rows: FavouriteFilter[]; error?: string } | null>(null);
  const scope = user?.scope;
  // Choices and starred filters are read once per session, when the builder is first opened.
  // The scope each list was last requested for; an answer for any other scope is dropped.
  // After a failure the mark is cleared, so reopening the builder (or Retry) asks again.
  const optionsFor = useRef(''), favouritesFor = useRef('');
  useEffect(() => {
    if (!jqlBuilderOpen || !scope || optionsFor.current === scope) return;
    optionsFor.current = scope;
    setOptions({ scope });
    api<SearchOptions>('search-options', { scope })
      .then((data) => optionsFor.current === scope && setOptions({ scope, data }))
      .catch((e) => {
        if (optionsFor.current !== scope) return;
        optionsFor.current = '';
        setOptions({ scope, error: errorText(e) });
      });
  }, [jqlBuilderOpen, scope]);
  const [favouritesTry, setFavouritesTry] = useState(0);
  useEffect(() => {
    if (!scope || favouritesFor.current === scope) return;
    favouritesFor.current = scope;
    setFavourites({ scope, rows: [] });
    api<FavouriteFilter[]>('favourite-filters', { scope })
      .then((rows) => favouritesFor.current === scope && setFavourites({ scope, rows }))
      .catch((e) => {
        if (favouritesFor.current !== scope) return;
        favouritesFor.current = '';
        setFavourites({ scope, rows: [], error: errorText(e) });
      });
  }, [scope, favouritesTry]);
  const retryFavourites = () => setFavouritesTry((n) => n + 1);
  const currentOptions = options?.scope === scope ? options : null;
  const currentFavourites = favourites?.scope === scope ? favourites : null;
  async function search(searchText = query, sort = order) {
    if (!user) {
      found(
        issues.filter((i) => (i.key + ' ' + i.title).toLowerCase().includes(searchText.trim().toLowerCase())),
      );
      return;
    }
    const version = ++searchVersion.current;
    hint('');
    setPage(null);
    setSearching(true);
    const q = searchText.trim();
    const lookup = q ? quickSearchJql(q) : { jql: defaults, keys: [] as string[] };
    const jql = setJqlOrder(lookup.jql, sort);
    try {
      const r = await api<{ items: Issue[]; more: boolean; next?: string }>('issues', { scope: user.scope, jql });
      if (version !== searchVersion.current) return;
      found(r.items);
      setPage({ jql, next: r.next });
    } catch (e) {
      if (version !== searchVersion.current) return;
      // Jira rejects the whole `key in (...)` when one key does not exist or is hidden. One key is
      // then simply "no match"; for several keys, each is looked up on its own to keep the rest.
      if (lookup.keys.length && (e as { status?: number }).status === 400) {
        if (lookup.keys.length === 1) found([]);
        else await searchKeysOneByOne(lookup.keys, version);
      } else hint(errorText(e));
    } finally {
      if (version === searchVersion.current) setSearching(false);
    }
  }
  async function searchKeysOneByOne(keys: string[], version: number) {
    if (!user) return;
    const answers = await Promise.allSettled(
      keys.slice(0, 20).map((key) => api<{ items: Issue[] }>('issues', { scope: user.scope, jql: `key = ${key}` })),
    );
    if (version !== searchVersion.current) return;
    const failed = answers.find(
      (answer): answer is PromiseRejectedResult => answer.status === 'rejected' && (answer.reason as { status?: number })?.status !== 400,
    );
    found(answers.flatMap((answer) => (answer.status === 'fulfilled' ? answer.value.items : [])));
    if (failed) hint(errorText(failed.reason));
  }
  async function loadMore() {
    if (!user || !page?.next || loadingMore) return;
    const version = searchVersion.current;
    setLoadingMore(true);
    try {
      const r = await api<{ items: Issue[]; more: boolean; next?: string }>('issues', { scope: user.scope, jql: page.jql, pageToken: page.next });
      if (version !== searchVersion.current) return;
      found((current) => {
        const seen = new Set((current ?? []).map((issue) => issue.key));
        return [...(current ?? []), ...r.items.filter((issue) => !seen.has(issue.key))];
      });
      setPage({ jql: page.jql, next: r.next });
    } catch (e) {
      if (version === searchVersion.current) hint(errorText(e));
    } finally {
      setLoadingMore(false);
    }
  }
  function changeOrder(next: string) {
    setOrder(next);
    if (user) void search(query, next);
  }
  function runJql(jql: string, sort = order) {
    setOrder(sort);
    const value = `jql: ${jql}`;
    type(value);
    void search(value, sort);
  }
  // A name another saved filter already uses is refused, so renaming never replaces a filter.
  function presetNameTaken(id: string, name: string) {
    return jqlPresets.some((row) => row.id !== id && row.name === name.trim());
  }
  function renameJqlPreset(id: string, name: string) {
    const next = name.trim().slice(0, 100);
    if (!next || presetNameTaken(id, next)) return false;
    setJqlPresets(jqlPresets.map((row) => (row.id === id ? { ...row, name: next } : row)));
    return true;
  }
  function deleteJqlPreset(id: string) {
    setJqlPresets(jqlPresets.filter((row) => row.id !== id));
    if (selectedJqlPreset === `local:${id}`) setSelectedJqlPreset('');
  }
  function resetJqlFields() {
    setJqlFields(emptyIssueJqlFields);
  }
  function saveJqlPreset() {
    const name = jqlPresetName.trim();
    if (!name || !user) return;
    const preset = { id: crypto.randomUUID(), name, jql: builtJql };
    setJqlPresets([preset, ...jqlPresets.filter((row) => row.name !== name)].slice(0, 30));
    setSelectedJqlPreset(`local:${preset.id}`);
    setJqlPresetName('');
  }
  return { query, type, queryError, hint, results, found, searching, setSearching, searchVersion, jqlBuilderOpen, setJqlBuilderOpen, jqlFields, setJqlFields, jqlPresets, jqlPresetName, setJqlPresetName, selectedJqlPreset, setSelectedJqlPreset, builtJql, jqlMode, search, runJql, saveJqlPreset, renameJqlPreset, presetNameTaken, deleteJqlPreset, retryFavourites, resetJqlFields, order, changeOrder, page, setPage, loadMore, loadingMore,
    options: currentOptions, favourites: currentFavourites };
}
