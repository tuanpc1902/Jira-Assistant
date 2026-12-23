import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorText } from './model';
import type { FilterOption } from './IssueFilterControls';
import type { JqlUser } from './jqlBuilder';
import type { SearchOptions } from './useIssueSearch';

// Projects and statuses of the site, read once when the pickers are first shown, and people found by
// name. A failed read is not kept, so opening the pickers again or refreshing asks Jira once more.
export function useScopeChoices(scope: string | undefined, shown: boolean) {
  const [result, setResult] = useState<{ data?: SearchOptions; error?: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [found, setFound] = useState<JqlUser[]>([]);
  const request = useRef(0);
  const done = useRef(false);
  const read = useCallback(() => {
    if (!scope) return;
    const id = ++request.current;
    done.current = true;
    setLoading(true);
    api<SearchOptions>('search-options', { scope })
      .then((data) => { if (id === request.current) setResult({ data }); })
      .catch((error) => {
        if (id !== request.current) return;
        done.current = false;
        setResult((before) => ({ data: before?.data, error: errorText(error) }));
      })
      .finally(() => { if (id === request.current) setLoading(false); });
  }, [scope]);
  useEffect(() => { if (shown && !done.current) read(); }, [shown, read]);
  const findPeople = useCallback(async (text: string): Promise<FilterOption[]> => {
    const users = await api<JqlUser[]>('search-users', { scope, query: text });
    setFound((before) => [...users, ...before.filter((user) => !users.some((row) => row.id === user.id))].slice(0, 200));
    return users.map((user) => ({ value: user.id, label: user.name }));
  }, [scope]);
  return { data: result?.data, error: result?.error ?? '', loading, read, found, findPeople };
}
