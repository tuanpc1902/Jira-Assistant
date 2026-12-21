import { CopyableCode } from './CopyableText';
import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { tr } from './i18n';
import type { AssistantHistoryEntry } from './assistantConfig';

export function AssistantConfigHistory({
  entries, editingId, onEdit, onDelete,
}: {
  entries: AssistantHistoryEntry[];
  editingId: string;
  onEdit: (entry: AssistantHistoryEntry) => void;
  onDelete: (id: string) => void;
}) {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const visibleEntries = entries.filter((entry) => `${entry.suggestion.key} ${entry.input.issueKey} ${entry.input.issueSummary}`.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase()));
  return (
    <section className="assistant-config-history" aria-labelledby="assistant-history-title">
      <div className="assistant-history-heading">
        <div>
          <h2 id="assistant-history-title">{tr('assistant:historyTitle')}</h2>
          <small className="muted">{tr('assistant:historyHelp')}</small>
        </div>
        <span className="assistant-history-count">{entries.length}/50</span>
      </div>
      {entries.length > 0 && <label className="assistant-history-filter">{tr('assistant:filterHistory')}<input type="search" value={filter} onChange={(event) => setFilter(event.target.value)} /></label>}
      {!entries.length ? <p className="muted">{tr('assistant:historyEmpty')}</p> : (
        <div className="assistant-history-list">
          {visibleEntries.map((entry) => {
            const confirmDelete = confirmId === entry.id;
            return (
              <article className="assistant-history-item" key={entry.id}>
                <div className="assistant-history-content">
                  <div className="assistant-history-key">
                    <CopyableCode>{entry.suggestion.key}</CopyableCode>
                    <span>{tr(entry.input.kind === 'flag' ? 'assistant:featureFlag' : 'assistant:configuration')}</span>
                  </div>
                  <strong>{entry.input.issueKey ? `${entry.input.issueKey} · ` : ''}{entry.input.issueSummary || tr('assistant:manualProposal')}</strong>
                  {entry.decisionNote && <small>{tr('assistant:decisionNote')}: {entry.decisionNote}</small>}
                  <small className="muted">{new Date(entry.updatedAt).toLocaleString(document.documentElement.lang)}</small>
                </div>
                <div className="assistant-history-actions">
                  <button type="button" onClick={() => onEdit(entry)} aria-pressed={editingId === entry.id}>
                    <Pencil aria-hidden="true" />{tr('assistant:editHistory')}
                  </button>
                  {!confirmDelete ? (
                    <button type="button" className="assistant-delete-history" onClick={() => setConfirmId(entry.id)}>
                      <Trash2 aria-hidden="true" />{tr('assistant:deleteHistory')}
                    </button>
                  ) : (
                    <>
                      <button type="button" className="assistant-delete-history" onClick={() => { onDelete(entry.id); setConfirmId(null); }}>
                        {tr('assistant:confirmDelete')}
                      </button>
                      <button type="button" onClick={() => setConfirmId(null)}>{tr('common:cancel')}</button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
          {!visibleEntries.length && <p className="muted">{tr('assistant:historyNoMatch')}</p>}
        </div>
      )}
    </section>
  );
}
