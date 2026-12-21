export const catalogChangedEvent = 'ja-capacity-catalog-changed';
// Keeps the saved catalog in step when a ticket's status is changed in the app, so screens that read
// the snapshot (Weekly Planning) do not show the old status until Capacity reloads Jira.
export function patchCatalogIssue(storage: Pick<Storage, 'getItem' | 'setItem'>, key: string, issueKey: string,
  patch: { status: string; category: string }): boolean {
  try {
    const raw = storage.getItem(key + ':catalog');
    const catalog: unknown = JSON.parse(raw || 'null');
    if (!Array.isArray(catalog)) return false;
    const target = catalog.find((item) => item && typeof item === 'object' && item.key === issueKey);
    if (!target || (target.status === patch.status && target.category === patch.category)) return false;
    target.status = patch.status;
    target.category = patch.category;
    storage.setItem(key + ':catalog', JSON.stringify(catalog));
    return true;
  } catch {
    return false;
  }
}
