import { useRef, useState } from 'react';
import { Check, Download, Upload } from 'lucide-react';
import { tr } from './i18n';
import { day, fmt, type Log, type User } from './model';
import { z } from 'zod';

type ReviewPacket = { version: 1; site: string; submittedBy: string; period: { start: string; end: string }; exportedAt: string; entries: Pick<Log, 'key' | 'title' | 'start' | 'seconds' | 'note'>[] };
type ReviewDecision = { packet: ReviewPacket; reviewedBy: string; reviewedAt: string; decision: 'approved' | 'changes'; note: string };
const packetSchema = z.object({ version: z.literal(1), site: z.string(), submittedBy: z.string(), period: z.object({ start: z.string(), end: z.string() }), exportedAt: z.string(), entries: z.array(z.object({ key: z.string(), title: z.string(), start: z.number().int().safe(), seconds: z.number().int().safe().min(60), note: z.string() })).max(5000) });
const decisionSchema = z.object({ packet: packetSchema, reviewedBy: z.string(), reviewedAt: z.string(), decision: z.enum(['approved', 'changes']), note: z.string() });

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
      const raw: unknown = JSON.parse(await file.text());
      const decisionResult = decisionSchema.safeParse(raw);
      const packetResult = packetSchema.safeParse(raw);
      const previous = decisionResult.success ? decisionResult.data : null;
      const candidate = previous?.packet ?? (packetResult.success ? packetResult.data : null);
      if (!candidate) throw new Error();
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
