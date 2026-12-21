// Content script: a small Git panel on Jira Cloud issue pages. It is concatenated after the
// functions from src/gitNaming.ts by extension/gitScript.mjs, so naming rules live in one place.
// It only reads the issue key, summary and type (same-origin GET) and copies text on request.
const pageKeyPattern = /^[A-Z][A-Z0-9_]*-\d+$/;
const text = (name, fallback) => (globalThis.chrome?.i18n?.getMessage(name)) || fallback;
const cache = new Map();
let shownKey = '';
let host = null;
let open = false;

function issueKey() {
  const fromQuery = new URLSearchParams(location.search).get('selectedIssue');
  const fromPath = /\/browse\/([A-Z][A-Z0-9_]*-\d+)/i.exec(location.pathname)?.[1];
  const key = (fromQuery || fromPath || '').toUpperCase();
  return pageKeyPattern.test(key) ? key : '';
}

function titleFromDocument(key) {
  return document.title
    .replace(new RegExp('^\\[?' + key + '\\]?\\s*', 'i'), '')
    .replace(/\s+-\s+Jira.*$/i, '')
    .trim();
}

async function details(key) {
  if (cache.has(key)) return cache.get(key);
  const ticket = { key, title: '', kind: '' };
  try {
    const response = await fetch('/rest/api/3/issue/' + key + '?fields=summary,issuetype', {
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    });
    if (response.ok) {
      const data = await response.json();
      ticket.title = String(data.fields?.summary ?? '');
      ticket.kind = String(data.fields?.issuetype?.name ?? '');
    }
  } catch {
    // Fall back to the page title below.
  }
  if (!ticket.title) ticket.title = titleFromDocument(key);
  cache.set(key, ticket);
  return ticket;
}

const css = `
:host { all: initial; }
.wrap { position: fixed; inset-block-end: 16px; inset-inline-end: 16px; z-index: 2147483000;
  font: 13px/1.45 system-ui, -apple-system, 'Segoe UI', sans-serif; color: #172b4d; }
.pill, .copy { font: inherit; cursor: pointer; border: 1px solid #c1c7d0; background: #fff; color: inherit; border-radius: 6px; }
.pill { padding: 6px 12px; font-weight: 600; box-shadow: 0 1px 3px #091e4240; }
.pill:focus-visible, .copy:focus-visible { outline: 2px solid #0c66e4; outline-offset: 2px; }
.card { position: absolute; inset-block-end: 40px; inset-inline-end: 0; box-sizing: border-box;
  width: min(380px, calc(100vw - 32px)); max-height: 70vh; overflow: auto; padding: 12px;
  background: #fff; border: 1px solid #c1c7d0; border-radius: 8px; box-shadow: 0 8px 20px #091e4240; }
.card[hidden] { display: none; }
h2 { margin: 0 0 8px; font-size: 13px; }
.row { margin-block: 8px; }
.label { color: #626f86; font-size: 12px; margin-block-end: 2px; }
.line { display: flex; gap: 6px; align-items: flex-start; }
code { flex: 1; min-width: 0; padding: 6px 8px; background: #f1f2f4; border-radius: 4px;
  font: 12px/1.4 ui-monospace, SFMono-Regular, Consolas, monospace; overflow-wrap: anywhere; user-select: all; }
.copy { padding: 4px 8px; }
@media (prefers-color-scheme: dark) {
  .wrap { color: #dee4ea; }
  .pill, .copy, .card { background: #1d2125; border-color: #454f59; }
  code { background: #2c333a; }
  .label { color: #9fadbc; }
}`;

function row(label, value) {
  const line = document.createElement('div');
  line.className = 'row';
  const name = document.createElement('div');
  name.className = 'label';
  name.textContent = label;
  const inner = document.createElement('div');
  inner.className = 'line';
  const code = document.createElement('code');
  code.textContent = value;
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.className = 'copy';
  copy.textContent = text('gitCopy', 'Copy');
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(value);
      copy.textContent = text('gitCopied', 'Copied');
    } catch {
      copy.textContent = text('gitCopyFailed', 'Copy failed');
    }
    setTimeout(() => { copy.textContent = text('gitCopy', 'Copy'); }, 1500);
  });
  inner.append(code, copy);
  line.append(name, inner);
  return line;
}

function remove() {
  host?.remove();
  host = null;
  shownKey = '';
}

function render(ticket) {
  const rows = [
    [text('gitBranch', 'Branch name'), gitBranchName(ticket)],
    [text('gitCheckout', 'Create branch'), gitCheckoutCommand(ticket)],
    [text('gitCommit', 'Commit message'), gitCommitMessage(ticket)],
  ].filter(([, value]) => value);
  if (!rows.length) return remove();
  if (!host) {
    host = document.createElement('div');
    host.id = 'jira-assistant-git-panel';
    document.documentElement.append(host);
  }
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = css;
  const wrap = document.createElement('div');
  wrap.className = 'wrap';
  const pill = document.createElement('button');
  pill.type = 'button';
  pill.className = 'pill';
  pill.textContent = text('gitTitle', 'Git');
  pill.setAttribute('aria-expanded', String(open));
  const card = document.createElement('section');
  card.className = 'card';
  card.hidden = !open;
  const heading = document.createElement('h2');
  heading.textContent = text('gitTitle', 'Git') + ' · ' + ticket.key;
  card.append(heading, ...rows.map(([label, value]) => row(label, value)));
  const toggle = (next) => {
    open = next;
    card.hidden = !open;
    pill.setAttribute('aria-expanded', String(open));
  };
  pill.addEventListener('click', () => toggle(!open));
  wrap.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && open) {
      toggle(false);
      pill.focus();
    }
  });
  wrap.append(card, pill);
  root.replaceChildren(style, wrap);
  shownKey = ticket.key;
}

let lastHref = '';
async function check() {
  if (location.href === lastHref) return;
  lastHref = location.href;
  const key = issueKey();
  if (!key) return remove();
  if (key === shownKey) return;
  const ticket = await details(key);
  // The user may have moved on while the request was in flight.
  if (issueKey() === key) render(ticket);
}
check();
// Jira is a single-page app; poll the address instead of depending on its internals.
setInterval(check, 1000);
