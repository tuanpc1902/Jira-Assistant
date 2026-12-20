import { useEffect, useMemo, useState } from 'react';
import type { Issue, Log } from './model';
import './report-features.css';

export type ReportBreakdown = 'project' | 'type' | 'label' | 'status';
export type ReportColumn = 'date' | 'issue' | 'summary' | 'duration' | 'note' | 'status';
export type WorkdayTargets = { weeklyHours: number; dailyHours: Record<number, number> };
export type ReportPreset = { id: string; name: string; filters: Record<string, string>; columns: ReportColumn[] };
export type ReportIssueMetadata = Issue & { project?: string; labels?: string[] };

const targetStorage = 'ja-report-workday-targets';
const presetStorage = 'ja-report-presets';
const defaultTargets: WorkdayTargets = { weeklyHours: 40, dailyHours: { 1: 8, 2: 8, 3: 8, 4: 8, 5: 8, 6: 0, 0: 0 } };
const availableColumns: ReportColumn[] = ['date', 'issue', 'summary', 'duration', 'note', 'status'];
const labels: Record<string, Record<string, string>> = {
  vi: { title: 'Thiết lập báo cáo', workday: 'Mục tiêu thời gian', week: 'Mục tiêu tuần (giờ)', day: 'Mục tiêu theo thứ (giờ)', presets: 'Báo cáo đã lưu', presetName: 'Tên báo cáo', save: 'Lưu cấu hình hiện tại', remove: 'Xóa', columns: 'Cột hiển thị', breakdown: 'Phân bổ thời gian', project: 'Dự án', type: 'Loại', label: 'Nhãn', status: 'Trạng thái', issue: 'Ticket', noData: 'Không có dữ liệu cho nhóm này', nameRequired: 'Nhập tên báo cáo', monday: 'Thứ 2', tuesday: 'Thứ 3', wednesday: 'Thứ 4', thursday: 'Thứ 5', friday: 'Thứ 6', saturday: 'Thứ 7', sunday: 'Chủ nhật', date: 'Ngày', summary: 'Tiêu đề', duration: 'Thời lượng', note: 'Ghi chú' },
  en: { title: 'Report settings', workday: 'Time targets', week: 'Weekly target (hours)', day: 'Daily targets (hours)', presets: 'Saved reports', presetName: 'Report name', save: 'Save current setup', remove: 'Delete', columns: 'Visible columns', breakdown: 'Time breakdown', project: 'Project', type: 'Type', label: 'Label', status: 'Status', issue: 'Issue', noData: 'No data for this grouping', nameRequired: 'Enter a report name', monday: 'Monday', tuesday: 'Tuesday', wednesday: 'Wednesday', thursday: 'Thursday', friday: 'Friday', saturday: 'Saturday', sunday: 'Sunday', date: 'Date', summary: 'Summary', duration: 'Duration', note: 'Note' },
};
const weekdays = [1, 2, 3, 4, 5, 6, 0] as const;
const weekdayNames: Record<number, keyof typeof labels.en> = { 1: 'monday', 2: 'tuesday', 3: 'wednesday', 4: 'thursday', 5: 'friday', 6: 'saturday', 0: 'sunday' };
const fallbackTargets = (): WorkdayTargets => structuredClone(defaultTargets);

function readValue<T>(key: string, fallback: T): T {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback; }
  catch { return fallback; }
}

export function loadWorkdayTargets(): WorkdayTargets {
  const saved = readValue<Partial<WorkdayTargets>>(targetStorage, {});
  return { weeklyHours: Number.isFinite(saved.weeklyHours) ? Math.max(0, saved.weeklyHours!) : 40, dailyHours: { ...defaultTargets.dailyHours, ...saved.dailyHours } };
}

export function saveWorkdayTargets(targets: WorkdayTargets) {
  localStorage.setItem(targetStorage, JSON.stringify(targets));
}

export function getDailyTargetSeconds(targets: WorkdayTargets, date: string) {
  const weekday = new Date(`${date}T00:00:00`).getDay();
  return Math.max(0, targets.dailyHours[weekday] ?? 0) * 3600;
}

export function getWeeklyTargetSeconds(targets: WorkdayTargets) {
  return Math.max(0, targets.weeklyHours) * 3600;
}

export function loadReportPresets(): ReportPreset[] {
  const saved = readValue<ReportPreset[]>(presetStorage, []);
  return Array.isArray(saved) ? saved.filter((preset) => preset && typeof preset.id === 'string' && typeof preset.name === 'string' && Array.isArray(preset.columns)) : [];
}

export function saveReportPresets(presets: ReportPreset[]) {
  localStorage.setItem(presetStorage, JSON.stringify(presets));
}

export function getReportBreakdown(logs: Log[], issues: ReportIssueMetadata[], group: ReportBreakdown) {
  const issueByKey = new Map(issues.map((issue) => [issue.key, issue]));
  const totals = new Map<string, { name: string; seconds: number; worklogs: number; issues: Set<string> }>();
  for (const log of logs) {
    const issue = issueByKey.get(log.key);
    const names = group === 'project' ? [issue?.project || log.key.split('-')[0] || '-']
      : group === 'type' ? [issue?.kind || '-']
        : group === 'status' ? [issue?.status || '-']
          : (issue?.labels?.length ? issue.labels : ['-']);
    for (const name of names) {
      const row = totals.get(name) || { name, seconds: 0, worklogs: 0, issues: new Set<string>() };
      row.seconds += log.seconds;
      row.worklogs += 1;
      row.issues.add(log.key);
      totals.set(name, row);
    }
  }
  return [...totals.values()].map(({ issues: issueKeys, ...row }) => ({ ...row, issues: issueKeys.size })).sort((a, b) => b.seconds - a.seconds);
}

export type ReportFeaturesProps = {
  filters: Record<string, string>;
  columns: ReportColumn[];
  onApplyPreset: (preset: ReportPreset) => void;
  onChangeColumns: (columns: ReportColumn[]) => void;
  onTargetsChange?: (targets: WorkdayTargets) => void;
  locale?: 'vi' | 'en';
};

export function ReportFeatures({ filters, columns, onApplyPreset, onChangeColumns, onTargetsChange, locale = 'vi' }: ReportFeaturesProps) {
  const copy = labels[locale];
  const [targets, setTargets] = useState(loadWorkdayTargets);
  const [presets, setPresets] = useState(loadReportPresets);
  const [presetName, setPresetName] = useState('');
  useEffect(() => saveWorkdayTargets(targets), [targets]);
  useEffect(() => onTargetsChange?.(targets), [targets, onTargetsChange]);
  useEffect(() => saveReportPresets(presets), [presets]);

  function saveCurrentPreset() {
    const name = presetName.trim();
    if (!name) return;
    const preset = { id: globalThis.crypto?.randomUUID?.() || `${Date.now()}`, name, filters: { ...filters }, columns: [...columns] };
    setPresets((current) => [...current.filter((item) => item.name.toLowerCase() !== name.toLowerCase()), preset]);
    setPresetName('');
  }

  return <section className="report-feature-grid">
    <section className="workspace-card report-feature-card">
      <h2>{copy.title}</h2>
      <h3>{copy.workday}</h3>
      <label>{copy.week}<input type="number" min="0" max="168" step="0.5" value={targets.weeklyHours} onChange={(event) => setTargets((value) => ({ ...value, weeklyHours: Math.max(0, Number(event.target.value) || 0) }))} /></label>
      <div className="report-feature-days">{weekdays.map((weekday) => <label key={weekday}>{copy[weekdayNames[weekday]]}<input type="number" min="0" max="24" step="0.5" value={targets.dailyHours[weekday] ?? 0} onChange={(event) => setTargets((value) => ({ ...value, dailyHours: { ...value.dailyHours, [weekday]: Math.max(0, Math.min(24, Number(event.target.value) || 0)) } }))} /></label>)}</div>
    </section>
    <section className="workspace-card report-feature-card">
      <h2>{copy.presets}</h2>
      <div className="report-feature-save"><input aria-label={copy.presetName} placeholder={copy.presetName} value={presetName} onChange={(event) => setPresetName(event.target.value)} /><button type="button" onClick={saveCurrentPreset} disabled={!presetName.trim()}>{copy.save}</button></div>
      {presets.map((preset) => <div className="report-feature-preset" key={preset.id}><button type="button" onClick={() => onApplyPreset(preset)}>{preset.name}</button><button type="button" aria-label={`${copy.remove} ${preset.name}`} onClick={() => setPresets((current) => current.filter((item) => item.id !== preset.id))}>{copy.remove}</button></div>)}
      <h3>{copy.columns}</h3><div className="report-feature-columns">{availableColumns.map((column) => <label key={column}><input type="checkbox" checked={columns.includes(column)} onChange={(event) => onChangeColumns(event.target.checked ? [...columns, column] : columns.filter((item) => item !== column))} />{copy[column]}</label>)}</div>
    </section>
  </section>;
}

export function ReportBreakdownPanel({ logs, issues, locale = 'vi' }: {
  logs: Log[];
  issues: ReportIssueMetadata[];
  locale?: 'vi' | 'en';
}) {
  const copy = labels[locale];
  const [group, setGroup] = useState<ReportBreakdown>('project');
  const summary = useMemo(() => getReportBreakdown(logs.filter((log) => log.synced), issues, group), [logs, issues, group]);
  return <section className="workspace-card report-feature-card report-feature-breakdown">
      <div className="report-feature-heading"><h2>{copy.breakdown}</h2><select aria-label={copy.breakdown} value={group} onChange={(event) => setGroup(event.target.value as ReportBreakdown)}>{(['project', 'type', 'label', 'status'] as const).map((value) => <option key={value} value={value}>{copy[value]}</option>)}</select></div>
      {summary.length ? <div className="report-feature-table-wrap"><table><thead><tr><th>{copy[group]}</th><th>{copy.duration}</th><th>{copy.issue}</th></tr></thead><tbody>{summary.map((row) => <tr key={row.name}><td>{row.name}</td><td>{Math.floor(row.seconds / 3600)}h {Math.round(row.seconds % 3600 / 60)}m</td><td>{row.issues}</td></tr>)}</tbody></table></div> : <p className="muted">{copy.noData}</p>}
  </section>;
}
