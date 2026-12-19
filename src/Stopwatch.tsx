import { useEffect, useState } from 'react';
import { ChevronDown, Pause, Play, RotateCcw, Square, Timer as TimerIcon } from 'lucide-react';
import { tr } from './i18n';
import { label, pad, type Store, type Timer } from './model';

export function timePassed(t: Timer) {
  return t.elapsed + (t.running ? Math.max(0, Date.now() - t.running) : 0);
}
export function Stopwatch({
  timer,
  change,
  choose,
  finish,
}: {
  timer: Store['timer'];
  change: (t?: Timer) => void;
  choose: () => void;
  finish: () => void;
}) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!timer?.running) return;
    const id = setInterval(() => tick((x) => x + 1), 500);
    return () => clearInterval(id);
  }, [timer]);
  const elapsed = timer ? Math.floor(timePassed(timer) / 1000) : 0;
  const text =
    pad(Math.floor(elapsed / 3600)) + ':' + pad(Math.floor(elapsed / 60) % 60) + ':' + pad(elapsed % 60);
  return (
    <section className="stopwatch">
      <div className="between">
        <h3>
          <TimerIcon />
          {tr('timer:title')}
        </h3>
        {timer && (
          <button
            className="glass icon"
            aria-label={tr('timer:cancel')}
            title={tr('timer:cancel')}
            onClick={() => {
              if (confirm(tr('timer:confirm'))) change();
            }}
          >
            <RotateCcw />
          </button>
        )}
      </div>
      <div className="between timerbody">
        <b>{text}</b>
        <div className="row">
          {timer && (
            <button
              className="stop"
              title={tr('timer:finish')}
              aria-label={tr('timer:finish')}
              onClick={finish}
            >
              <Square fill="currentColor" />
            </button>
          )}
          <button
            className="play"
            aria-label={timer?.running ? tr('timer:pause') : tr('worklog:start')}
            title={timer?.running ? tr('timer:pause') : tr('worklog:start')}
            onClick={() =>
              timer
                ? change({
                    ...timer,
                    elapsed: timePassed(timer),
                    running: timer.running ? 0 : Date.now(),
                  })
                : choose()
            }
          >
            {timer?.running ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </button>
        </div>
      </div>
      <button className="timerselect" onClick={choose} disabled={!!timer}>
        <span>
          {timer ? [label(timer.key), timer.title].filter(Boolean).join(' · ') : tr('timer:select')}
        </span>
        {!timer && <ChevronDown className="dropdown-chevron" aria-hidden="true" />}
      </button>
    </section>
  );
}
