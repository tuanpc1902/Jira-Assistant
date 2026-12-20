import { CopyableTextarea } from './CopyableText';
import { useId, useRef, useState, type RefObject } from 'react';
import { FileCheck2, Sparkles } from 'lucide-react';
import { tr } from './i18n';
import { reviewComment } from './assistantChecks';
import { CopyText } from './AssistantCopyText';
import { AssistantAiCommentDialog } from './AssistantAiNameDialog';
import './assistant-review.css';

export function CommentReview({ draft, onApply, editorRef, jira = false }: {
  draft: string;
  onApply?: (text: string) => void;
  editorRef?: RefObject<HTMLTextAreaElement | null>;
  jira?: boolean;
}) {
  const resultId = useId();
  const reviewButton = useRef<HTMLButtonElement>(null);
  const [reviewed, setReviewed] = useState<string | null>(null);
  const [appliedDraft, setAppliedDraft] = useState<string | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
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
      <div className="ai-provider-actions">
        <button type="button" className="button button-primary" aria-haspopup="dialog" disabled={!draft.trim() || !onApply}
          onClick={() => setAiOpen(true)}>
          <Sparkles aria-hidden="true" />{tr('aiProvider:reviewEnglish')}
        </button>
        <button ref={reviewButton} type="button" disabled={!draft.trim()} onClick={() => {
          setReviewed(draft);
          setAppliedDraft(null);
        }}>
          <FileCheck2 aria-hidden="true" />{tr('assistant:checkDraft')}
        </button>
      </div>
      {aiOpen && onApply && <AssistantAiCommentDialog draft={draft} initialContext={jira ? 'jira' : 'slack'}
        close={() => setAiOpen(false)} apply={(text) => {
          onApply(text);
          setAiOpen(false);
          requestAnimationFrame(() => (editorRef?.current || reviewButton.current)?.focus());
        }} />}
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
              <CopyableTextarea id={`${resultId}-original`} rows={8} value={draft} />
            </div>
            <div className="assistant-comment-preview-field">
              <label htmlFor={`${resultId}-formatted`}>{tr('assistant:formattedDraft')}</label>
              <CopyableTextarea id={`${resultId}-formatted`} rows={8} value={result.suggested} />
            </div>
          </div>
          {onApply && <button type="button" onClick={apply}>{tr('assistant:applyDraft')}</button>}
        </> : !applied && <p className="muted">{tr('assistant:noFormattingChange')}</p>}
        <CopyText key={draft} text={result.suggested} />
      </div>}
    </div>
  );
}
