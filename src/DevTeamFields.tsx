import { useId } from 'react';
import { tr } from './i18n';
import type { DevTeamFilter } from './jqlBuilder';

export function DevTeamFields({ filter, change, teams = [], showHint = true, fieldLabel, valueHint, allowContains = true }: {
  filter: DevTeamFilter;
  change: (value: DevTeamFilter) => void;
  teams?: { value: string; label: string }[];
  showHint?: boolean;
  fieldLabel?: string;
  valueHint?: string;
  allowContains?: boolean;
}) {
  const listId = useId();
  return <>
    <label>{fieldLabel || tr('ticket:jqlDevTeam')}
      <input value={filter.value} maxLength={255} list={teams.length ? listId : undefined} onChange={event => change({ ...filter, value: event.target.value })} />
      {showHint && <small className="muted">{valueHint || tr('ticket:jqlDevTeamHint')}</small>}
    </label>
    {!!teams.length && <datalist id={listId}>{teams.map(team => <option key={team.value} value={team.value} label={team.label} />)}</datalist>}
    {filter.value.trim() && <>
      <label>{tr('ticket:jqlDevTeamMatch')}
        <select value={filter.operator} onChange={event => change({ ...filter, operator: event.target.value === '~' ? '~' : '=' })}>
          <option value="=">{tr('ticket:jqlDevTeamExact')}</option>
          {allowContains && <option value="~">{tr('ticket:jqlDevTeamContains')}</option>}
        </select>
      </label>
      <label>{tr('ticket:jqlDevTeamFieldId')}
        <input value={filter.fieldId} inputMode="numeric" pattern="[0-9]+" maxLength={20} placeholder="10001" onChange={event => change({ ...filter, fieldId: event.target.value })} />
      </label>
    </>}
  </>;
}
