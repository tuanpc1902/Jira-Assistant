import { useState } from "react";
import { Pencil, Play, Trash2 } from "lucide-react";
import { tr } from "./i18n";
import type { useIssueSearch } from "./useIssueSearch";

// One list for filters saved on this device and filters starred in Jira. Only the device's own
// filters can be renamed or deleted here; Jira filters are run read-only.
export function SavedFilters({ searchState, disabled }: { searchState: ReturnType<typeof useIssueSearch>; disabled: boolean }) {
  const { jqlPresets, favourites, selectedJqlPreset, setSelectedJqlPreset, runJql, renameJqlPreset, presetNameTaken, deleteJqlPreset, retryFavourites } = searchState;
  const [mode, setMode] = useState<{ id: string; kind: "rename" | "delete"; name: string } | null>(null);
  const [kind, id] = selectedJqlPreset.split(/:(.*)/s);
  const local = kind === "local" ? jqlPresets.find((row) => row.id === id) : undefined;
  const jira = kind === "jira" ? favourites?.rows.find((row) => row.id === id) : undefined;
  const chosen = local ?? jira;
  const editing = mode && local && mode.id === local.id ? mode : null;
  const taken = editing?.kind === "rename" && presetNameTaken(editing.id, editing.name);
  return (
    <div className="saved-filters">
      <label>
        <select value={chosen ? selectedJqlPreset : ""} disabled={disabled} aria-label={tr("ticket:chooseSavedFilter")} onChange={(e) => { setSelectedJqlPreset(e.target.value); setMode(null); }}>
          <option value="">{tr("ticket:chooseSavedFilter")}</option>
          {!!jqlPresets.length && (
            <optgroup label={tr("ticket:savedHere")}>
              {jqlPresets.map((preset) => <option key={preset.id} value={`local:${preset.id}`}>{preset.name}</option>)}
            </optgroup>
          )}
          {!!favourites?.rows.length && (
            <optgroup label={tr("ticket:savedJira")}>
              {favourites.rows.map((filter) => <option key={filter.id} value={`jira:${filter.id}`}>{filter.name}</option>)}
            </optgroup>
          )}
        </select>
      </label>
      <button type="button" disabled={disabled || !chosen} onClick={() => chosen && runJql(chosen.jql)}>
        <Play aria-hidden="true" size={14} />
        {tr("ticket:runSavedFilter")}
      </button>
      {local && !editing && (
        <>
          <button type="button" className="icon-button" aria-label={`${tr("ticket:renameFilter")}: ${local.name}`} title={tr("ticket:renameFilter")}
            onClick={() => setMode({ id: local.id, kind: "rename", name: local.name })}>
            <Pencil aria-hidden="true" size={15} />
          </button>
          <button type="button" className="icon-button" aria-label={`${tr("ticket:deleteFilter")}: ${local.name}`} title={tr("ticket:deleteFilter")}
            onClick={() => setMode({ id: local.id, kind: "delete", name: local.name })}>
            <Trash2 aria-hidden="true" size={15} />
          </button>
        </>
      )}
      {editing?.kind === "rename" && (
        <form className="saved-filter-edit" onSubmit={(e) => { e.preventDefault(); if (renameJqlPreset(editing.id, editing.name)) setMode(null); }}>
          <input autoFocus maxLength={100} value={editing.name} aria-label={tr("ticket:filterName")} aria-invalid={taken} aria-describedby={taken ? "saved-filter-taken" : undefined}
            onChange={(e) => setMode({ ...editing, name: e.target.value })}
            onKeyDown={(e) => { if (e.key === "Escape") setMode(null); }} />
          <button disabled={!editing.name.trim() || taken}>{tr("ticket:save")}</button>
          <button type="button" onClick={() => setMode(null)}>{tr("common:cancel")}</button>
          {taken && <small id="saved-filter-taken" className="warn" role="alert">{tr("ticket:filterNameTaken")}</small>}
        </form>
      )}
      {editing?.kind === "delete" && (
        <div className="saved-filter-edit" role="group" aria-label={tr("ticket:deleteFilter")}>
          <span>{tr("ticket:deleteFilterConfirm")} “{editing.name}”?</span>
          <button type="button" className="danger" autoFocus onClick={() => { deleteJqlPreset(editing.id); setMode(null); }}>{tr("ticket:deleteFilter")}</button>
          <button type="button" onClick={() => setMode(null)}>{tr("common:cancel")}</button>
        </div>
      )}
      {favourites?.error && (
        <small className="muted saved-filters-error" title={favourites.error}>
          {tr("ticket:savedJiraError")}{" "}
          <button type="button" className="saved-filters-retry" onClick={retryFavourites}>{tr("common:retry")}</button>
        </small>
      )}
    </div>
  );
}
