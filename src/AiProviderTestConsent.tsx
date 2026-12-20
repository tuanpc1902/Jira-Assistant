import { CopyableCode } from './CopyableText';
import { useState, type ReactNode } from 'react';
import { aiProviderOrigins, type AiProvider } from '../shared/aiProviderProbe';
import { tr } from './i18n';

export function AiProviderTestConsent({ id, model, disabled, busy, onConfirm, beforeReview, actions, list }: {
  id: AiProvider;
  model: string;
  disabled: boolean;
  busy: boolean;
  onConfirm: () => void;
  beforeReview?: () => boolean;
  actions?: ReactNode;
  list?: { disabled: boolean; beforeReview?: () => boolean; onConfirm: () => void };
}) {
  const [reviewing, setReviewing] = useState<'test' | 'list' | null>(null);
  const listing = reviewing === 'list';
  const blocked = listing ? list?.disabled : disabled;
  return (
    <div className="ai-provider-consent">
      <div className="ai-provider-actions">
        {actions}
        {list && <button type="button" disabled={list.disabled} aria-expanded={listing && !list.disabled}
          onClick={() => {
            if (listing) setReviewing(null);
            else if (!list.beforeReview || list.beforeReview()) setReviewing('list');
          }}>{tr('aiProvider:loadModels')}</button>}
        <button type="button" disabled={disabled} aria-expanded={reviewing === 'test' && !disabled}
          onClick={() => {
            if (reviewing === 'test') setReviewing(null);
            else if (!beforeReview || beforeReview()) setReviewing('test');
          }}>
          {tr(busy ? 'aiProvider:working' : 'aiProvider:test')}
        </button>
      </div>
      {reviewing && !blocked && (
        <div className="ai-provider-confirm">
          <p>{tr(listing ? 'aiProvider:listDisclosure' : 'aiProvider:testDisclosure')}</p>
          <dl>
            <dt>{tr('aiProvider:destination')}</dt><dd><CopyableCode>{aiProviderOrigins[id]}</CopyableCode></dd>
            {!listing && <><dt>{tr('aiProvider:modelLabel')}</dt><dd><CopyableCode>{model.trim()}</CopyableCode></dd></>}
          </dl>
          <div className="ai-provider-actions">
            <button type="button" className="button button-primary" onClick={() => {
              setReviewing(null);
              if (listing) list?.onConfirm(); else onConfirm();
            }}>
              {tr(listing ? 'aiProvider:approveList' : 'aiProvider:approveTest')}
            </button>
            <button type="button" onClick={() => setReviewing(null)}>{tr('common:cancel')}</button>
          </div>
        </div>
      )}
    </div>
  );
}
