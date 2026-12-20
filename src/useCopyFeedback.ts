import { useEffect, useRef, useState } from 'react';

export function useCopyFeedback(value: string) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const generation = useRef(0);

  useEffect(() => {
    generation.current++;
    clearTimeout(timer.current);
    setStatus('idle');
    return () => {
      generation.current++;
      clearTimeout(timer.current);
    };
  }, [value]);

  async function copy() {
    if (!value) return;
    const request = ++generation.current;
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(value);
      if (request !== generation.current) return;
      setStatus('copied');
    } catch {
      if (request !== generation.current) return;
      setStatus('error');
    }
    timer.current = setTimeout(() => setStatus('idle'), 2000);
  }

  return { status, copy };
}
