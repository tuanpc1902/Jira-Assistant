import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { tr } from "./i18n";
import { api, errorText } from "./model";
import type { JqlUser } from "./jqlBuilder";
import "./issue-filters.css";

export type FilterOption = { value: string; label: string };

function summary(selected: string[], options: FilterOption[]) {
  if (!selected.length) return tr("ticket:filterAll");
  const names = selected.map((value) => options.find((option) => option.value === value)?.label ?? value);
  return names.length <= 2 ? names.join(", ") : `${names[0]}, +${names.length - 1}`;
}

// A Jira-style multi-select: pick from the site's values, or type one that is not listed.
export function FilterMultiSelect({ label, options, selected, onChange, loading = false, unavailable = false }: {
  label: string;
  options: FilterOption[];
  selected: string[];
  onChange: (values: string[]) => void;
  loading?: boolean;
  unavailable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const labelId = useId();
  useEffect(() => {
    if (!open) return;
    const outside = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, [open]);
  const needle = text.trim().toLowerCase();
  const custom = selected.filter((value) => !options.some((option) => option.value === value)).map((value) => ({ value, label: value }));
  const listed = [...custom, ...options].filter((option) => !needle || option.label.toLowerCase().includes(needle) || option.value.toLowerCase().includes(needle));
  const exact = [...custom, ...options].some((option) => option.value.toLowerCase() === needle || option.label.toLowerCase() === needle);
  const toggle = (value: string, on: boolean) => onChange(on ? [...selected, value] : selected.filter((row) => row !== value));
  const add = () => {
    const value = text.trim();
    if (!value) return;
    const match = options.find((option) => option.value.toLowerCase() === value.toLowerCase() || option.label.toLowerCase() === value.toLowerCase());
    const picked = match?.value ?? value;
    if (!selected.includes(picked)) onChange([...selected, picked]);
    setText("");
  };
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  return (
    <div className="filter-multi" ref={root} onKeyDown={(event) => { if (event.key === "Escape" && open) { event.stopPropagation(); close(); } }}>
      <span className="filter-multi-label" id={labelId}>{label}</span>
      <button type="button" ref={button} className="filter-multi-button" aria-expanded={open} aria-labelledby={labelId}
        aria-describedby={`${labelId}-value`} onClick={() => setOpen((value) => !value)}>
        <span id={`${labelId}-value`} className={selected.length ? "" : "muted"}>{summary(selected, options)}</span>
        <ChevronDown aria-hidden="true" />
      </button>
      {open && (
        <div className="filter-multi-panel" role="group" aria-labelledby={labelId}>
          <input type="search" value={text} autoFocus placeholder={tr("ticket:filterSearch")} aria-label={`${tr("ticket:filterSearch")}: ${label}`}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); add(); } }} />
          {loading && <p className="muted" role="status">{tr("ticket:filterLoading")}</p>}
          {unavailable && <p className="muted">{tr("ticket:filterUnavailable")}</p>}
          {!!listed.length && (
            <ul>
              {listed.slice(0, 200).map((option) => (
                <li key={option.value}>
                  <label>
                    <input type="checkbox" checked={selected.includes(option.value)} onChange={(event) => toggle(option.value, event.target.checked)} />
                    <span>{option.label}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {!loading && !unavailable && !listed.length && !text.trim() && <p className="muted">{tr("ticket:filterNoOptions")}</p>}
          <div className="filter-multi-actions">
            {text.trim() && !exact && <button type="button" onClick={add}>{tr("ticket:filterAdd")} “{text.trim()}”</button>}
            {!!selected.length && <button type="button" onClick={() => onChange([])}>{tr("ticket:filterClear")}</button>}
          </div>
        </div>
      )}
    </div>
  );
}

// People are matched by Jira account id; search by name or email, like Jira's assignee filter.
export function FilterUserPicker({ label, scope, selected, onChange }: {
  label: string;
  scope: string;
  selected: JqlUser[];
  onChange: (users: JqlUser[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ query: string; users: JqlUser[]; error?: string } | null>(null);
  const inputId = useId();
  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) return;
    let active = true;
    const timer = setTimeout(() => {
      api<JqlUser[]>("search-users", { scope, query: text })
        .then((users) => active && setResult({ query: text, users }))
        .catch((reason) => active && setResult({ query: text, users: [], error: errorText(reason) }));
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, scope]);
  const current = result?.query === query.trim() ? result : null;
  const choices = (current?.users ?? []).filter((user) => !selected.some((row) => row.id === user.id));
  return (
    <div className="filter-users">
      <label htmlFor={inputId}>{label}</label>
      {!!selected.length && (
        <ul className="filter-chips" aria-label={label}>
          {selected.map((user) => (
            <li key={user.id}>
              {user.name}
              <button type="button" aria-label={`${tr("ticket:filterRemove")} ${user.name}`} onClick={() => onChange(selected.filter((row) => row.id !== user.id))}>
                <X aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input id={inputId} type="search" value={query} maxLength={255} placeholder={tr("ticket:userSearchPlaceholder")} onChange={(event) => setQuery(event.target.value)} />
      {query.trim().length >= 2 && !current && <small className="muted" role="status">{tr("ticket:filterLoading")}</small>}
      {current?.error && <small className="warn" role="alert">{current.error}</small>}
      {current && !current.error && !choices.length && <small className="muted">{tr("ticket:userSearchNone")}</small>}
      {!!choices.length && (
        <ul className="filter-user-results">
          {choices.map((user) => (
            <li key={user.id}>
              <button type="button" onClick={() => { onChange([...selected, user]); setQuery(""); }}>{user.name}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
