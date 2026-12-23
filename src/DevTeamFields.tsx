import { tr } from './i18n';
import type { DevTeamFilter } from './jqlBuilder';

export function DevTeamFields({ filter, change }: {
  filter: DevTeamFilter;
  change: (value: DevTeamFilter) => void;
}) {
  return <>
    <label>{tr('ticket:jqlDevTeam')}
      <input value={filter.value} maxLength={255} onChange={event => change({ ...filter, value: event.target.value })} />
      <small className="muted">{tr('ticket:jqlDevTeamHint')}</small>
    </label>
    {filter.value.trim() && <>
      <label>{tr('ticket:jqlDevTeamMatch')}
        <select value={filter.operator} onChange={event => change({ ...filter, operator: event.target.value === '~' ? '~' : '=' })}>
          <option value="=">{tr('ticket:jqlDevTeamExact')}</option>
          <option value="~">{tr('ticket:jqlDevTeamContains')}</option>
        </select>
      </label>
      <label>{tr('ticket:jqlDevTeamFieldId')}
        <input value={filter.fieldId} inputMode="numeric" pattern="[0-9]+" maxLength={20} placeholder="10001" onChange={event => change({ ...filter, fieldId: event.target.value })} />
      </label>
    </>}
  </>;
}
