import { CopyableTextarea } from './CopyableText';
import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { FileCheck2, Sparkles } from 'lucide-react';
import { tr } from './i18n';
import { reviewComment } from './assistantChecks';
import { CopyText } from './AssistantCopyText';
import { AssistantAiCommentDialog } from './AssistantAiCommentDialog';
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
  const [aiDraft, setAiDraft] = useState<string | null>(null);
  const [aiApplied, setAiApplied] = useState<{ before: string; after: string } | null>(null);
  useEffect(() => { if (aiDraft !== null && aiDraft !== draft) setAiDraft(null); }, [aiDraft, draft]);
  useEffect(() => { if (aiApplied && aiApplied.after !== draft) setAiApplied(null); }, [aiApplied, draft]);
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
          onClick={() => setAiDraft(draft)}>
          <Sparkles aria-hidden="true" />{tr('aiProvider:reviewEnglish')}
        </button>
        <button ref={reviewButton} type="button" disabled={!draft.trim()} onClick={() => {
          setReviewed(draft);
          setAppliedDraft(null);
        }}>
          <FileCheck2 aria-hidden="true" />{tr('assistant:checkDraft')}
        </button>
      </div>
      {aiDraft === draft && onApply && <AssistantAiCommentDialog draft={draft} initialContext={jira ? 'jira' : 'slack'}
        close={() => setAiDraft(null)} apply={(text) => {
          setAiApplied({ before: draft, after: text });
          onApply(text);
          setAiDraft(null);
          requestAnimationFrame(() => (editorRef?.current || reviewButton.current)?.focus());
        }} />}
      <div className="assistant-comment-status" role="status" aria-live="polite" aria-atomic="true">
        {aiApplied?.after === draft ? tr('aiProvider:commentApplied') : applied ? tr('assistant:formatApplied') : ''}
      </div>
      {aiApplied && aiApplied.after === draft && onApply && <button type="button" onClick={() => {
        onApply(aiApplied.before);
        setAiApplied(null);
        requestAnimationFrame(() => (editorRef?.current || reviewButton.current)?.focus());
      }}>{tr('aiProvider:commentUndo')}</button>}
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
