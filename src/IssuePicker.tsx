import { useEffect, useId, useState } from 'react';
import { Search } from 'lucide-react';
import { tr } from './i18n';
import { api, errorText, label, type Issue, type User } from './model';
import { Kind, LoadingStatus, Modal } from './uiPrimitives';

import { ticketSuggestions, type TicketCandidate } from './ticketSuggestions';

export { ticketSuggestions } from './ticketSuggestions';

export function TicketSearchInput({
  value, onChange, help, suggestions, onSelect, autoFocus, name, labelText, placeholder, maxLength, showWhenEmpty, type, required, pattern, disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  help: string;
  suggestions: { key: string; title: string; prefix?: string }[];
  onSelect: (key: string) => void;
  autoFocus?: boolean;
  name?: string;
  labelText?: string;
  placeholder?: string;
  maxLength?: number;
  showWhenEmpty?: boolean;
  type?: 'text' | 'search';
  required?: boolean;
  pattern?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(Boolean(showWhenEmpty));
  const [selected, setSelected] = useState(-1);
  const visible = !disabled && open && suggestions.length > 0;
  const active = visible ? suggestions[selected] : undefined;

  function choose(key: string) {
    setOpen(false);
    setSelected(-1);
    onSelect(key);
  }

  return (
    <div className={`ticket-search-field${showWhenEmpty && !value.trim() ? ' ticket-search-recent' : ''}`}>
      <label htmlFor={id}>{labelText || tr('ticket:searchLabel')}</label>
      <div className="inputicon search">
        <Search aria-hidden="true" />
        <input
          id={id}
          type={type}
          name={name}
          placeholder={placeholder}
          maxLength={maxLength}
          required={required}
          pattern={pattern}
          disabled={disabled}
          autoFocus={autoFocus}
          value={value}
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={visible}
          aria-controls={visible ? `${id}-options` : undefined}
          aria-describedby={help ? `${id}-hint` : undefined}
          aria-activedescendant={active ? `${id}-option-${selected}` : undefined}
          onChange={(event) => {
            onChange(event.target.value);
            setSelected(-1);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => { setOpen(false); setSelected(-1); }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === 'Escape' && visible) {
              event.preventDefault();
              setOpen(false);
              setSelected(-1);
            } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && suggestions.length) {
              event.preventDefault();
              setOpen(true);
              setSelected(event.key === 'ArrowDown'
                ? (selected + 1) % suggestions.length
                : selected <= 0 ? suggestions.length - 1 : selected - 1);
            } else if (event.key === 'Enter' && active) {
              event.preventDefault();
              choose(active.key);
            }
          }}
        />
      </div>
      {help && <small id={`${id}-hint`} className="muted" aria-live="polite">{help}</small>}
      {visible && (
        <ul id={`${id}-options`} role="listbox" aria-label={tr('ticket:suggestions')} className="ticket-search-options">
          {suggestions.map((item, index) => (
            <li id={`${id}-option-${index}`} key={item.key} role="option" aria-selected={index === selected}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => choose(item.key)}>
              {item.prefix && <strong>{item.prefix}</strong>}<span>{item.title}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type CatalogTicketInputProps = Omit<Parameters<typeof TicketSearchInput>[0], 'suggestions' | 'onSelect' | 'help'> & {
  issues: TicketCandidate[];
  onSelect?: (key: string) => void;
};

export function CatalogTicketInput({ issues, onSelect, ...input }: CatalogTicketInputProps) {
  return <TicketSearchInput {...input} help=""
    suggestions={ticketSuggestions(issues, input.value).map((issue) => ({ ...issue, prefix: issue.key }))}
    onSelect={onSelect ?? input.onChange} />;
}

export function Picker({
  issues,
  select,
  user,
  close,
}: {
  issues: Issue[];
  select: (i: Issue) => void;
  user: User | null;
  close: () => void;
}) {
  const [q, setQ] = useState('');
  const [response, setResponse] = useState<{ query: string; scope: string; items: Issue[]; error?: string } | null>(null);
  const query = q.trim();
  const scope = user?.scope;
  const current = response?.query === query && response.scope === scope ? response : null;
  const local = issues.filter((issue) => `${issue.key} ${issue.title}`.toLowerCase().includes(query.toLowerCase()));
  const found = current && !current.error ? current.items : local;
  const loading = Boolean(scope && query.length >= 2 && !current);
  useEffect(() => {
    if (!scope || query.length < 2) return;
    let active = true;
    const id = setTimeout(() => {
      const jql = /^[a-z][a-z0-9_]*-\d+$/i.test(query)
        ? 'key = ' + query.toUpperCase()
        : 'summary ~ ' + JSON.stringify(query) + ' ORDER BY updated DESC';
      api<{ items: Issue[] }>('issues', { scope, jql })
        .then((result) => {
          if (active) setResponse({ scope, query, items: result.items });
        })
        .catch((error) => {
          if (active) setResponse({ scope, query, items: [], error: errorText(error) });
        });
    }, 420);
    return () => {
      active = false;
      clearTimeout(id);
    };
  }, [query, scope]);
  const suggestions = current?.items.length
    ? ticketSuggestions([...current.items, ...local], '')
    : ticketSuggestions(local, query);
  return (
    <Modal title={tr('ticket:choose')} close={close}>
      <TicketSearchInput autoFocus value={q} onChange={setQ} help={tr('ticket:searchExample')}
        suggestions={suggestions.map((issue) => ({ ...issue, prefix: issue.key }))}
        onSelect={(key) => {
          const issue = [...found, ...issues].find((item) => item.key === key);
          if (issue) select(issue);
        }} />
      <div className="list">
        {found.map((i) => (
          <button key={i.key} className="option" onClick={() => select(i)}>
            <Kind kind={i.kind} />
            <span>
              {label(i.key) && <small>{i.key} · </small>}
              {i.title}
            </span>
          </button>
        ))}
        {loading && <LoadingStatus label={tr('ticket:searching')} skeleton="list" />}
        {current?.error && <p className="muted" role="status">{current.error}</p>}
        {!loading && !current?.error && !found.length && <p className="muted">{tr('ticket:none')}</p>}
      </div>
    </Modal>
  );
}
