import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import { Check, Copy, CircleAlert } from 'lucide-react';
import { tr } from './i18n';
import { useCopyFeedback } from './useCopyFeedback';
import './copyable-text.css';

type Feedback = ReturnType<typeof useCopyFeedback>;

export function CopyButton({ feedback, disabled = false }: { feedback: Feedback; disabled?: boolean }) {
  const label = tr(feedback.status === 'copied' ? 'common:copied' : feedback.status === 'error' ? 'common:clipboard' : 'common:copy');
  const Icon = feedback.status === 'copied' ? Check : feedback.status === 'error' ? CircleAlert : Copy;
  return <button type="button" className="copy-control" data-copy-state={feedback.status}
    title={label} aria-label={label} disabled={disabled}
    onClick={(event) => {
      event.preventDefault();
      event.stopPropagation();
      void feedback.copy();
    }}>
    <Icon aria-hidden="true" />
    <span className="copy-announcement" role="status" aria-live="polite">{feedback.status === 'idle' ? '' : label}</span>
  </button>;
}

export function CopyableCode({ children, text, className, block = false }: {
  children: ReactNode; text?: string; className?: string; block?: boolean;
}) {
  const value = text ?? (typeof children === 'string' || typeof children === 'number' ? String(children) : '');
  const feedback = useCopyFeedback(value);
  return <span className={'copyable-code' + (block ? ' copyable-block' : '')}
    onClick={(event) => { event.preventDefault(); event.stopPropagation(); void feedback.copy(); }}>
    <code className={className} style={block ? { paddingInlineEnd: 42 } : undefined}>{children}</code>
    <CopyButton feedback={feedback} disabled={!value} />
  </span>;
}

export function CopyablePre({ text }: { text: string }) {
  const feedback = useCopyFeedback(text);
  return <div className="copyable-pre" onClick={(event) => { event.preventDefault(); event.stopPropagation(); void feedback.copy(); }}>
    <pre style={{ paddingInlineEnd: 44 }}>{text}</pre><CopyButton feedback={feedback} disabled={!text} />
  </div>;
}

export function CopyableInput({ value, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'readOnly'> & { value: string }) {
  const feedback = useCopyFeedback(value);
  return <span className="copyable-field">
    <input {...props} style={{ ...props.style, paddingInlineEnd: 42 }} value={value} readOnly onClick={() => { void feedback.copy(); }} />
    <CopyButton feedback={feedback} disabled={!value || props.disabled} />
  </span>;
}

export function CopyableTextarea({ value, ...props }: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'readOnly'> & { value: string }) {
  const feedback = useCopyFeedback(value);
  return <span className="copyable-field copyable-multiline">
    <textarea {...props} style={{ ...props.style, paddingInlineEnd: 42 }} value={value} readOnly onClick={() => { void feedback.copy(); }} />
    <CopyButton feedback={feedback} disabled={!value || props.disabled} />
  </span>;
}
