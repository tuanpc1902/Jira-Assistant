import { tr } from "./i18n";
import type { Field, Options } from "../shared/tickets";
import { TicketInlineField } from "./TicketInlineField";

export function TicketFieldsSection({
  options,
  busy,
  original,
  onSave,
}: {
  options: Options;
  busy: boolean;
  original: (field: Field) => string;
  onSave: (field: Field, value: string) => Promise<boolean>;
}) {
  return options.fields.length ? (
    <div className="ticket-inline-fields">
      {options.fields.map((field) => (
        <TicketInlineField
          key={field.id}
          field={{ ...field, required: field.required && !!original(field) }}
          value={original(field)}
          disabled={busy}
          onSave={onSave}
        />
      ))}
    </div>
  ) : (
    <p>{tr("ticket:noFields")}</p>
  );
}
