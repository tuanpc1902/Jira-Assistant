import { useEffect, useState } from "react";
import { api, errorText } from "./model";
import { tr } from "./i18n";
import type { Field } from "../shared/tickets";
import { TicketSearchInput } from "./IssuePicker";
import { X } from "lucide-react";

export function TicketUserInput({
  field,
  value,
  change,
  scope,
}: {
  field: Field;
  value: string;
  change: (value: string) => void;
  scope?: string;
}) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{
    query: string;
    users: { id: string; name: string }[];
    error?: string;
  } | null>(null);
  useEffect(() => {
    if (!scope || !field.issueKey || query.trim().length < 2) return;
    let active = true;
    const timer = setTimeout(() => {
      api<{ users: { id: string; name: string }[] }>("ticket", {
        scope,
        key: field.issueKey,
        action: "users",
        field: field.id,
        query: query.trim(),
      })
        .then(({ users }) => {
          if (active) setResult({ query, users });
        })
        .catch((reason) => {
          if (active) setResult({ query, users: [], error: errorText(reason) });
        });
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, scope, field.id, field.issueKey]);
  const current = result?.query === query ? result : null;
  const choices =
    current?.users ||
    (field.options || []).filter((option) =>
      option.name.toLowerCase().includes(query.toLowerCase()),
    );
  return (
    <div className="ticket-user-input">
      {value && (
        <div className="ticket-user-current">
          <span>{field.options?.find((option) => option.id === value)?.name || value}</span>
          {!field.required && (
            <button
              type="button"
              className="icon"
              aria-label={tr("ticket:clearValue")}
              title={tr("ticket:clearValue")}
              onClick={() => change("")}
            >
              <X aria-hidden="true" />
            </button>
          )}
        </div>
      )}
      <TicketSearchInput
        value={query}
        onChange={setQuery}
        labelText={field.name}
        help={current?.error || tr("ticket:userSearchHint")}
        suggestions={choices
          .slice(0, 6)
          .map((option) => ({ key: option.id, title: option.name }))}
        onSelect={(id) => change(id)}
      />
    </div>
  );
}
