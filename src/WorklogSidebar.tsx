import type { ReactNode } from 'react';
import { ChevronRight, Play } from 'lucide-react';
import { tr } from './i18n';
import type { Issue, Store, Timer, User } from './model';
import { Kind } from './uiPrimitives';
import { Stopwatch } from './Stopwatch';

export function WorklogSidebar({ timer, onTimerChange, onChooseTimer, onStopTimer, issues, user, offline, onShowIssues, onTaskSelect, onStartTimer, queryError, extra }: {
  timer: Store['timer'];
  onTimerChange: (timer?: Timer) => void;
  onChooseTimer: () => void;
  onStopTimer: () => void;
  issues: Issue[];
  user: User | null;
  offline: boolean;
  onShowIssues: () => void;
  onTaskSelect: (issue: Issue) => void;
  onStartTimer: (issue: Issue) => void;
  queryError: string;
  extra?: ReactNode;
}) {
  return (
            <aside>
              <Stopwatch
                timer={timer}
                change={onTimerChange}
                choose={onChooseTimer}
                finish={onStopTimer}
              />
              {extra}
              <section className="workspace-card tasks">
                <div className="between">
                  <h3>{tr('ticket:my')}</h3>
                  <button className="plain" onClick={onShowIssues}>
                    {tr('common:all')} <ChevronRight />
                  </button>
                </div>
                {issues.slice(0, 4).map((t) => (
                  <div key={t.key} className="task">
                    <Kind kind={t.kind} />
                    <button className="tasktext" onClick={() => onTaskSelect(t)}>
                      {(user || offline) && <small>{t.key}</small>}
                      {t.title}
                    </button>
                    <button
                      className="icon"
                      aria-label={tr('worklog:time') + ' ' + t.title}
                      title={tr('worklog:time')}
                      onClick={() => onStartTimer(t)}
                    >
                      <Play />
                    </button>
                  </div>
                ))}
                {!issues.length && <p className="muted">{queryError || tr('ticket:noOpen')}</p>}
              </section>
            </aside>
  );
}
