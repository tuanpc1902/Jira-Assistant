import { useState } from "react";
import { tr } from "./i18n";
import { api, type User } from "./model";
import { defaultWeek, type Member, type Plan } from "../shared/capacity";
import { MemberAvatar } from "./capacityUi";

const c = (key: string) => tr("capacity:" + key);
const member = (id: string, name: string, avatarUrl?: string): Member => ({
  id,
  name,
  avatarUrl,
  group: "",
  week: [...defaultWeek],
  exceptions: {},
});
const errorMessage = (error: unknown) =>
  error instanceof Error && error.message.startsWith("capacity:")
    ? tr(error.message)
    : error instanceof Error
      ? error.message
      : c("invalid");

export function CapacityRoster({
  plan,
  user,
  busy,
  blocked,
  onError,
  onNotice,
  onSave,
}: {
  plan: Plan;
  user: User | null;
  busy: boolean;
  blocked: boolean;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
  onSave: (plan: Plan) => boolean;
}) {
  const [groupQuery, setGroupQuery] = useState("");
  const [groups, setGroups] = useState<Array<{ id: string; name: string }>>([]);
  const [groupId, setGroupId] = useState("");
  const [groupName, setGroupName] = useState("");
  const [people, setPeople] = useState<
    Array<{ id: string; name: string; avatarUrl?: string }>
  >([]);
  const [importTeam, setImportTeam] = useState("");
  const [rosterBusy, setRosterBusy] = useState(false);
  async function searchGroups() {
    if (!user || !groupQuery.trim()) return;
    setRosterBusy(true);
    onError("");
    setPeople([]);
    try {
      const result = await api<{ groups: Array<{ id: string; name: string }> }>(
        "capacity",
        {
          scope: user.scope,
          action: "groupSearch",
          query: groupQuery,
        },
      );
      setGroups(result.groups);
      const first = result.groups[0];
      setGroupId(first?.id || "");
      setGroupName(first?.name || "");
      setImportTeam(first?.name || "");
    } catch (error) {
      onError(errorMessage(error));
    } finally {
      setRosterBusy(false);
    }
  }

  async function loadGroup() {
    if (!user || !groupId) return;
    setRosterBusy(true);
    onError("");
    try {
      const result = await api<{
        members: Array<{ id: string; name: string; avatarUrl?: string }>;
        total: number;
        truncated: boolean;
      }>("capacity", {
        scope: user.scope,
        action: "groupMembers",
        groupId,
      });
      setPeople(result.members);
      if (result.truncated) onNotice(c("rosterTruncated"));
    } catch (error) {
      onError(errorMessage(error));
    } finally {
      setRosterBusy(false);
    }
  }

  function importRoster() {
    const targetGroup = importTeam.trim();
    if (!targetGroup || !people.length || blocked || busy) return;
    const next = structuredClone(plan);
    for (const person of people) {
      const current = next.members.find(
        (candidate) => candidate.id === person.id,
      );
      if (current) {
        current.name = person.name;
        current.group = targetGroup;
        if (person.avatarUrl) current.avatarUrl = person.avatarUrl;
      } else
        next.members.push({
          ...member(person.id, person.name, person.avatarUrl),
          group: targetGroup,
        });
    }
    if (onSave(next)) {
      onNotice(c("rosterImported").replace("{{count}}", String(people.length)));
      setPeople([]);
      setGroups([]);
      setGroupId("");
      setGroupName("");
      setGroupQuery("");
    }
  }

  return (
    <section className="cp-jira-roster">
      <h3>{c("importJiraTeam")}</h3>
      <p className="muted">{c("jiraRosterHelp")}</p>
      <div className="cp-roster-search">
        <label>
          {c("jiraGroupSearch")}
          <input
            value={groupQuery}
            onChange={(event) => setGroupQuery(event.target.value)}
            maxLength={255}
          />
        </label>
        <button
          type="button"
          disabled={!user || rosterBusy || !groupQuery.trim()}
          onClick={() => void searchGroups()}
        >
          {rosterBusy ? c("loading") : c("searchGroups")}
        </button>
      </div>
      {!!groups.length && (
        <div className="cp-roster-pick">
          <label>
            {c("jiraGroup")}
            <select
              value={groupId}
              onChange={(event) => {
                const chosen = groups.find(
                  (item) => item.id === event.target.value,
                );
                setGroupId(event.target.value);
                setGroupName(chosen?.name || "");
                setImportTeam(chosen?.name || "");
                setPeople([]);
              }}
            >
              {groups.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={rosterBusy || !groupId}
            onClick={() => void loadGroup()}
          >
            {rosterBusy ? c("loading") : c("loadRoster")}
          </button>
        </div>
      )}
      {!!people.length && (
        <>
          <label className="cp-roster-team">
            {c("localTeam")}
            <input
              value={importTeam}
              onChange={(event) => setImportTeam(event.target.value)}
              maxLength={255}
            />
          </label>
          <p className="muted">
            {groupName} · {people.length} {c("people")}
          </p>
          <div className="cp-roster-preview">
            {people.slice(0, 100).map((person) => (
              <div key={person.id}>
                <MemberAvatar
                  value={{
                    ...member(person.id, person.name, person.avatarUrl),
                    group: importTeam,
                  }}
                  small
                />
                <span>{person.name}</span>
              </div>
            ))}
            {people.length > 100 && <small>{c("rosterPreviewLimit")}</small>}
          </div>
          <button
            type="button"
            className="button-primary"
            disabled={blocked || busy || !importTeam.trim()}
            onClick={importRoster}
          >
            {c("importRoster")}
          </button>
        </>
      )}
    </section>
  );
}
