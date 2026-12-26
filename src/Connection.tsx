import { useState } from 'react';
import { Cloud, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { tr } from './i18n';
import { isExtension, preferredSite, normalizeSite } from './browserJira';
import { OAuth, CsvPanel } from './alternatives';
import { api, errorText, type Issue, type User } from './model';
import { AccountAvatar, Modal } from './uiPrimitives';

export function Connection({
  done,
  close,
  user,
  offline,
  change,
  initialError = '',
}: {
  initialError?: string;
  done: (u: User | null) => void;
  close: () => void;
  user: User | null;
  offline: boolean;
  change: (items?: Issue[]) => void;
}) {
  const [method, switchTo] = useState(
    isExtension ? tr('connect:tab') : offline && !location.hash.startsWith('#oauth-') ? 'CSV' : 'OAuth',
  );
  const [site, setSite] = useState(() => (isExtension ? preferredSite() : ''));
  let signInUrl: string | undefined;
  if (isExtension) {
    try {
      signInUrl = 'https://' + normalizeSite(site) + '/jira';
    } catch {}
  }
  const [err, setErr] = useState(initialError),
    [pending, wait] = useState(false),
    [see, show] = useState(false);
  return (
    <Modal title={user ? tr('connect:account') : tr('connect:cloud')} close={() => !pending && close()}>
      {!user && (
        <div className={isExtension ? 'switch' : 'switch methods'}>
          {(isExtension ? [tr('connect:tab'), 'CSV'] : ['OAuth', 'API token', 'CSV']).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={method === m}
              disabled={pending}
              className={method === m ? 'selected' : ''}
              onClick={() => {
                switchTo(m);
                setErr('');
              }}
            >
              {m}
            </button>
          ))}
        </div>
      )}
      {!user && method === 'OAuth' ? (
        <OAuth close={close} />
      ) : !user && method === 'CSV' ? (
        <CsvPanel active={offline} change={change} />
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const values = Object.fromEntries(new FormData(e.currentTarget));
            wait(true);
            setErr('');
            try {
              done(
                await api<User | null>(
                  user ? 'disconnect' : 'connect',
                  user ? { scope: user.scope } : values,
                ),
              );
            } catch (e) {
              setErr(errorText(e));
            } finally {
              wait(false);
            }
          }}
        >
          <div className="modal-scroll-body">
            {user ? (
              <>
                <div className="jira-account-summary">
                  <AccountAvatar user={user} />
                  <div><strong>{user.name}</strong><span>{user.site}</span><small>{isExtension ? tr('connect:tab') : user.method === 'oauth' ? 'OAuth 2.0' : 'API token'}</small></div>
                </div>
                {isExtension && (
                  <div className="authSetup">
                    <b>{tr('connect:profile')}</b>
                    <small>
                      {tr('connect:timezone')} {user.timeZone || '-'}
                    </small>
                    <small>
                      {tr('connect:language')} {user.locale || '-'}
                    </small>
                    <small>
                      {tr('connect:device')} {Intl.DateTimeFormat().resolvedOptions().timeZone}
                    </small>
                  </div>
                )}
                <p className="muted">
                  {isExtension ? tr('connect:stop') : tr('connect:remove')} {tr('connect:retain')}
                </p>
              </>
            ) : isExtension ? (
              <>
                <label>
                  {tr('connect:site')}
                  <input
                    name="site"
                    value={site}
                    required
                    autoFocus
                    onChange={(e) => setSite(e.target.value)}
                    placeholder="company.atlassian.net"
                  />
                </label>
                <p>{tr('connect:browser')}</p>
                {signInUrl && (
                  <a href={signInUrl} target="_blank" rel="noreferrer">
                    {tr('connect:siteLogin')}
                  </a>
                )}
              </>
            ) : (
              <>
                <p className="muted">{tr('connect:tokenIntro')}</p>
                <label>
                  {tr('connect:site')}
                  <input
                    required
                    autoFocus
                    name="site"
                    placeholder="company.atlassian.net"
                    autoComplete="off"
                  />
                </label>
                <label>
                  {tr('connect:email')}
                  <input
                    required
                    type="email"
                    name="email"
                    placeholder="you@company.com"
                    autoComplete="username"
                  />
                </label>
                <label>
                  API token
                  <div className="inputicon">
                    <input
                      type={see ? 'text' : 'password'}
                      required
                      name="token"
                      autoComplete="off"
                      placeholder={tr('connect:paste')}
                    />
                    <button
                      className="icon"
                      type="button"
                      aria-label={tr('connect:reveal')}
                      onClick={() => show(!see)}
                    >
                      {see ? <EyeOff /> : <Eye />}
                    </button>
                  </div>
                </label>
                <label className="check">
                  <input type="checkbox" name="scoped" defaultChecked />
                  {tr('connect:scoped')}
                </label>
                <small>{tr('connect:memory')}</small>
              </>
            )}
            {err && <p className="warn">{err}</p>}
          </div>
          <footer>
            <button type="button" disabled={pending} onClick={close}>
              {tr('common:cancel')}
            </button>
            <button
              disabled={pending || (isExtension && !user && !site)}
              className="button button-primary"
            >
              {pending ? <LoaderCircle className="loading-spinner" aria-hidden="true" /> : <Cloud />}
              {pending
                ? tr('common:processing')
                : user
                  ? tr('connect:disconnect')
                  : tr('connect:connect')}
            </button>
          </footer>
        </form>
      )}
    </Modal>
  );
}
