import { useEffect, useId, useMemo, useRef, useState } from 'react';
import './filter-select.css';

export type FilterChoice = { value: string; label?: string };
type Props = {
  value: string;
  options: FilterChoice[];
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel: string;
  maxLength?: number;
};

/** Text-filterable choice list. Typing only filters choices; it never inserts a completion. */
export function FilterSelect({ value, options, onChange, placeholder, ariaLabel, maxLength }: Props) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const matches = useMemo(() => {
    const query = value.trim().toLocaleLowerCase();
    const unique = new Map<string, FilterChoice>();
    for (const option of options) if (option.value && !unique.has(option.value)) unique.set(option.value, option);
    return [...unique.values()]
      .filter((option) => !query || `${option.value} ${option.label || ''}`.toLocaleLowerCase().includes(query))
      .slice(0, 12);
  }, [options, value]);

  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);

  function choose(option: FilterChoice) {
    onChange(option.value);
    setOpen(false);
    setActive(0);
  }

  return <div className="filter-select" ref={root}>
    <input
      role="combobox"
      aria-label={ariaLabel}
      aria-autocomplete="list"
      aria-expanded={open && matches.length > 0}
      aria-controls={`${id}-options`}
      aria-activedescendant={open && matches.length ? `${id}-option-${active}` : undefined}
      autoComplete="off"
      value={value}
      maxLength={maxLength}
      placeholder={placeholder}
      onFocus={() => { setOpen(true); setActive(0); }}
      onBlur={() => setOpen(false)}
      onChange={(event) => { const next = event.target.value; onChange(maxLength == null ? next : next.slice(0, maxLength)); setOpen(true); setActive(0); }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'ArrowDown' && matches.length) { event.preventDefault(); setOpen(true); setActive((index) => (index + 1) % matches.length); }
        else if (event.key === 'ArrowUp' && matches.length) { event.preventDefault(); setOpen(true); setActive((index) => (index - 1 + matches.length) % matches.length); }
        else if (event.key === 'Enter' && open && matches.length) { event.preventDefault(); choose(matches[active] || matches[0]); }
        else if (event.key === 'Escape') setOpen(false);
      }}
    />
    {open && matches.length > 0 && <ul className="filter-select-options" id={`${id}-options`} role="listbox">
      {matches.map((option, index) => <li key={option.value} role="option" aria-selected={active === index} id={`${id}-option-${index}`} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(option)}>
        <span>{option.value}</span>{option.label && <small>{option.label}</small>}
      </li>)}
    </ul>}
  </div>;
}
