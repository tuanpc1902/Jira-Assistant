import { useLayoutEffect, useRef, useState } from "react";
import { Pencil } from "lucide-react";
import { tr } from "./i18n";
import type { Field } from "../shared/tickets";
import { ticketFieldDisplay } from "./ticketFieldDisplay";
import { JiraContent, FieldInput } from "./ticketFields";
import { descriptionPlainText, plainTextToAdf } from "./adfText";

/** Fields that are one pick from a short list: always a dropdown, saved the moment it changes. */
const directKinds = ["option", "boolean"];
/** Pickers that save on selection (not on blur), like Jira. */
const pickKinds = ["option", "user", "boolean"];
const pickerKinds = ["date", "datetime"];
const parsedValue = (stored: string): unknown => {
  try {
    return JSON.parse(stored);
  } catch {
    return stored;
  }
};

export function TicketInlineField({
  field,
  value,
  disabled,
  onSave,
  hideLabel = false,
  scope,
  jiraUrl,
}: {
  field: Field;
  value: string;
  disabled: boolean;
  hideLabel?: boolean;
  scope?: string;
  jiraUrl?: string;
  onSave: (field: Field, value: string) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const richDescription = field.id === "description" && field.kind === "json";
  // Formatted descriptions cannot be flattened to text without losing formatting.
  const plainDescription = richDescription ? descriptionPlainText(value) : null;
  const rich = richDescription && plainDescription === null;
  const editorField: Field = richDescription && !rich ? { ...field, kind: "textarea" } : field;
  const baseline = richDescription && !rich ? (plainDescription ?? "") : value;
  const [draft, setDraft] = useState(baseline);
  const editor = useRef<HTMLFormElement>(null);
  const button = useRef<HTMLElement | null>(null);
  const submitting = useRef(false);
  const cancelled = useRef(false);
  const typed = useRef(false);
  const descriptionHeight = useRef(0);
  const display = {
    locale: document.documentElement.lang,
    yes: tr("ticket:yes"),
    no: tr("ticket:no"),
  };
  const displayed = ticketFieldDisplay(field, value, display);

  useLayoutEffect(() => {
    if (!editing) return;
    const control = editor.current?.querySelector<HTMLElement>("input, select, textarea");
    if (field.id === "description" && control instanceof HTMLTextAreaElement) {
      const minimum = Math.max(240, descriptionHeight.current);
      control.style.minHeight = `${minimum}px`;
      control.style.height = `${Math.max(minimum, Math.min(control.scrollHeight, Math.max(minimum, window.innerHeight * 0.65)))}px`;
    }
    control?.focus({ preventScroll: field.id === "description" });
    if (control instanceof HTMLInputElement && pickerKinds.includes(field.kind)) {
      try {
        control.showPicker?.();
      } catch {
        // No user activation or unsupported: the typed input still works.
      }
    }
  }, [editing, field.id, field.kind]);

  async function save(next: string) {
    return onSave(field, richDescription && !rich ? plainTextToAdf(next) : next);
  }
  async function commit(next = draft, restoreFocus = false) {
    if (submitting.current || cancelled.current || disabled) return;
    if (!editor.current?.reportValidity()) return;
    if (next === baseline) {
      setEditing(false);
      if (restoreFocus) requestAnimationFrame(() => button.current?.focus());
      return;
    }
    submitting.current = true;
    try {
      if (await save(next)) {
        setEditing(false);
        if (restoreFocus) requestAnimationFrame(() => button.current?.focus());
      }
    } finally {
      submitting.current = false;
    }
  }

  if (directKinds.includes(field.kind)) {
    const choices =
      field.kind === "boolean"
        ? [
            { id: "true", name: tr("ticket:yes") },
            { id: "false", name: tr("ticket:no") },
          ]
        : (field.options ?? []);
    return (
      <div className="ticket-inline-field">
        <select
          className="ticket-inline-select"
          aria-label={field.name}
          disabled={disabled}
          required={field.required}
          value={value}
          onChange={(event) => void onSave(field, event.target.value)}
        >
          {(!field.required || !value) && <option value="">{tr("ticket:emptyValue")}</option>}
          {choices.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
      </div>
    );
  }

  const ViewControl = richDescription ? "div" : "button";
  function openEditor() {
    if (disabled || rich) return;
    if (field.id === "description") {
      descriptionHeight.current = button.current?.getBoundingClientRect().height || 0;
    }
    cancelled.current = false;
    typed.current = false;
    setDraft(baseline);
    setEditing(true);
  }
  const multiline = ["textarea", "json", "multioption"].includes(editorField.kind);
  return (
    <div
      className={
        "ticket-inline-field" +
        (field.id === "description" ? " ticket-inline-description" : "")
      }
    >
      {editing ? (
        <form
          className={
            "ticket-inline-editor" + (hideLabel ? " is-unlabelled" : "")
          }
          ref={editor}
          onSubmit={(event) => {
            event.preventDefault();
            void commit(draft, true);
          }}
          onBlur={(event) => {
            if (
              !event.currentTarget.contains(event.relatedTarget as Node | null)
            )
              void commit();
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (!["Escape", "Enter", "Tab"].includes(event.key)) typed.current = true;
            if (event.key === "Escape") {
              event.preventDefault();
              cancelled.current = true;
              setEditing(false);
              requestAnimationFrame(() => button.current?.focus());
            } else if (
              event.key === "Enter" &&
              editorField.kind !== "option" &&
              (!multiline || event.ctrlKey || event.metaKey)
            ) {
              event.preventDefault();
              void commit(draft, true);
            }
          }}
        >
          <FieldInput
            scope={scope}
            field={editorField}
            value={draft}
            change={(next) => {
              setDraft(next);
              // Picks save at once; a date chosen from the calendar (no typing) does too.
              if (
                pickKinds.includes(field.kind) ||
                (pickerKinds.includes(field.kind) && !typed.current && next)
              )
                void commit(next, true);
            }}
          />
          {multiline && <small className="ticket-inline-hint">{tr("ticket:editHint")}</small>}
        </form>
      ) : (
        <>
          {!hideLabel && (
            <span className="ticket-inline-label">
              {field.name}
              {field.required ? " *" : ""}
            </span>
          )}
          <ViewControl
            ref={(node: HTMLElement | null) => {
              button.current = node;
            }}
            {...(richDescription
              ? rich
                ? {}
                : {
                    role: "button",
                    tabIndex: disabled ? -1 : 0,
                    "aria-disabled": disabled,
                  }
              : { type: "button" as const, disabled })}
            title={richDescription ? undefined : displayed}
            className={"ticket-inline-value" + (rich ? " is-readonly" : "")}
            aria-label={
              field.id === "description"
                ? field.name
                : field.name + " · " + (displayed || tr("ticket:emptyValue"))
            }
            onClick={(event) => {
              if (richDescription && (event.target as HTMLElement).closest("a"))
                return;
              // Selecting text to copy it is not a request to edit.
              const selection = getSelection();
              if (richDescription && selection && !selection.isCollapsed && event.currentTarget.contains(selection.anchorNode))
                return;
              openEditor();
            }}
            onKeyDown={(event) => {
              if (
                richDescription &&
                !rich &&
                event.target === event.currentTarget &&
                ["Enter", " "].includes(event.key)
              ) {
                event.preventDefault();
                openEditor();
              }
            }}
          >
            {richDescription && value ? (
              <JiraContent value={parsedValue(value)} />
            ) : (
              displayed || <span className="ticket-inline-empty">{tr("ticket:emptyValue")}</span>
            )}
            {!rich && <Pencil className="ticket-inline-pencil" aria-hidden="true" />}
          </ViewControl>
          {rich && (
            <p className="ticket-inline-rich-note">
              {tr("ticket:descriptionRich")}
              {jiraUrl && (
                <>
                  {" "}
                  <a href={jiraUrl} target="_blank" rel="noreferrer">
                    {tr("ticket:editInJira")}
                  </a>
                </>
              )}
            </p>
          )}
        </>
      )}
    </div>
  );
}
