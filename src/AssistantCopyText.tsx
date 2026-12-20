import { Check, Copy, CircleAlert } from 'lucide-react';
import { tr } from './i18n';
import { useCopyFeedback } from './useCopyFeedback';

export function CopyText({ text }: { text: string }) {
  const feedback = useCopyFeedback(text);
  const Icon = feedback.status === 'copied' ? Check : feedback.status === 'error' ? CircleAlert : Copy;
  const label = tr(feedback.status === 'copied' ? 'assistant:copied' : feedback.status === 'error' ? 'assistant:copyError' : 'assistant:copy');
  return <div className="assistant-copy">
    <button type="button" disabled={!text} onClick={() => void feedback.copy()}>
      <Icon aria-hidden="true" />{label}
    </button>
  </div>;
}
