import { useEffect, useMemo, useRef, useState } from 'react';
import { tr } from './i18n';
import { api, errorText, type Issue, type User } from './model';
import { isBugTicket, ticketSearchJql } from './ticketSuggestions';
import { TicketSearchInput, ticketSuggestions } from './IssuePicker';

export function AssistantTicketPicker({
  user, issues, value, onChange, onSelect, chosen, active = true, actionHint, bugsOnly = false,
}: {
  user: User | null;
  issues: Issue[];
  value: string;
  onChange: (value: string) => void;
  onSelect: (key: string) => void;
  /** A ticket that was picked elsewhere, so there is nothing to search for. */
  chosen?: string;
  active?: boolean;
  actionHint?: string;
  bugsOnly?: boolean;
}) {
  const [remote, setRemote] = useState<{ query: string; bugsOnly: boolean; issues: Issue[] } | null>(null);
  const [loadingQuery, setLoadingQuery] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [selectedKey, setSelectedKey] = useState('');
  const request = useRef(0);
  const query = value.trim();
  const normalizedQuery = query.toLowerCase();
  const picked = query !== '' && [selectedKey, chosen].includes(query.toUpperCase());

  useEffect(() => {
    if (selectedKey && selectedKey !== query.toUpperCase()) setSelectedKey('');
  }, [query, selectedKey]);

  useEffect(() => {
    const version = ++request.current;
    if (!active || !user || (query.length > 0 && query.length < 2) || picked) {
      setLoadingQuery(null);
      setError('');
      return;
    }
    setLoadingQuery(normalizedQuery);
    setError('');
    const timer = window.setTimeout(() => {
      const jql = ticketSearchJql(query, bugsOnly);
      api<{ items: Issue[] }>('issues', { scope: user.scope, jql })
        .then((result) => {
          if (request.current === version) setRemote({ query: normalizedQuery, bugsOnly, issues: result.items });
        })
        .catch((reason) => {
          if (request.current === version) setError(errorText(reason));
        })
        .finally(() => {
          if (request.current === version) setLoadingQuery(null);
        });
    }, 300);
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps -- a request counter, not a DOM node
      request.current++;
      window.clearTimeout(timer);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the scope identifies the session
  }, [bugsOnly, active, normalizedQuery, query, picked, user?.scope]);

  const suggestions = useMemo(() => {
    const eligible = bugsOnly ? issues.filter(isBugTicket) : issues;
    const local = query ? ticketSuggestions(eligible, query) : eligible
      .filter((issue) => !user || (issue.assigneeInfo?.id === user.id && issue.category?.toLowerCase() !== 'done'))
      .sort((a, b) => (Date.parse(b.updated || '') || 0) - (Date.parse(a.updated || '') || 0));
    const matches = remote?.query === normalizedQuery && remote.bugsOnly === bugsOnly ? remote.issues.filter((issue) => !bugsOnly || isBugTicket(issue)) : [];
    const byKey = new Map<string, Issue>();
    const candidates = !query && remote?.query === '' && remote.bugsOnly === bugsOnly ? matches : [...matches, ...local];
    for (const issue of candidates) {
      if (!byKey.has(issue.key)) byKey.set(issue.key, issue);
    }
    return [...byKey.values()].slice(0, 6).map((issue) => ({
      key: issue.key,
      title: issue.title,
      prefix: issue.key,
    }));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only the account ID is read
  }, [bugsOnly, issues, normalizedQuery, query, remote, user?.id]);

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
            : query && suggestions.length === 0 && !picked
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
      suggestions={picked ? [] : suggestions}
      onSelect={(key) => {
        setSelectedKey(key);
        onSelect(key);
      }}
    />
  );
}
