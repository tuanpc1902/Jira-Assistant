import { useEffect, useMemo, useRef, useState } from 'react';
import { tr } from './i18n';
import { api, errorText, type Issue, type User } from './model';
import { TicketSearchInput, ticketSuggestions } from './IssuePicker';

export function AssistantTicketPicker({
  user, issues, value, onChange, onSelect, active = true, actionHint,
}: {
  user: User | null;
  issues: Issue[];
  value: string;
  onChange: (value: string) => void;
  onSelect: (key: string) => void;
  active?: boolean;
  actionHint?: string;
}) {
  const [remote, setRemote] = useState<{ query: string; issues: Issue[] } | null>(null);
  const [loadingQuery, setLoadingQuery] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [selectedKey, setSelectedKey] = useState('');
  const request = useRef(0);
  const query = value.trim();
  const normalizedQuery = query.toLowerCase();

  useEffect(() => {
    if (selectedKey && selectedKey !== query.toUpperCase()) setSelectedKey('');
  }, [query, selectedKey]);

  useEffect(() => {
    const version = ++request.current;
    if (!active || !user || (query.length > 0 && query.length < 2) || (query && selectedKey === query.toUpperCase())) {
      setLoadingQuery(null);
      setError('');
      return;
    }
    setLoadingQuery(normalizedQuery);
    setError('');
    const timer = window.setTimeout(() => {
      const jql = !query
        ? 'assignee = currentUser() AND statusCategory != Done ORDER BY updated DESC'
        : /^[a-z][a-z0-9_]*-\d+$/i.test(query)
        ? `key = ${query.toUpperCase()}`
        : `summary ~ ${JSON.stringify(query)} ORDER BY updated DESC`;
      api<{ items: Issue[] }>('issues', { scope: user.scope, jql })
        .then((result) => {
          if (request.current === version) setRemote({ query: normalizedQuery, issues: result.items });
        })
        .catch((reason) => {
          if (request.current === version) setError(errorText(reason));
        })
        .finally(() => {
          if (request.current === version) setLoadingQuery(null);
        });
    }, 300);
    return () => {
      request.current++;
      window.clearTimeout(timer);
    };
  }, [active, normalizedQuery, query, selectedKey, user?.scope]);

  const suggestions = useMemo(() => {
    const local = query ? ticketSuggestions(issues, query) : issues
      .filter((issue) => !user || (issue.assigneeInfo?.id === user.id && issue.category?.toLowerCase() !== 'done'))
      .sort((a, b) => (Date.parse(b.updated || '') || 0) - (Date.parse(a.updated || '') || 0));
    const matches = remote?.query === normalizedQuery ? remote.issues : [];
    const byKey = new Map<string, Issue>();
    const candidates = !query && remote?.query === '' ? matches : [...matches, ...local];
    for (const issue of candidates) {
      if (!byKey.has(issue.key)) byKey.set(issue.key, issue);
    }
    return [...byKey.values()].slice(0, 6).map((issue) => ({
      key: issue.key,
      title: issue.title,
      prefix: issue.key,
    }));
  }, [issues, normalizedQuery, query, remote, user?.id]);

  const help = !user
    ? tr('assistant:ticketSearchLocal')
    : loadingQuery !== null && loadingQuery === normalizedQuery
      ? tr(query ? 'assistant:ticketSearchLoading' : 'assistant:ticketRecentLoading')
      : error
        ? error
        : query.length > 0 && query.length < 2
          ? tr('assistant:ticketSearchMin')
          : !query
            ? tr(suggestions.length ? 'assistant:ticketRecentHint' : 'assistant:ticketRecentEmpty')
            : query && suggestions.length === 0
            ? tr('assistant:ticketSearchEmpty')
            : actionHint ?? tr('assistant:ticketGenerateHint');

  return (
    <TicketSearchInput
      showWhenEmpty
      name="issueKey"
      labelText={tr('assistant:selectTicket')}
      placeholder="ABC-123"
      maxLength={255}
      value={value}
      onChange={(next) => {
        setSelectedKey('');
        onChange(next);
      }}
      help={help}
      suggestions={suggestions}
      onSelect={(key) => {
        setSelectedKey(key);
        onSelect(key);
      }}
    />
  );
}
