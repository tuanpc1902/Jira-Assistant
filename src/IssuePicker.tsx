import { useEffect, useId, useState } from 'react';
import { Search } from 'lucide-react';
import { tr } from './i18n';
import { api, errorText, label, type Issue, type User } from './model';
import { Kind, LoadingStatus, Modal } from './uiPrimitives';

export function ticketSuggestions(issues: Issue[], value: string) {
  const query = value.trim().toLowerCase();
  if (!query) return [];
  const matches = issues.filter((issue) => `${issue.key} ${issue.title}`.toLowerCase().includes(query));
  const exact = matches.find((issue) => issue.key.toLowerCase() === query);
  return (exact ? [exact, ...matches.filter((issue) => issue !== exact)] : matches).slice(0, 6);
}

export function TicketSearchInput({
  value, onChange, help, suggestions, onSelect, autoFocus, name, labelText, placeholder, maxLength, showWhenEmpty,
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
}) {
  const id = useId();
  const [open, setOpen] = useState(Boolean(showWhenEmpty));
  const [selected, setSelected] = useState(-1);
  const visible = open && suggestions.length > 0;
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
          name={name}
          placeholder={placeholder}
          maxLength={maxLength}
          autoFocus={autoFocus}
          value={value}
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={visible}
          aria-controls={visible ? `${id}-options` : undefined}
          aria-describedby={`${id}-hint`}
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
      <small id={`${id}-hint`} className="muted" aria-live="polite">{help}</small>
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
  const [q, setQ] = useState(''),
    [found, setFound] = useState(issues),
    [msg, setMsg] = useState(''),
    [loading, setLoading] = useState(false);
  useEffect(() => {
    const query = q.trim();
    if (!query || !user) {
      setLoading(false);
      setMsg('');
      setFound(
        issues.filter((i) => (i.key + ' ' + i.title).toLowerCase().includes(query.toLowerCase())),
      );
      return;
    }
    let active = true;
    setMsg('');
    setLoading(true);
    setFound([]);
    const id = setTimeout(() => {
      const jql = /^[a-z][a-z0-9_]*-\d+$/i.test(query)
        ? 'key = ' + query.toUpperCase()
        : 'summary ~ ' + JSON.stringify(query) + ' ORDER BY updated DESC';
      api<{ items: Issue[] }>('issues', { scope: user.scope, jql })
        .then((r) => {
          if (active) {
            setFound(r.items);
            setMsg('');
          }
        })
        .catch((e) => active && setMsg(errorText(e)))
        .finally(() => { if (active) setLoading(false); });
    }, 420);
    return () => {
      active = false;
      clearTimeout(id);
    };
  }, [q, user, issues]);
  return (
    <Modal title={tr('ticket:choose')} close={close}>
      <TicketSearchInput autoFocus value={q} onChange={setQ} help={tr('ticket:searchExample')}
        suggestions={ticketSuggestions(issues, q).map((issue) => ({ ...issue, prefix: issue.key }))}
        onSelect={(key) => {
          const issue = issues.find((item) => item.key === key);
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
        {loading ? <LoadingStatus label={tr('ticket:searching')} skeleton="list" /> : !found.length && <p className="muted">{msg || tr('ticket:none')}</p>}
      </div>
    </Modal>
  );
}
