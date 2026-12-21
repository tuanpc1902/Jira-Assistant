import { language, tr } from './i18n';

export type AiProviderCheck = { model: string; at: number };
export function AiProviderStatus({ dirty, configured, check, unknown = false, dirtyLabel = 'aiProvider:unsaved' }: { dirty: boolean; configured: boolean; check?: AiProviderCheck | null; unknown?: boolean; dirtyLabel?: string }) {
  return <div className="ai-provider-state" role="status">
    <span className="ai-provider-badge" data-state={unknown ? 'unknown' : dirty ? 'editing' : configured ? 'saved' : 'missing'}>{tr(unknown ? 'aiProvider:unknown' : dirty ? dirtyLabel : configured ? 'aiProvider:configurationSaved' : 'aiProvider:configurationIncomplete')}</span>
    <div className="ai-provider-check">
      <strong>{tr(check ? 'aiProvider:metadataChecked' : 'aiProvider:notChecked')}</strong>
      {check && <><span className="ai-provider-check-model">{check.model}</span><time dateTime={new Date(check.at).toISOString()}>{new Date(check.at).toLocaleString(language === 'vi' ? 'vi-VN' : 'en-US')}</time></>}
      <small>{tr('aiProvider:metadataOnly')}</small>
    </div>
  </div>;
}
