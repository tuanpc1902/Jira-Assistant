import { requireValue, text, type JiraConnection } from "./jira.ts";

export type Field = {
  id: string;
  name: string;
  kind:
    | "date"
    | "datetime"
    | "number"
    | "string"
    | "textarea"
    | "option"
    | "user"
    | "strings"
    | "multioption"
    | "boolean"
    | "json";
  schemaType?: string;
  issueKey?: string;
  required: boolean;
  options?: { id: string; name: string }[];
};
export type Move = {
  id: string;
  name: string;
  to: string;
  fields: Field[];
  unsupported: string[];
};
export type Comment = {
  id: string;
  author: string;
  created: string;
  body: unknown;
  visibility?: { type: "group" | "role"; value: string };
};
export type CommentPage = { comments: Comment[]; total: number };
export type Options = {
  fields: Field[];
  values: Record<string, string>;
  moves: Move[];
  comments: Comment[];
  totalComments: number;
  unavailable: string[];
};

function editable(meta: Record<string, any>, transition = false) {
  const fields: Field[] = [],
    unsupported: string[] = [];
  for (const [id, f] of Object.entries(meta)) {
    const kind = f.schema?.type;
    const options = f.allowedValues
      ?.filter?.((x: any) => x?.id || x?.accountId)
      .map((x: any) => ({
        id: String(x.accountId || x.id),
        name: x.displayName || x.name || x.value || String(x.id),
      }));
    const settable =
      f.operations?.includes("set") || (transition && !f.operations);
    const fieldKind: Field["kind"] =
      kind === "date" || kind === "datetime" || kind === "number"
        ? kind
        : kind === "user"
          ? "user"
          : kind === "boolean"
            ? "boolean"
            : kind === "array" && f.schema.items === "string"
              ? "strings"
              : kind === "array" && options?.length
                ? "multioption"
                : options?.length
                  ? "option"
                  : id === "description" || kind === "doc"
                    ? "json"
                    : kind === "string"
                      ? f.schema.custom?.endsWith(":textarea")
                        ? "textarea"
                        : "string"
                      : "json";
    const supported = settable && typeof kind === "string";
    if (supported)
      fields.push({
        id,
        name: f.name || id,
        kind: fieldKind,
        schemaType: kind,
        required: !!f.required && !(transition && f.hasDefaultValue),
        options,
      });
    else if (transition && f.required && !f.hasDefaultValue)
      unsupported.push(f.name || id);
  }
  return { fields, unsupported };
}
async function moves(s: JiraConnection, path: string): Promise<Move[]> {
  const data = await s.request(path + "/transitions?expand=transitions.fields");
  return data.transitions.map((m: any) => {
    const metadata = editable(m.fields || {}, true);
    return {
      id: String(m.id),
      name: m.name,
      to: m.to.name,
      ...metadata,
      fields: metadata.fields.map((field) => ({
        ...field,
        issueKey: path.split("/").at(-1),
      })),
    };
  });
}
/** Jira values are strings, numbers or objects; never let an object render as "[object Object]". */
function scalarValue(v: any): string {
  if (v == null) return "";
  if (typeof v !== "object") return String(v);
  return v.accountId != null ? String(v.accountId) : v.id != null ? String(v.id) : "";
}
function addOption(field: Field, id: string, name?: string) {
  if (field.options?.some((option) => option.id === id)) return;
  field.options = [...(field.options || []), { id, name: name || id }];
}
async function editFields(s: JiraConnection, path: string) {
  const meta = await s.request(path + "/editmeta");
  const { fields } = editable(meta.fields);
  const values: Record<string, string> = {};
  if (fields.length) {
    const { fields: current } = await s.request(
      path + "?fields=" + fields.map((f) => f.id).join(","),
    );
    for (const f of fields) {
      const v = current[f.id];
      f.issueKey = path.split("/").at(-1);
      if (
        f.kind === "strings" ||
        f.kind === "multioption" ||
        f.kind === "json"
      ) {
        const encoded =
          f.kind === "multioption"
            ? (v || []).map((item: any) => String(item.id))
            : v;
        values[f.id] = encoded == null ? "" : JSON.stringify(encoded);
      } else values[f.id] = scalarValue(v);
      // Keep the current choice selectable and readable even when Jira's allowed list omits it.
      if (f.kind === "user" && v?.accountId) addOption(f, v.accountId, v.displayName);
      if (f.kind === "option" && v?.id) addOption(f, String(v.id), v.value || v.name);
      if (f.kind === "multioption" && Array.isArray(current[f.id]))
        for (const item of current[f.id])
          if (item?.id) addOption(f, String(item.id), item.value || item.name);
    }
  }
  return { fields, values };
}
function encode(f: Field, v: unknown) {
  requireValue(
    typeof v === "string" && v.length <= 32000 && (!f.required || !!v.trim()),
    "errors:value",
  );
  if (!v) return null;
  if (f.kind === "user") return { accountId: v };
  if (f.kind === "boolean") {
    requireValue(v === "true" || v === "false", "errors:value");
    return v === "true";
  }
  if (["json", "strings", "multioption"].includes(f.kind)) {
    let parsed: any;
    try {
      parsed = JSON.parse(v);
    } catch {
      requireValue(false, "errors:value");
    }
    if (f.kind === "strings" || f.kind === "multioption") {
      requireValue(
        Array.isArray(parsed) &&
          parsed.every((item: unknown) => typeof item === "string") &&
          (!f.required || parsed.length > 0),
        "errors:value",
      );
      if (f.kind === "multioption") {
        requireValue(
          parsed.every((id: string) =>
            f.options?.some((option) => option.id === id),
          ),
          "errors:option",
        );
        return parsed.map((id: string) => ({ id }));
      }
    } else {
      requireValue(
        !f.required || (parsed != null && parsed !== ""),
        "errors:value",
      );
      requireValue(
        f.schemaType !== "array" || Array.isArray(parsed),
        "errors:value",
      );
      requireValue(
        !["doc", "object"].includes(f.schemaType || "") ||
          (!!parsed && typeof parsed === "object" && !Array.isArray(parsed)),
        "errors:value",
      );
    }
    return parsed;
  }
  if (f.kind === "option") {
    requireValue(
      f.options?.some((o) => o.id === v),
      "errors:option",
    );
    return { id: v };
  }
  if (f.kind === "date") {
    requireValue(
      /^\d{4}-\d\d-\d\d$/.test(v) &&
        Number.isFinite(Date.parse(v)) &&
        new Date(v).toISOString().slice(0, 10) === v,
      "errors:date",
    );
  }
  if (f.kind === "datetime") {
    requireValue(
      /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v) &&
        Number.isFinite(Date.parse(v)),
      "errors:dateTime",
    );
    return v.replace("Z", "+0000");
  }
  if (f.kind === "number") {
    requireValue(!!v.trim() && Number.isFinite(Number(v)), "errors:number");
    return Number(v);
  }
  return v;
}
export async function ticketAction(s: JiraConnection, b: any) {
  const { key, action } = b;
  requireValue(
    typeof key === "string" && /^[A-Z][A-Z0-9_]*-\d+$/.test(key),
    "errors:key",
  );
  const path = "/issue/" + key;
  if (action === "comments") {
    requireValue(
      Number.isSafeInteger(b.startAt) && b.startAt >= 0 && b.startAt <= 100000,
      "errors:comment",
    );
    return s
      .request(
        path + `/comment?orderBy=-created&maxResults=20&startAt=${b.startAt}`,
      )
      .then((r): CommentPage => ({
        comments: r.comments.map((c: any) => ({
          id: c.id,
          author: c.author?.displayName || "",
          created: c.created,
          body: c.body,
          visibility:
            c.visibility?.type && c.visibility?.value
              ? { type: c.visibility.type, value: c.visibility.value }
              : undefined,
        })),
        total: Number(r.total) || 0,
      }));
  }
  if (action === "options") {
    const unavailable: string[] = [];
    const partial = async <T>(fn: Promise<T>, name: string, fallback: T) => {
      try {
        return await fn;
      } catch {
        unavailable.push(name);
        return fallback;
      }
    };
    const [edit, transitions, comments] = await Promise.all([
      partial(editFields(s, path), "fields", { fields: [], values: {} }),
      partial(moves(s, path), "moves", []),
      partial(
        s
          .request(path + "/comment?orderBy=-created&maxResults=20")
          .then((r) => ({
            comments: r.comments.map((c: any) => ({
              id: c.id,
              author: c.author?.displayName || "",
              created: c.created,
              body: c.body,
              visibility:
                c.visibility?.type && c.visibility?.value
                  ? { type: c.visibility.type, value: c.visibility.value }
                  : undefined,
            })),
            total: Number(r.total) || 0,
          })),
        "comments",
        { comments: [], total: 0 },
      ),
    ]);
    return {
      ...edit,
      moves: transitions,
      comments: comments.comments,
      totalComments: comments.total,
      unavailable,
    } satisfies Options;
  }
  if (action === "users") {
    requireValue(
      typeof b.query === "string" &&
        b.query.length >= 2 &&
        b.query.length <= 255,
      "errors:value",
    );
    const editableFields = await editFields(s, path);
    const permitted = editableFields.fields.some((field) => field.id === b.field && field.kind === 'user');
    requireValue(permitted || (await moves(s, path)).some((move) => move.fields.some((field) => field.id === b.field && field.kind === 'user')), 'errors:field');
    const endpoint =
      b.field === "assignee"
        ? "/user/assignable/search?issueKey=" + encodeURIComponent(key) + "&"
        : "/user/search?";
    const users = await s.request(
      endpoint + "query=" + encodeURIComponent(b.query) + "&maxResults=20",
    );
    return {
      users: users
        .filter((user: any) => user.active !== false && user.accountId)
        .map((user: any) => ({
          id: user.accountId,
          name: user.displayName || user.accountId,
        })),
    };
  }
  if (action === "comment") {
    requireValue(
      typeof b.body === "string" && b.body.trim() && b.body.length <= 10000,
      "errors:comment",
    );
    requireValue(
      (b.visibilityType === "" ||
        b.visibilityType === "group" ||
        b.visibilityType === "role") &&
        (b.visibilityType === "" ||
          (typeof b.visibilityValue === "string" &&
            !!b.visibilityValue.trim() &&
            b.visibilityValue.length <= 255)),
      "errors:comment",
    );
    const content = b.body
      .trim()
      .split(/\r?\n/)
      .map((line: string) => ({
        type: "paragraph",
        content: line ? [{ type: "text", text: line }] : [],
      }));
    await s.request(path + "/comment", "POST", {
      body: { type: "doc", version: 1, content },
      ...(b.visibilityType
        ? {
            visibility: {
              type: b.visibilityType,
              value: b.visibilityValue.trim(),
            },
          }
        : {}),
    });
    return null;
  }
  requireValue(
    ["fields", "move"].includes(action) &&
      b.values &&
      typeof b.values === "object",
    "errors:unsupported",
  );
  let allowed: Field[];
  if (action === "move") {
    const move = (await moves(s, path)).find((m) => m.id === b.id);
    requireValue(move && !move.unsupported.length, "errors:transition");
    allowed = move.fields;
    requireValue(
      allowed.every((f) => !f.required || Object.hasOwn(b.values, f.id)),
      "errors:value",
    );
  } else {
    const current = await editFields(s, path);
    allowed = current.fields;
    requireValue(
      Object.keys(b.values).length &&
        Object.keys(b.values).every(
          (id) => current.values[id] === b.original?.[id],
        ),
      "errors:modified",
    );
  }
  const fields: Record<string, unknown> = {};
  for (const [id, value] of Object.entries(b.values)) {
    const field = allowed.find((f) => f.id === id);
    requireValue(field, "errors:field");
    fields[id] = encode(field, value);
  }
  if (action === "move")
    await s.request(path + "/transitions", "POST", {
      transition: { id: b.id },
      fields,
    });
  else await s.request(path, "PUT", { fields });
  return null;
}
