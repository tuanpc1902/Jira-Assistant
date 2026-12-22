import { useCallback, useEffect, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { tr } from './i18n';

export type ToastTone = 'success' | 'info' | 'warning' | 'error';
type ToastAction = { label: string; onSelect: () => void };
type ToastItem = {
  id: number;
  message: string;
  tone: ToastTone;
  duration: number;
  count: number;
  action?: ToastAction;
};
export type ToastOptions = { tone?: ToastTone; action?: ToastAction };

const toastDurations: Record<ToastTone, number> = {
  success: 4800,
  info: 6000,
  warning: 9000,
  error: 0,
};
// When more than four toasts wait, the least important one after the visible toast is dropped.
const toastPriority: Record<ToastTone, number> = { info: 0, success: 1, warning: 2, error: 3 };

function ToastCard({ item, queued, dismiss }: { item: ToastItem; queued: number; dismiss: (id: number) => void }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const remaining = useRef(item.duration);
  const startedAt = useRef<number | null>(null);
  const paused = hovered || focused;

  useEffect(() => {
    if (!item.duration || paused) return;
    startedAt.current = performance.now();
    const timer = window.setTimeout(() => dismiss(item.id), remaining.current);
    return () => window.clearTimeout(timer);
  }, [dismiss, item.duration, item.id, paused]);

  function pauseTimer() {
    if (!paused && item.duration && startedAt.current !== null) {
      remaining.current = Math.max(0, remaining.current - (performance.now() - startedAt.current));
    }
  }

  const Icon = item.tone === 'success'
    ? CircleCheck
    : item.tone === 'warning'
      ? TriangleAlert
      : item.tone === 'error'
        ? CircleAlert
        : Info;

  return (
    <div
      className={`toast toast--${item.tone}`}
      role={item.tone === 'error' ? 'alert' : 'status'}
      aria-live={item.tone === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
      onPointerEnter={() => { pauseTimer(); setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocusCapture={() => { pauseTimer(); setFocused(true); }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <div className="toast-main">
        <Icon aria-hidden="true" className="toast-icon" />
        <div className="toast-copy">
          <strong className="toast-title">{tr(`common:toast-${item.tone}`)}</strong>
          <div className="toast-content-row">
            <div className="toast-message">
              {item.message}
              {item.count > 1 && (
                <span className="toast-repeat" aria-label={`${item.count} ${tr('common:times')}`}>
                  ×{item.count}
                </span>
              )}
              {queued > 0 && (
                <span className="toast-queued" aria-label={`${queued} ${tr('common:notificationsWaiting')}`}>
                  +{queued}
                </span>
              )}
            </div>
            {item.action && (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  dismiss(item.id);
                  item.action?.onSelect();
                }}
              >
                {item.action.label}<span aria-hidden="true"> →</span>
              </button>
            )}
          </div>
        </div>
        <button type="button" className="icon toast-close" aria-label={tr('common:close')} onClick={() => dismiss(item.id)}>
          <X aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

// Shows the first waiting toast; the others are counted on it.
export function ToastRegion({ toasts, dismiss }: { toasts: ToastItem[]; dismiss: (id: number) => void }) {
  if (!toasts.length) return null;
  return (
    <div className="toast-region">
      <ToastCard key={toasts[0].id} item={toasts[0]} queued={toasts.length - 1} dismiss={dismiss} />
    </div>
  );
}

// Toast queue: a repeated message raises the count of the one already waiting, and an empty
// message clears the queue. `initial` is read once, for a toast to show on the first render.
export function useToasts(initial?: () => { message: string; tone: ToastTone } | null) {
  const sequence = useRef(1);
  const [toasts, setToasts] = useState<ToastItem[]>(() => {
    const first = initial?.();
    if (!first) return [];
    return [{ id: 0, message: first.message, tone: first.tone, duration: toastDurations[first.tone], count: 1 }];
  });
  const tell = useCallback((message: string, options: ToastOptions = {}) => {
    if (!message) {
      setToasts([]);
      return;
    }
    const tone = options.tone || 'info';
    const item: ToastItem = {
      id: sequence.current++,
      message,
      tone,
      duration: toastDurations[tone],
      count: 1,
      action: options.action,
    };
    setToasts((current) => {
      const duplicate = current.find((entry) => entry.message === message && entry.tone === tone);
      if (duplicate) {
        return current.map((entry) => entry.id === duplicate.id ? { ...entry, count: entry.count + 1 } : entry);
      }
      const next = [...current, item];
      if (next.length <= 4) return next;
      let discard = 1;
      for (let index = 2; index < next.length; index++) {
        if (toastPriority[next[index].tone] < toastPriority[next[discard].tone]) discard = index;
      }
      if (toastPriority[tone] <= toastPriority[next[discard].tone]) return current;
      return next.filter((_, index) => index !== discard);
    });
  }, []);
  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);
  return { toasts, tell, dismiss };
}
