import { CopyableCode, CopyablePre } from './CopyableText';
import { useState } from "react";
import { TicketUserInput } from "./TicketUserInput";
import type { ReactNode } from "react";
import type { Field } from "../shared/tickets";
import { dateNodeText } from "../shared/jira";
import { tr } from "./i18n";
import { day, clock } from "./model";

export function initial(f: Field, v = "") {
  if (f.kind !== "datetime" || !v) return v;
  const t = Date.parse(v);
  return Number.isFinite(t) ? day(t) + "T" + clock(t) : "";
}

export function JiraContent({ value }: { value: unknown }) {
  const render = (node: any, key: string): ReactNode => {
    if (node == null || typeof node === "boolean") return null;
    if (typeof node === "string" || typeof node === "number")
      return String(node);
    if (Array.isArray(node))
      return node.map((item, index) => render(item, `${key}-${index}`));
    if (node.type === "text") {
      let child: ReactNode = node.text || "";
      for (const mark of node.marks || []) {
        if (mark.type === "strong") child = <strong key={key}>{child}</strong>;
        else if (mark.type === "em") child = <em key={key}>{child}</em>;
        else if (mark.type === "strike") child = <s key={key}>{child}</s>;
        else if (mark.type === "underline") child = <u key={key}>{child}</u>;
        else if (mark.type === "code") child = <CopyableCode key={key} text={String(node.text || "")}>{child}</CopyableCode>;
        else if (mark.type === "link") {
          const href = String(mark.attrs?.href || "");
          if (/^https?:\/\//i.test(href))
            child = (
              <a key={key} href={href} target="_blank" rel="noreferrer">
                {child}
              </a>
            );
        }
      }
      return child;
    }
    if (node.type === "codeBlock") return <CopyablePre key={key} text={(node.content || []).map((item: { text?: string }) => item.text || '').join('')} />;
    const children = (node.content || []).map((item: unknown, index: number) =>
      render(item, `${key}-${index}`),
    );
    const Tag = (
      {
        paragraph: "p",
        heading: `h${Math.min(6, Math.max(1, Number(node.attrs?.level) || 3))}`,
        bulletList: "ul",
        orderedList: "ol",
        listItem: "li",
        blockquote: "blockquote",
        codeBlock: "pre",
        panel: "aside",
        table: "table",
        tableRow: "tr",
        tableCell: "td",
        tableHeader: "th",
        decisionList: "ul",
        decisionItem: "li",
        mediaSingle: "p",
        mediaGroup: "p",
      } as Record<string, any>
    )[node.type];
    if (node.type === "taskList") return <ul key={key} className="jira-tasks">{children}</ul>;
    if (node.type === "taskItem") {
      const done = node.attrs?.state === "DONE";
      return (
        <li key={key}>
          <input type="checkbox" checked={done} disabled readOnly aria-label={tr(done ? "ticket:taskDone" : "ticket:taskOpen")} />
          <span>{children}</span>
        </li>
      );
    }
    if (node.type === "expand" || node.type === "nestedExpand")
      return (
        <section key={key} className="jira-expand">
          {node.attrs?.title && <strong>{node.attrs.title}</strong>}
          {children}
        </section>
      );
    if (node.type === "status") return <span key={key} className="jira-status">{node.attrs?.text || ""}</span>;
    if (node.type === "emoji") return node.attrs?.text || node.attrs?.shortName || "";
    if (node.type === "date") return dateNodeText(node);
    if (node.type === "media" || node.type === "mediaInline")
      return <span key={key} className="jira-media">{tr("ticket:attachmentInJira")}{node.attrs?.alt ? `: ${node.attrs.alt}` : ""}</span>;
    if (node.type === "hardBreak") return <br key={key} />;
    if (node.type === "rule") return <hr key={key} />;
    if (node.type === "mention")
      return (
        <span key={key} className="jira-mention">
          {node.attrs?.text || node.attrs?.user?.displayName || ""}
        </span>
      );
    if (node.type === "inlineCard" || node.type === "blockCard") {
      const href = String(node.attrs?.url || "");
      return /^https?:\/\//i.test(href) ? (
        <a key={key} href={href} target="_blank" rel="noreferrer">
          {href}
        </a>
      ) : null;
    }
    return Tag ? (
      <Tag key={key}>{children}</Tag>
    ) : (
      <span key={key}>{children}</span>
    );
  };
  if (typeof value === "string")
    return <div className="jira-content">{value}</div>;
  return <div className="jira-content">{render(value, "jira")}</div>;
}
export function FieldInput({
  field: f,
  value,
  change,
  scope,
}: {
  scope?: string;
  field: Field;
  value: string;
  change: (v: string) => void;
}) {
  if (f.kind === "user")
    return (
      <TicketUserInput field={f} value={value} change={change} scope={scope} />
    );
  if (f.kind === "multioption") {
    let selected: string[] = [];
    try {
      selected = value ? JSON.parse(value) : [];
    } catch {
      selected = [];
    }
    return (
      <fieldset className="ticket-choice-group">
        <legend className="ticket-field-label">{f.name}</legend>
        {f.options?.map((option) => (
          <label key={option.id} className="ticket-choice">
            <input
              type="checkbox"
              checked={selected.includes(option.id)}
              onChange={(event) =>
                change(
                  JSON.stringify(
                    event.target.checked
                      ? [...selected, option.id]
                      : selected.filter((id) => id !== option.id),
                  ),
                )
              }
            />
            <span>{option.name}</span>
          </label>
        ))}
      </fieldset>
    );
  }
  if (f.kind === "strings")
    return <StringListInput field={f} value={value} change={change} />;
  if (f.kind === "boolean")
    return (
      <label>
        <span className="ticket-field-label">{f.name}</span>
        <select
          required={f.required}
          value={value}
          onChange={(event) => change(event.target.value)}
        >
          <option value="">-</option>
          <option value="true">true</option>
          <option value="false">false</option>
        </select>
      </label>
    );
  if (f.kind === "json")
    return (
      <label>
        <span className="ticket-field-label">{f.name}</span>
        <small>{tr("ticket:structuredValue")}</small>
        <textarea
          required={f.required}
          spellCheck={false}
          value={value}
          onChange={(event) => {
            event.currentTarget.setCustomValidity("");
            try {
              if (event.target.value) JSON.parse(event.target.value);
            } catch {
              event.currentTarget.setCustomValidity(tr("ticket:invalidJson"));
            }
            change(event.target.value);
          }}
        />
      </label>
    );
  return (
    <label>
      <span className="ticket-field-label">{f.name}{f.required ? " *" : ""}</span>
      {f.kind === "option" ? (
        <select
          required={f.required}
          value={value}
          onChange={(e) => change(e.target.value)}
        >
          <option value="">-</option>
          {f.options?.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      ) : f.kind === "textarea" ? (
        <textarea
          required={f.required}
          maxLength={32000}
          value={value}
          onChange={(e) => change(e.target.value)}
        />
      ) : (
        <input
          required={f.required}
          type={
            f.kind === "datetime"
              ? "datetime-local"
              : f.kind === "string"
                ? "text"
                : f.kind
          }
          step={f.kind === "number" ? "any" : undefined}
          value={value}
          onChange={(e) => change(e.target.value)}
        />
      )}
    </label>
  );
}

function StringListInput({
  field,
  value,
  change,
}: {
  field: Field;
  value: string;
  change: (value: string) => void;
}) {
  const [input, setInput] = useState(() =>
    value ? JSON.parse(value).join(", ") : "",
  );
  return (
    <label>
      <span className="ticket-field-label">{field.name}</span>
      <small>{tr("ticket:stringListHint")}</small>
      <input
        value={input}
        required={field.required}
        onChange={(event) => {
          setInput(event.target.value);
          change(
            JSON.stringify(
              event.target.value
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean),
            ),
          );
        }}
      />
    </label>
  );
}
