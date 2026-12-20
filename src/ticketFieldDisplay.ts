import type { Field } from "../shared/tickets";

function readable(value: unknown, depth = 0): string {
  if (value == null || depth > 3) return "";
  if (typeof value !== "object") return String(value);
  if (Array.isArray(value))
    return value
      .map((item) => readable(item, depth + 1))
      .filter(Boolean)
      .join(", ");
  const record = value as Record<string, unknown>;
  for (const key of ["displayName", "name", "value", "key", "title"]) {
    if (typeof record[key] === "string" || typeof record[key] === "number")
      return String(record[key]);
  }
  return Object.entries(record)
    .filter(
      ([key]) => !["self", "avatarUrls", "avatarUrl", "iconUrl"].includes(key),
    )
    .map(([key, item]) => {
      const content = readable(item, depth + 1);
      return content ? `${key}: ${content}` : "";
    })
    .filter(Boolean)
    .join(" · ");
}

export function ticketFieldDisplay(field: Field, value: string): string {
  if (["option", "user"].includes(field.kind)) {
    return field.options?.find((option) => option.id === value)?.name || value;
  }
  if (!value || !["json", "strings", "multioption"].includes(field.kind))
    return value;
  try {
    const parsed: unknown = JSON.parse(value);
    if (field.kind === "multioption" && Array.isArray(parsed)) {
      return parsed
        .map(
          (id) =>
            field.options?.find((option) => option.id === id)?.name ||
            String(id),
        )
        .join(", ");
    }
    return readable(parsed);
  } catch {
    return value;
  }
}
