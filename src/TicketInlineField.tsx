import { useLayoutEffect, useRef, useState } from "react";
import { tr } from "./i18n";
import type { Field } from "../shared/tickets";
import { ticketFieldDisplay } from "./ticketFieldDisplay";
import { JiraContent, FieldInput } from "./ticketFields";

export function TicketInlineField({
  field,
  value,
  disabled,
  onSave,
  hideLabel = false,
  scope,
}: {
  field: Field;
  value: string;
  disabled: boolean;
  hideLabel?: boolean;
  scope?: string;
  onSave: (field: Field, value: string) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const editor = useRef<HTMLFormElement>(null);
  const button = useRef<HTMLElement | null>(null);
  const submitting = useRef(false);
  const cancelled = useRef(false);
  const descriptionHeight = useRef(0);
  const displayed = ticketFieldDisplay(field, value);

  useLayoutEffect(() => {
    if (!editing) return;
    const control = editor.current?.querySelector<HTMLElement>("input, select, textarea");
    if (field.id === "description" && control instanceof HTMLTextAreaElement) {
      const minimum = Math.max(240, descriptionHeight.current);
      control.style.minHeight = `${minimum}px`;
      control.style.height = `${Math.max(minimum, Math.min(control.scrollHeight, Math.max(minimum, window.innerHeight * 0.65)))}px`;
    }
    control?.focus({ preventScroll: field.id === "description" });
  }, [editing, field.id]);

  async function commit(next = draft, restoreFocus = false) {
    if (submitting.current || cancelled.current || disabled) return;
    if (!editor.current?.reportValidity()) return;
    if (next === value) {
      setEditing(false);
      if (restoreFocus) requestAnimationFrame(() => button.current?.focus());
      return;
    }
    submitting.current = true;
    try {
      if (await onSave(field, next)) {
        setEditing(false);
        if (restoreFocus) requestAnimationFrame(() => button.current?.focus());
      }
    } finally {
      submitting.current = false;
    }
  }

  const richDescription = field.id === "description" && field.kind === "json";
  const ViewControl = richDescription ? "div" : "button";
  function openEditor() {
    if (disabled) return;
    if (field.id === "description") {
      descriptionHeight.current = button.current?.getBoundingClientRect().height || 0;
    }
    cancelled.current = false;
    setDraft(value);
    setEditing(true);
  }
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
            if (event.key === "Escape") {
              event.preventDefault();
              cancelled.current = true;
              setEditing(false);
              requestAnimationFrame(() => button.current?.focus());
            } else if (
              event.key === "Enter" &&
              field.kind !== "option" &&
              (!["textarea", "json", "multioption"].includes(field.kind) ||
                event.ctrlKey ||
                event.metaKey)
            ) {
              event.preventDefault();
              void commit(draft, true);
            }
          }}
        >
          <FieldInput
            scope={scope}
            field={field}
            value={draft}
            change={(next) => {
              setDraft(next);
              if (["option", "user", "boolean"].includes(field.kind))
                void commit(next, true);
            }}
          />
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
              ? {
                  role: "button",
                  tabIndex: disabled ? -1 : 0,
                  "aria-disabled": disabled,
                }
              : { type: "button" as const, disabled })}
            title={richDescription ? undefined : displayed}
            className="ticket-inline-value"
            aria-label={
              field.id === "description"
                ? field.name
                : field.name + " · " + (displayed || tr("ticket:emptyValue"))
            }
            onClick={(event) => {
              if (richDescription && (event.target as HTMLElement).closest("a"))
                return;
              openEditor();
            }}
            onKeyDown={(event) => {
              if (
                richDescription &&
                event.target === event.currentTarget &&
                ["Enter", " "].includes(event.key)
              ) {
                event.preventDefault();
                openEditor();
              }
            }}
          >
            {richDescription && value ? (
              <JiraContent value={JSON.parse(value)} />
            ) : (
              displayed || tr("ticket:emptyValue")
            )}
          </ViewControl>
        </>
      )}
    </div>
  );
}
