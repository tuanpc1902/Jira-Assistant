import { useId, useRef, useState, type RefObject } from 'react';
import { FileCheck2 } from 'lucide-react';
import { tr } from './i18n';
import { reviewComment } from './assistantChecks';
import { CopyText } from './AssistantCopyText';
import './assistant-review.css';

export function CommentReview({ draft, onApply, editorRef }: {
  draft: string;
  onApply?: (text: string) => void;
  editorRef?: RefObject<HTMLTextAreaElement | null>;
}) {
  const resultId = useId();
  const reviewButton = useRef<HTMLButtonElement>(null);
  const [reviewed, setReviewed] = useState<string | null>(null);
  const [appliedDraft, setAppliedDraft] = useState<string | null>(null);
  const result = reviewed === draft ? reviewComment(draft) : null;
  const applied = appliedDraft === draft && result !== null;

  function apply() {
    if (!result || !onApply) return;
    const next = result.suggested;
    onApply(next);
    setReviewed(next);
    setAppliedDraft(next);
    // Both hosts keep the editor mounted while its controlled value changes.
    (editorRef?.current || reviewButton.current)?.focus();
  }

  return (
    <div className="assistant-comment-review">
      <button ref={reviewButton} type="button" disabled={!draft.trim()} onClick={() => {
        setReviewed(draft);
        setAppliedDraft(null);
      }}>
        <FileCheck2 aria-hidden="true" />{tr('assistant:checkDraft')}
      </button>
      <div className="assistant-comment-status" role="status" aria-live="polite" aria-atomic="true">
        {applied ? tr('assistant:formatApplied') : ''}
      </div>
      {result && <div className="assistant-result">
        <p role="status">{tr('assistant:checklistHint')}</p>
        <ul className="assistant-checklist">
          {(['evidence', 'environment', 'nextStep'] as const).map((item) => <li key={item}>
            <strong>{tr(`assistant:check_${item}`)}</strong> · {tr(result[item] ? 'assistant:mentioned' : 'assistant:verify')}
          </li>)}
        </ul>
        {result.suggested !== draft ? <>
          <div className="assistant-comment-preview">
            <div className="assistant-comment-preview-field">
              <label htmlFor={`${resultId}-original`}>{tr('assistant:originalDraft')}</label>
              <textarea id={`${resultId}-original`} rows={8} readOnly value={draft} />
            </div>
            <div className="assistant-comment-preview-field">
              <label htmlFor={`${resultId}-formatted`}>{tr('assistant:formattedDraft')}</label>
              <textarea id={`${resultId}-formatted`} rows={8} readOnly value={result.suggested} />
            </div>
          </div>
          {onApply && <button type="button" onClick={apply}>{tr('assistant:applyDraft')}</button>}
        </> : !applied && <p className="muted">{tr('assistant:noFormattingChange')}</p>}
        <CopyText key={draft} text={result.suggested} />
      </div>}
    </div>
  );
}
