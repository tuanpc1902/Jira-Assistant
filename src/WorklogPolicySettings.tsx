import { useEffect, useState } from 'react';
import { tr } from './i18n';
import { loadWorklogPolicy, saveWorklogPolicy } from './worklogPolicy';

export function WorklogPolicySettings() {
  const [policy, setPolicy] = useState(loadWorklogPolicy);
  useEffect(() => saveWorklogPolicy(policy), [policy]);
  return <section className="workspace-card report-section">
    <h2>{tr('worklogPolicy:title')}</h2>
    <label className="policy-check"><input type="checkbox" checked={policy.requireNote} onChange={(event) => setPolicy((value) => ({ ...value, requireNote: event.target.checked }))} />{tr('worklogPolicy:requireNote')}</label>
    <label>{tr('worklogPolicy:maxDuration')}<input type="number" min="1" max="1440" value={policy.maxMinutes} onChange={(event) => setPolicy((value) => ({ ...value, maxMinutes: Math.max(1, Math.min(1440, Number(event.target.value) || 1)) }))} /></label>
    <small>{tr('worklogPolicy:localOnly')}</small>
  </section>;
}
