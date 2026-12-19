import type { ReactNode } from 'react';
import type { Field } from '../shared/tickets';
import { day, clock } from './model';

export function initial(f: Field, v = '') {
  if (f.kind !== 'datetime' || !v) return v;
  const t = Date.parse(v);
  return Number.isFinite(t) ? day(t) + 'T' + clock(t) : '';
}

export function JiraContent({ value }: { value: unknown }) {
  const render = (node: any, key: string): ReactNode => {
    if (node == null || typeof node === 'boolean') return null;
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map((item, index) => render(item, `${key}-${index}`));
    if (node.type === 'text') {
      let child: ReactNode = node.text || '';
      for (const mark of node.marks || []) {
        if (mark.type === 'strong') child = <strong key={key}>{child}</strong>;
        else if (mark.type === 'em') child = <em key={key}>{child}</em>;
        else if (mark.type === 'strike') child = <s key={key}>{child}</s>;
        else if (mark.type === 'underline') child = <u key={key}>{child}</u>;
        else if (mark.type === 'code') child = <code key={key}>{child}</code>;
        else if (mark.type === 'link') {
          const href = String(mark.attrs?.href || '');
          if (/^https?:\/\//i.test(href)) child = <a key={key} href={href} target="_blank" rel="noreferrer">{child}</a>;
        }
      }
      return child;
    }
    const children = (node.content || []).map((item: unknown, index: number) => render(item, `${key}-${index}`));
    const Tag = ({ paragraph: 'p', heading: `h${Math.min(6, Math.max(1, Number(node.attrs?.level) || 3))}`, bulletList: 'ul', orderedList: 'ol', listItem: 'li', blockquote: 'blockquote', codeBlock: 'pre', panel: 'aside', table: 'table', tableRow: 'tr', tableCell: 'td', tableHeader: 'th' } as Record<string, any>)[node.type];
    if (node.type === 'hardBreak') return <br key={key} />;
    if (node.type === 'rule') return <hr key={key} />;
    if (node.type === 'mention') return <span key={key} className="jira-mention">{node.attrs?.text || node.attrs?.user?.displayName || ''}</span>;
    if (node.type === 'inlineCard' || node.type === 'blockCard') {
      const href = String(node.attrs?.url || '');
      return /^https?:\/\//i.test(href) ? <a key={key} href={href} target="_blank" rel="noreferrer">{href}</a> : null;
    }
    return Tag ? <Tag key={key}>{children}</Tag> : <span key={key}>{children}</span>;
  };
  if (typeof value === 'string') return <div className="jira-content">{value}</div>;
  return <div className="jira-content">{render(value, 'jira')}</div>;
}
export function FieldInput({
  field: f,
  value,
  change,
}: {
  field: Field;
  value: string;
  change: (v: string) => void;
}) {
  return (
    <label>
      {f.name}
      {f.required ? ' *' : ''}
      {f.kind === 'option' ? (
        <select required={f.required} value={value} onChange={(e) => change(e.target.value)}>
          <option value="">-</option>
          {f.options?.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      ) : f.kind === 'textarea' ? (
        <textarea required={f.required} maxLength={1000} value={value} onChange={(e) => change(e.target.value)} />
      ) : (
        <input
          required={f.required}
          type={f.kind === 'datetime' ? 'datetime-local' : f.kind === 'string' ? 'text' : f.kind}
          step={f.kind === 'number' ? 'any' : undefined}
          value={value}
          onChange={(e) => change(e.target.value)}
        />
      )}
    </label>
  );
}
