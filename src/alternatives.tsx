import { CopyableCode } from './CopyableText';
import { tr } from './i18n';
import { useState, useEffect } from 'react';
import { Cloud, Copy, FileSpreadsheet, RefreshCw, ExternalLink } from 'lucide-react';
import { api, errorText, type Issue } from './model';
import { readCsv, savedIssues } from './offline';

const messages = (): Record<string, string> => ({
  'oauth-expired': tr('connect:expired'),
  'oauth-denied': tr('connect:denied'),
  'oauth-site': tr('connect:scope'),
  'oauth-resources': tr('connect:sites'),
  'oauth-failure': tr('connect:failed'),
});
export function OAuth({ close }: { close: () => void }) {
  const [config, set] = useState<{ ready: boolean; callback: string }>();
  const [err, error] = useState(messages()[location.hash.slice(1)] || '');
  const [busy, wait] = useState(false);
  const [copied, copy] = useState(false);
  const [site, setSite] = useState(sessionStorage.getItem('ja-atlassian-site') || '');
  async function reload() {
    try {
      set(await api('oauth/config'));
    } catch (e) {
      error(errorText(e));
    }
  }
  useEffect(() => {
    void reload();
    history.replaceState(null, '', '/');
  }, []);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!config?.ready) return;
        wait(true);
        error('');
        try {
          const r = await api<{ location: string }>('oauth/start', { site });
          sessionStorage.setItem('ja-atlassian-site', site);
          location.assign(r.location);
        } catch (e) {
          error(errorText(e));
          wait(false);
        }
      }}
    >
      <div className="modal-scroll-body">
        <p>{tr('connect:oauthIntro')}</p>
        {err && (
          <p className="warn" role="alert">
            {err}
          </p>
        )}
        {config?.ready ? (
          <label>
            {tr('connect:site')}
            <input
              required
              name="site"
              autoFocus
              value={site}
              onChange={(e) => setSite(e.target.value)}
              placeholder="company.atlassian.net"
            />
          </label>
        ) : (
          <div className="authSetup">
            <strong>{config ? tr('connect:setup') : tr('connect:reading')}</strong>
            {config && (
              <>
                <p className="muted">
                  {tr('connect:request')} <CopyableCode>.env</CopyableCode> {tr('connect:local')}
                </p>
                <small>Callback URL</small>
                <CopyableCode>{config.callback}</CopyableCode>
                <button
                  type="button"
                  className="plain"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        tr('connect:approval').replace('{callback}', config.callback),
                      );
                      copy(true);
                    } catch {
                      error(tr('connect:copyBlocked'));
                    }
                  }}
                >
                  <Copy />
                  {copied ? tr('common:copied') : tr('connect:copy')}
                </button>
                <a target="_blank" rel="noreferrer" href="https://developer.atlassian.com/console/myapps/">
                  Atlassian Developer Console <ExternalLink size={14} />
                </a>
              </>
            )}
          </div>
        )}
      </div>
      <footer>
        <button type="button" disabled={busy} onClick={close}>
          {tr('common:cancel')}
        </button>
        {config?.ready ? (
          <button className="button button-primary" disabled={busy}>
            {busy ? <RefreshCw className="loading-spinner" aria-hidden="true" /> : <Cloud />}
            {busy ? tr('connect:redirect') : tr('connect:signIn')}
          </button>
        ) : (
          <button
            type="button"
            className="button button-primary"
            onClick={() => {
              error('');
              void reload();
            }}
          >
            <RefreshCw />
            {tr('connect:readAgain')}
          </button>
        )}
      </footer>
    </form>
  );
}
export function CsvPanel({ active, change }: { active: boolean; change: (items?: Issue[]) => void }) {
  const [items, set] = useState<Issue[]>(savedIssues);
  const [err, error] = useState('');
  const [loading, wait] = useState(false);
  const [selected, select] = useState(false);
  return (
    <>
      <div className="modal-scroll-body">
        <p>{tr('csv:summary')}</p>
        <p className="muted">
          {tr('csv:how')} <b>Issue key</b> {tr('common:and')} <b>Summary</b>
          {tr('csv:extra')}
        </p>
        <label>
          {tr('csv:file')}
          <input
            type="file"
            accept=".csv,text/csv"
            disabled={loading}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              wait(true);
              error('');
              set([]);
              select(true);
              try {
                set(await readCsv(file));
              } catch (e) {
                error(errorText(e));
              } finally {
                wait(false);
              }
            }}
          />
        </label>
        {!!items.length && (
          <div className="authSetup">
            <strong>
              {items.length} {tr('csv:issues')} {selected ? tr('csv:new') : tr('csv:stored')}
            </strong>
            <small>
              {items[0].key} · {items[0].title}
            </small>
          </div>
        )}
        <p className="muted">{tr('csv:replace')}</p>
        {err && <p className="warn">{err}</p>}
      </div>
      <footer>
        {active && <button onClick={() => change()}>{tr('csv:exit')}</button>}
        <button
          className="button button-primary"
          disabled={loading || !items.length}
          onClick={() => {
            try {
              change(items);
            } catch {
              error(tr('csv:quota'));
            }
          }}
        >
          {loading ? <RefreshCw className="loading-spinner" aria-hidden="true" /> : <FileSpreadsheet />}
          {loading ? tr('common:processing') : selected ? tr('csv:import') : tr('csv:open')}
        </button>
      </footer>
    </>
  );
}
