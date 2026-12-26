import { PanelLeftClose, type LucideIcon } from 'lucide-react';
import { tr } from './i18n';
import type { useUIPreferences } from './WorkspaceSettings';

export function DashboardSidebar({ ui, tabs, tabIcons, tab, go, offline }: {
  ui: ReturnType<typeof useUIPreferences>;
  tabs: string[];
  tabIcons: LucideIcon[];
  tab: number;
  go: (tab: number) => void;
  offline: boolean;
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
            {[0, 1, 2, 3, 4, 5, 9, 10, 11, 8, 12, 13, 7, 6].map((i) => {
              const Icon = tabIcons[i];
              return (
                <button
                  key={i}
                  className={(tab === i ? 'dashboard-nav-item active' : 'dashboard-nav-item') + (i === 6 ? ' dashboard-settings-link' : '')}
                  aria-current={tab === i ? 'page' : undefined}
                  aria-label={tabs[i]}
                  title={tabs[i]}
                  onClick={(event) => { go(i); event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }}
                >
                  <Icon aria-hidden="true" />
                  <span className="dashboard-nav-label">{tabs[i]}</span>
                </button>
              );
            })}
          </nav>
          <div className="dashboard-sidebar-note"><span className="status-dot" /><span className="dashboard-nav-label">{offline ? tr('csv:device') : tr('dashboard:workspace')}</span></div>
      </div>
  );
}
