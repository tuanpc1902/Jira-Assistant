import { useEffect, useRef, useState } from 'react';
import { tr } from './i18n';
import { api, defaults, errorText, type Issue, type User } from './model';
import { buildIssueJql, emptyDevTeamFilter, readIssueJqlPresets, type IssueJqlFields, type IssueJqlPreset } from './jqlBuilder';

export function useIssueSearch(user: User | null, issues: Issue[]) {
  const [query, type] = useState(''),
    [queryError, hint] = useState(''),
    [results, found] = useState<Issue[] | null>(null);
  const [searching, setSearching] = useState(false);
  const searchVersion = useRef(0);
  const presetStorageKey = `ja-jql-presets-v1:${encodeURIComponent(user?.site || 'offline')}:${encodeURIComponent(user?.id || 'local')}`;
  const [jqlBuilderOpen, setJqlBuilderOpen] = useState(false),
    [jqlFields, setJqlFields] = useState<IssueJqlFields>({ project: '', assignee: 'current', assigneeText: '', devTeam: emptyDevTeamFilter, status: '', issueType: '', summary: '', includeDone: false }),
    [jqlPresets, setJqlPresets] = useState<IssueJqlPreset[]>(() => readIssueJqlPresets(localStorage.getItem(presetStorageKey))),
    [jqlPresetName, setJqlPresetName] = useState(''),
    [selectedJqlPreset, setSelectedJqlPreset] = useState('');
  const builtJql = buildIssueJql(jqlFields);
  const jqlMode = !!user && query.trimStart().startsWith('jql:');
  useEffect(() => {
    try { localStorage.setItem(presetStorageKey, JSON.stringify(jqlPresets)); } catch { /* Presets remain available in this tab. */ }
  }, [presetStorageKey, jqlPresets]);
  async function search(searchText = query) {
    if (!user) {
      found(
        issues.filter((i) => (i.key + ' ' + i.title).toLowerCase().includes(searchText.trim().toLowerCase())),
      );
      return;
    }
    const version = ++searchVersion.current;
    hint('');
    setSearching(true);
    try {
      const q = searchText.trim();
      const jql = !q
        ? defaults
        : /^[a-z][a-z0-9_]*-\d+$/i.test(q)
          ? 'key = ' + q.toUpperCase()
          : q.startsWith('jql:')
            ? q.slice(4)
            : 'summary ~ ' + JSON.stringify(q) + ' ORDER BY updated DESC';
      const r = await api<{ items: Issue[]; more: boolean }>('issues', { scope: user.scope, jql });
      if (version !== searchVersion.current) return;
      found(r.items);
      hint(r.more ? tr('ticket:limit') : '');
    } catch (e) {
      if (version === searchVersion.current) hint(errorText(e));
    } finally {
      if (version === searchVersion.current) setSearching(false);
    }
  }
  function runJql(jql: string) {
    const value = `jql: ${jql}`;
    type(value);
    void search(value);
  }
  function saveJqlPreset() {
    const name = jqlPresetName.trim();
    if (!name || !user) return;
    const preset = { id: crypto.randomUUID(), name, jql: builtJql };
    setJqlPresets([preset, ...jqlPresets.filter((row) => row.name !== name)].slice(0, 30));
    setSelectedJqlPreset(preset.id);
    setJqlPresetName('');
  }
  return { query, type, queryError, hint, results, found, searching, setSearching, searchVersion, jqlBuilderOpen, setJqlBuilderOpen, jqlFields, setJqlFields, jqlPresets, jqlPresetName, setJqlPresetName, selectedJqlPreset, setSelectedJqlPreset, builtJql, jqlMode, search, runJql, saveJqlPreset };
}
