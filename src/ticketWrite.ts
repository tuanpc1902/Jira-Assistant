import type { Field, Move } from "../shared/tickets";

export type TicketWriteAction = "fields" | "move" | "comment";
export type FieldUpdate = { field: Field; value: string };

/** Values Jira should receive for one write; datetime-local inputs become ISO strings. */
export function ticketWriteValues(
  action: TicketWriteAction,
  update: FieldUpdate | undefined,
  move: Move | undefined,
  form: Record<string, string>,
): Record<string, string> {
  const values: Record<string, string> = {};
  const fields =
    action === "fields" ? (update ? [update.field] : []) : action === "move" ? (move?.fields ?? []) : [];
  for (const field of fields) {
    const value = action === "fields" ? update!.value : form[field.id];
    if (action === "move" && !value) continue;
    values[field.id] = field.kind === "datetime" && value ? new Date(value).toISOString() : value;
  }
  return values;
}

/** True when a workflow move must not be sent yet. */
export function moveBlocked(input: {
  move: Move | undefined;
  isSelectedMove: boolean;
  needsFsComment: boolean;
  fsPosted: boolean;
}) {
  if (!input.move || input.move.unsupported.length) return true;
  return input.isSelectedMove && input.needsFsComment && !input.fsPosted;
}

/** Moves without required fields can be sent the moment they are picked. */
export const movesImmediately = (move?: Move) => !!move && !move.fields.length && !move.unsupported.length;
