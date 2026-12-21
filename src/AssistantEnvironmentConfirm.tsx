import { useState } from 'react';
import { configEnvironments, type ConfigEnvironment } from './configSuggestion';
import { tr } from './i18n';
import { Modal } from './uiPrimitives';

export function AssistantEnvironmentConfirm({ initial, close, confirm }: {
  initial: ConfigEnvironment[];
  close: () => void;
  confirm: (environments: ConfigEnvironment[]) => void;
}) {
  const [selected, setSelected] = useState(initial);
  const missing = (['IW', 'PSG'] as const).filter((env) => !selected.includes(env));
  const hasPortalEnvironment = selected.includes('IW') || selected.includes('PSG');
  const added = selected.filter((env) => !initial.includes(env));
  const removed = initial.filter((env) => !selected.includes(env));

  return <Modal title={tr('assistant:confirmEnvironmentTitle')} close={close} footer={<>
    <button type="button" onClick={close}>{tr('common:cancel')}</button>
    <button type="button" className="button button-primary" disabled={!hasPortalEnvironment}
      onClick={() => confirm(configEnvironments.filter((env) => selected.includes(env)))}>
      {tr('assistant:confirmEnvironmentGenerate')}
    </button>
  </>}>
    <div className="assistant-environment-confirm">
      <p>{tr('assistant:confirmEnvironmentIntro')}</p>
      <fieldset className="assistant-targets">
        <legend>{tr('assistant:environment')}</legend>
        {configEnvironments.map((env) => <label key={env}>
          <input type="checkbox" checked={selected.includes(env)} onChange={(event) => {
            const checked = event.target.checked;
            setSelected((current) => checked ? [...current, env] : current.filter((item) => item !== env));
          }} />
          <span><span className="assistant-environment-code">{env}</span><small className="muted">{tr(`assistant:env_${env}`)}</small></span>
        </label>)}
      </fieldset>
      <div className="assistant-environment-diff" aria-live="polite">
        <strong>{tr('assistant:environmentChanges')}</strong>
        {!added.length && !removed.length ? <p>{tr('assistant:environmentUnchanged')}</p> : <ul>
          {added.map((env) => <li className="assistant-environment-added" key={`add-${env}`}>+ {env} · {tr('assistant:environmentAdded')}</li>)}
          {removed.map((env) => <li className="assistant-environment-removed" key={`remove-${env}`}>− {env} · {tr('assistant:environmentRemoved')}</li>)}
        </ul>}
      </div>
      <div role="status" className="assistant-environment-message">
        {!hasPortalEnvironment ? <p className="warn">{tr('assistant:confirmEnvironmentRequired')}</p> :
          missing.length > 0 && <p><strong>{missing.join(', ')}</strong> {tr('assistant:confirmEnvironmentMissing')}</p>}
      </div>
    </div>
  </Modal>;
}
