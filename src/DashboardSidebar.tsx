import { PanelLeftClose, Plug, type LucideIcon } from 'lucide-react';
import { Fragment } from 'react';
import { tr } from './i18n';
import { buildLabel } from './buildInfo';
import type { useUIPreferences } from './WorkspaceSettings';

/** The order screens are listed in; the number of a screen is stored, so it never changes. */
export const tabOrder = [0, 1, 10, 2, 3, 4, 5, 8, 9, 7, 6];

export function DashboardSidebar({ ui, tabs, tabIcons, tab, go, offline, openAiProvider }: {
  ui: ReturnType<typeof useUIPreferences>;
  tabs: string[];
  tabIcons: LucideIcon[];
  tab: number;
  go: (tab: number) => void;
  offline: boolean;
  openAiProvider: () => void;
}) {
  const BrandElement = ui.settings.sidebar === 'icon' ? 'button' : 'div';
  return (
      <div className="dashboard-sidebar">
        <div className="dashboard-sidebar-head">
          <BrandElement className="brand-lockup dashboard-brand" title={ui.settings.sidebar === 'icon' ? tr('dashboard:expand') : undefined} aria-label={ui.settings.sidebar === 'icon' ? tr('dashboard:expand') : undefined} onClick={ui.settings.sidebar === 'icon' ? () => ui.change({ sidebar: 'detail' }) : undefined}>
            <img
              className="brand-mark"
              width="38"
              height="38"
              src="/assets/sindri-mark.png"
              alt=""
            />
            <div>
              <div className="brand-name">Jira Assistant</div>
            </div>
          </BrandElement>
          <button type="button" className="dashboard-toggle" aria-label={tr('dashboard:collapse')} title={tr('dashboard:collapse')} onClick={() => ui.change({ sidebar: 'icon' })}>
            <PanelLeftClose aria-hidden="true" />
          </button>
        </div>
          <nav id="dashboard-navigation" className="dashboard-nav" aria-label={tr('common:nav')}>
            {tabOrder.map((i) => {
              const Icon = tabIcons[i];
              return (
                <Fragment key={i}>
                  {i === 6 && <button type="button" className="dashboard-nav-item dashboard-settings-link" aria-haspopup="dialog"
                    aria-label={tr('aiProvider:title')} title={tr('aiProvider:title')} onClick={openAiProvider}>
                    <Plug aria-hidden="true" />
                    <span className="dashboard-nav-label">{tr('aiProvider:title')}</span>
                  </button>}
                  <button
                    className={tab === i ? 'dashboard-nav-item active' : 'dashboard-nav-item'}
                    aria-current={tab === i ? 'page' : undefined}
                    aria-label={tabs[i]}
                    title={tabs[i]}
                    onClick={(event) => { go(i); event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }}
                  >
                    <Icon aria-hidden="true" />
                    <span className="dashboard-nav-label">{tabs[i]}</span>
                  </button>
                </Fragment>
              );
            })}
          </nav>
          <div className="dashboard-sidebar-note" title={`${tr('dashboard:build')}: ${buildLabel()}`}>
            <span className="status-dot" />
            <span className="dashboard-nav-label">
              {offline ? tr('csv:device') : tr('dashboard:workspace')}
              {buildLabel() && <small className="dashboard-build">{buildLabel()}</small>}
            </span>
          </div>
      </div>
  );
}
