import { useRef, useState } from 'react';
import { Check, Download, Upload } from 'lucide-react';
import { tr } from './i18n';
import { day, fmt, type Log, type User } from './model';

type ReviewPacket = { version: 1; site: string; submittedBy: string; period: { start: string; end: string }; exportedAt: string; entries: Pick<Log, 'key' | 'title' | 'start' | 'seconds' | 'note'>[] };
type ReviewDecision = { packet: ReviewPacket; reviewedBy: string; reviewedAt: string; decision: 'approved' | 'changes'; note: string };

function download(name: string, data: unknown) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

export function TimesheetReview({ user, start, end, logs }: { user: User | null; start: string; end: string; logs: Log[] }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [packet, setPacket] = useState<ReviewPacket | null>(null);
  const [priorDecision, setPriorDecision] = useState<ReviewDecision | null>(null);
  const [reviewer, setReviewer] = useState('');
  const [decision, setDecision] = useState<'approved' | 'changes'>('approved');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const submitted: ReviewPacket = {
    version: 1,
    site: user?.site || 'local CSV',
    submittedBy: user?.name || 'Local user',
    period: { start, end },
    exportedAt: new Date().toISOString(),
    entries: logs.filter((entry) => entry.synced).map(({ key, title, start: timestamp, seconds, note: description }) => ({ key, title, start: timestamp, seconds, note: description })),
  };

  async function load(file?: File) {
    if (!file) return;
    setLoading(true);
    setError('');
    try {
      const imported = JSON.parse(await file.text()) as ReviewPacket | ReviewDecision;
      const candidate = 'packet' in imported ? imported.packet : imported;
      if (candidate.version !== 1 || !Array.isArray(candidate.entries) || candidate.entries.length > 5000 || typeof candidate.submittedBy !== 'string' || !candidate.period?.start || !candidate.period?.end || candidate.entries.some((entry) => typeof entry.key !== 'string' || typeof entry.title !== 'string' || typeof entry.note !== 'string' || !Number.isSafeInteger(entry.start) || !Number.isSafeInteger(entry.seconds) || entry.seconds < 60)) throw new Error();
      const previous = 'packet' in imported ? imported : null;
      if (typeof candidate.site !== 'string' || typeof candidate.period.start !== 'string' || typeof candidate.period.end !== 'string') throw new Error();
      if (previous && (typeof previous.reviewedBy !== 'string' || typeof previous.note !== 'string' || !['approved', 'changes'].includes(previous.decision))) throw new Error();
      setPacket(candidate);
      setPriorDecision(previous);
      setReviewer(previous?.reviewedBy ?? '');
      setDecision(previous?.decision ?? 'approved');
      setNote(previous?.note ?? '');
    } catch {
      setError(tr('timesheetReview:invalid'));
    } finally {
      setLoading(false);
    }
  }

  function exportReview() {
    if (!packet || !reviewer.trim()) return;
    const result: ReviewDecision = { packet, reviewedBy: reviewer.trim(), reviewedAt: new Date().toISOString(), decision, note: note.trim() };
    download(`review-${packet.period.start}-${packet.period.end}.json`, result);
  }

  return <section className="workspace-card report-section timesheet-review">
    <h2>{tr('timesheetReview:title')}</h2>
    <p className="muted">{tr('timesheetReview:description')}</p>
    <div className="row review-actions">
      <button onClick={() => download(`timesheet-${start}-${end}.json`, submitted)} disabled={!submitted.entries.length}><Download />{tr('timesheetReview:export')}</button>
      <button type="button" className="button button-secondary" disabled={loading} onClick={() => fileInput.current?.click()}><Upload aria-hidden="true" />{tr('timesheetReview:import')}</button>
      <input ref={fileInput} hidden type="file" accept="application/json,.json" onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        void load(file);
      }} />
    </div>
    {error && <p className="warn" role="alert">{error}</p>}
    {packet && <div className="review-packet">
      <div className="between"><strong>{packet.submittedBy} · {packet.site}</strong><span>{packet.period.start} – {packet.period.end}</span></div>
      {priorDecision && <p className="report-sprint-active">{tr('timesheetReview:previousDecision')}: {tr(`timesheetReview:${priorDecision.decision}`)} · {priorDecision.reviewedBy}</p>}
      <p>{packet.entries.length} {tr('timesheetReview:entries')} · {fmt(packet.entries.reduce((sum, entry) => sum + entry.seconds, 0))}</p>
      <div className="scroll"><table><thead><tr><th>{tr('calendar:day')}</th><th>{tr('ticket:issues')}</th><th>{tr('ticket:summary')}</th><th>{tr('worklog:duration')}</th><th>{tr('worklog:note')}</th></tr></thead><tbody>{packet.entries.map((entry, index) => <tr key={`${entry.key}-${entry.start}-${index}`}><td>{day(entry.start)}</td><td>{entry.key}</td><td>{entry.title}</td><td>{fmt(entry.seconds)}</td><td>{entry.note || '-'}</td></tr>)}</tbody></table></div>
      <div className="review-result">
        <label>{tr('timesheetReview:reviewer')}<input value={reviewer} onChange={(event) => setReviewer(event.target.value)} /></label>
        <label>{tr('timesheetReview:decision')}<select value={decision} onChange={(event) => setDecision(event.target.value as 'approved' | 'changes')}><option value="approved">{tr('timesheetReview:approved')}</option><option value="changes">{tr('timesheetReview:changes')}</option></select></label>
        <label>{tr('timesheetReview:note')}<textarea value={note} onChange={(event) => setNote(event.target.value)} /></label>
        <button className="button button-primary" disabled={loading || !reviewer.trim()} onClick={exportReview}><Check />{tr('timesheetReview:exportDecision')}</button>
      </div>
    </div>}
  </section>;
}
