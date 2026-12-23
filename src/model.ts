import { tr } from './i18n';
import { browserApi, isExtension } from './browserJira';
import { Problem } from '../shared/jira';
export type User = {
  name: string;
  id: string;
  scope: string;
  site: string;
  method: 'oauth' | 'token' | 'browser';
  avatarUrl?: string;
  timeZone?: string;
  locale?: string;
  currentIssue?: string;
};
export type Issue = {
  key: string;
  title: string;
  kind: string;
  status: string;
  category: string;
  project?: string;
  assigneeInfo?: { id: string; name: string; avatarUrl?: string };
  labels?: string[];
  updated?: string;
  due?: string;
  priority?: string;
  estimate?: number;
  spent?: number;
  remaining?: number;
};
export type Log = {
  id: string;
  key: string;
  title: string;
  seconds: number;
  start: number;
  note: string;
  synced: boolean;
  updated?: string;
  created?: string;
  rich?: boolean;
};
export type Timer = { key: string; title: string; start: number; elapsed: number; running: number };
export type Store = { logs: Log[]; timer?: Timer };
export const pad = (x: number) => String(x).padStart(2, '0');
export const day = (x: number) => {
  const d = new Date(x);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const local = (date: string, t = '00:00') => new Date(date + 'T' + t).getTime();
export const add = (date: string, n: number) => {
  const d = new Date(local(date));
  d.setDate(d.getDate() + n);
  return day(d.getTime());
};
export const monday = (date: string) => add(date, -((new Date(local(date)).getDay() + 6) % 7));
export const clock = (x: number) => {
  const d = new Date(x);
  return pad(d.getHours()) + ':' + pad(d.getMinutes());
};
export const dateVN = (date: string) => date.split('-').reverse().join('/');
export const short = (date: string) => dateVN(date).slice(0, 5);
export const weekdays = () => [
  tr('calendar:mon'),
  tr('calendar:tue'),
  tr('calendar:wed'),
  tr('calendar:thu'),
  tr('calendar:fri'),
  tr('calendar:sat'),
  tr('calendar:sun'),
];
export function fmt(sec: number) {
  const min = Math.round(Math.abs(sec) / 60),
    h = Math.floor(min / 60),
    m = min % 60;
  return (sec < 0 ? '-' : '') + (h ? h + 'h' + (m ? ' ' + m + 'm' : '') : m ? m + 'm' : '0h');
}
export function duration(str: string) {
  const v = str.trim().toLowerCase().replace(',', '.').replace(/\s+/g, '');
  let minutes = NaN;
  if (/^\d+(\.\d+)?h?$/.test(v)) minutes = parseFloat(v) * 60;
  else if (/^\d+m$/.test(v)) minutes = parseInt(v);
  else {
    const a = v.match(/^(\d+)(?:h|:)(\d{1,2})m?$/);
    if (a && +a[2] < 60) minutes = +a[1] * 60 + +a[2];
  }
  return Number.isFinite(minutes) && minutes >= 1 && minutes <= 1440 ? Math.round(minutes) * 60 : 0;
}
export const total = (logs: Log[]) => logs.reduce((n, r) => n + r.seconds, 0);
export const overlaps = (a: Log, b: Log) =>
  a.id !== b.id && a.start < b.start + b.seconds * 1000 && b.start < a.start + a.seconds * 1000;
export async function api<T>(route: string, payload: unknown = {}): Promise<T> {
  if (isExtension) return browserApi(route, payload) as Promise<T>;
  let res: Response, result: any;
  try {
    res = await fetch('/api/' + route, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    result = await res.json();
  } catch {
    // The local server stopped, or something else answered with a page instead of JSON.
    throw new Problem(0, 'errors:localServer');
  }
  if (!res.ok) throw new Problem(res.status, result.error || tr('errors:connection'));
  return result;
}
export const defaults = 'assignee = currentUser() AND statusCategory != Done ORDER BY updated DESC';
export const label = (key: string) => key;
export const errorText = (e: unknown) =>
  e instanceof Error
    ? e.message.startsWith('errors:')
      ? tr(e.message)
      : e.message
    : tr('errors:action');
