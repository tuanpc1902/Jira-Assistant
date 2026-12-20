import { useId, type ReactNode } from 'react';

export function ReportTabs<T extends string>({ label, active, onChange, tabs, controls }: {
  label: string;
  active: T;
  onChange: (tab: T) => void;
  tabs: { id: T; label: string; content?: ReactNode }[];
  controls?: ReactNode;
}) {
  const baseId = useId();
  return <>
    <div className="report-tabs" role="tablist" aria-label={label}
      onKeyDown={(event) => {
        const index = tabs.findIndex(({ id }) => id === active);
        const positions: Record<string, number> = {
          ArrowLeft: (index + tabs.length - 1) % tabs.length,
          ArrowRight: (index + 1) % tabs.length,
          Home: 0,
          End: tabs.length - 1,
        };
        const next = positions[event.key];
        if (typeof next !== 'number') return;
        event.preventDefault();
        onChange(tabs[next].id);
        event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
      }}>
      {tabs.map((tab) => <button key={tab.id} type="button" id={`${baseId}-tab-${tab.id}`}
        role="tab" aria-controls={`${baseId}-panel-${tab.id}`} aria-selected={active === tab.id}
        tabIndex={active === tab.id ? 0 : -1} onClick={() => onChange(tab.id)}>{tab.label}</button>)}
    </div>
    {controls}
    {tabs.map((tab) => <section key={tab.id} className="report-tab-panel"
      id={`${baseId}-panel-${tab.id}`} role="tabpanel" aria-labelledby={`${baseId}-tab-${tab.id}`}
      hidden={active !== tab.id}>{tab.content}</section>)}
  </>;
}
