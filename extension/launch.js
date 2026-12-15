// The toolbar action grants temporary access only to the tab the user chose.
chrome.action.onClicked.addListener(async (tab) => {
  const page = chrome.runtime.getURL('index.html');
  const url = tab.url ? new URL(tab.url) : null;
  const atlassianSite = url && /^https:\/\/[a-z0-9-]+\.atlassian\.net$/.test(url.origin);
  const params = new URLSearchParams();
  if (atlassianSite) {
    params.set('site', url.hostname);
    const issue =
      url.searchParams.get('selectedIssue') ||
      /\/browse\/([A-Z][A-Z0-9_]*-\d+)/i.exec(url.pathname)?.[1];
    if (!url.pathname.startsWith('/wiki') && issue && /^[A-Z][A-Z0-9_]*-\d+$/i.test(issue))
      params.set('issue', issue.toUpperCase());
  }
  const target = params.size ? page + '#' + params : page;
  const pages = await chrome.runtime.getContexts({ contextTypes: ['TAB'] });
  const previous = pages.find(
    (p) => p.documentUrl === target && p.tabId >= 0 && p.windowId === tab.windowId,
  );
  if (previous) await chrome.tabs.update(previous.tabId, { active: true });
  else await chrome.tabs.create({ url: target, windowId: tab.windowId });
});
