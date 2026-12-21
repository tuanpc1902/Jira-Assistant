import { tr } from './i18n';

export type { AiModelList } from '../shared/aiProviderProbe';
import type { AiModelList } from '../shared/aiProviderProbe';

export function AiProviderModelPicker({ list, model, disabled, onChange }: {
  list: AiModelList;
  model: string;
  disabled: boolean;
  onChange: (id: string) => void;
}) {
  const selected = model.trim().replace(/^models\//, '');
  return <div className="ai-provider-model-picker">
    {list.models.length ? <label>{tr('aiProvider:chooseModel')}
      <select value={list.models.includes(selected) ? selected : ''} disabled={disabled}
        onChange={(event) => onChange(event.target.value)}>
        <option value="" disabled>{tr('aiProvider:chooseModelPlaceholder')}</option>
        {list.models.map((id) => <option key={id} value={id}>{id}</option>)}
      </select>
    </label> : <p role="status">{tr('aiProvider:noModels')}</p>}
    {list.partial && <p className="muted">{tr('aiProvider:partialModels')}</p>}
  </div>;
}
