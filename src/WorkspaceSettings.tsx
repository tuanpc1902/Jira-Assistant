import { useLayoutEffect, useRef, useState } from "react";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { language, tr } from "./i18n";
import {
  defaultUIPreferences,
  normalizeUIPreferences,
  parseUIPreferences,
  UI_PREFERENCES_KEY,
  type UIPreferences,
} from "./uiPreferences";

export function useUIPreferences() {
  const [settings, setSettings] = useState(() => {
    try {
      return parseUIPreferences(localStorage.getItem(UI_PREFERENCES_KEY));
    } catch {
      return { ...defaultUIPreferences };
    }
  });
  const [storageError, setStorageError] = useState(false);
  function change(patch: Partial<UIPreferences>) {
    const next = normalizeUIPreferences({ ...settings, ...patch });
    setSettings(next);
    try {
      localStorage.setItem(UI_PREFERENCES_KEY, JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }
  useLayoutEffect(() => {
    const root = document.documentElement;
    const scale = settings.zoom / 100;
    root.style.zoom = String(scale);
    root.dataset.uiDensity = settings.density;
    root.dataset.uiMotion = settings.reduceMotion ? "reduced" : "system";
    function viewport() {
      root.style.setProperty(
        "--ui-viewport-width",
        `${window.innerWidth / scale}px`,
      );
      root.style.setProperty(
        "--ui-viewport-height",
        `${window.innerHeight / scale}px`,
      );
      root.dataset.uiNarrow = String(window.innerWidth / scale < 900);
      root.dataset.uiSmall = String(window.innerWidth / scale < 600);
    }
    viewport();
    window.addEventListener("resize", viewport);
    return () => window.removeEventListener("resize", viewport);
  }, [settings]);
  useLayoutEffect(() => {
    function changed(event: StorageEvent) {
      if (event.key === UI_PREFERENCES_KEY || event.key === null) {
        setSettings(parseUIPreferences(event.newValue));
        setStorageError(false);
      }
    }
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);
  return { settings, change, storageError };
}

export function WorkspaceSettings({
  settings,
  change,
  storageError,
  theme,
  changeTheme,
  changeLanguage,
  syncMode,
  changeSyncMode,
  showSync = false,
}: {
  settings: UIPreferences;
  change: (patch: Partial<UIPreferences>) => void;
  storageError: boolean;
  theme: string;
  changeTheme: (theme: string) => void;
  changeLanguage: (language: "vi" | "en") => void;
  syncMode?: string;
  changeSyncMode?: (mode: string) => void;
  showSync?: boolean;
}) {
  const [draftZoom, setDraftZoom] = useState<number | null>(null);
  const zoomPointer = useRef<number | null>(null);
  const zoomInput = useRef<HTMLInputElement>(null);
  const displayedZoom = draftZoom ?? settings.zoom;
  function cancelZoomDrag() {
    zoomPointer.current = null;
    setDraftZoom(null);
  }
  useLayoutEffect(() => {
    // A preference change from another tab supersedes an unfinished gesture.
    const pointer = zoomPointer.current;
    cancelZoomDrag();
    if (pointer !== null && zoomInput.current?.hasPointerCapture(pointer)) {
      zoomInput.current.releasePointerCapture(pointer);
    }
  }, [settings.zoom]);
  return (
    <section
      className="workspace-settings"
      aria-label={tr("dashboard:settings")}
    >
      <div className="settings-intro">
        <SlidersHorizontal />
        <p>{tr("dashboard:settingsIntro")}</p>
      </div>
      {storageError && (
        <p className="warning" role="status">
          {tr("dashboard:storageError")}
        </p>
      )}
      <section className="ui-settings-card" aria-labelledby="ui-layout-title">
        <h2 id="ui-layout-title">{tr("dashboard:layout")}</h2>
        <div className="ui-setting-row ui-zoom-row">
          <div>
            <label htmlFor="ui-zoom">{tr("dashboard:zoom")}</label>
            <p id="ui-zoom-help">{tr("dashboard:zoomHelp")}</p>
          </div>
          <div className="ui-zoom-control">
            <div className="between">
              <output htmlFor="ui-zoom" aria-live="polite">
                {displayedZoom}%
              </output>
              <button type="button" onClick={() => change({ zoom: 100 })}>
                {tr("dashboard:zoomReset")}
              </button>
            </div>
            <input
              id="ui-zoom"
              ref={zoomInput}
              type="range"
              min="75"
              max="150"
              step="5"
              value={displayedZoom}
              aria-describedby="ui-zoom-help"
              aria-valuetext={`${displayedZoom}%`}
              onPointerDown={(event) => {
                if (event.button !== 0 || !event.isPrimary) return;
                zoomPointer.current = event.pointerId;
                setDraftZoom(settings.zoom);
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onChange={(event) => {
                const zoom = Number(event.target.value);
                // Keep the track stationary during a drag; reflowing the whole
                // document under the pointer would change the selected value.
                if (zoomPointer.current !== null) setDraftZoom(zoom);
                else change({ zoom });
              }}
              onPointerUp={(event) => {
                if (zoomPointer.current !== event.pointerId) return;
                const zoom = Number(event.currentTarget.value);
                cancelZoomDrag();
                change({ zoom });
              }}
              onPointerCancel={cancelZoomDrag}
              onLostPointerCapture={cancelZoomDrag}
            />
            <div className="between ui-range-limits">
              <span>75%</span>
              <span>150%</span>
            </div>
          </div>
        </div>
        <div className="ui-setting-row">
          <div>
            <label htmlFor="ui-sidebar">{tr("dashboard:navigation")}</label>
            <p>{tr("dashboard:navigationHelp")}</p>
          </div>
          <select
            id="ui-sidebar"
            value={settings.sidebar}
            onChange={(e) =>
              change({ sidebar: e.target.value === "icon" ? "icon" : "detail" })
            }
          >
            <option value="detail">{tr("dashboard:detail")}</option>
            <option value="icon">{tr("dashboard:icon")}</option>
          </select>
        </div>
        <div className="ui-setting-row">
          <div>
            <label htmlFor="ui-density">{tr("dashboard:density")}</label>
            <p>{tr("dashboard:densityHelp")}</p>
          </div>
          <select
            id="ui-density"
            value={settings.density}
            onChange={(e) =>
              change({
                density:
                  e.target.value === "compact" ? "compact" : "comfortable",
              })
            }
          >
            <option value="comfortable">{tr("dashboard:comfortable")}</option>
            <option value="compact">{tr("dashboard:compact")}</option>
          </select>
        </div>
        <div className="ui-setting-row">
          <div>
            <label htmlFor="ui-content-width">
              {tr("dashboard:contentWidth")}
            </label>
            <p>{tr("dashboard:contentWidthHelp")}</p>
          </div>
          <select
            id="ui-content-width"
            value={settings.contentWidth}
            onChange={(e) =>
              change({
                contentWidth:
                  e.target.value === "contained" ? "contained" : "full",
              })
            }
          >
            <option value="full">{tr("dashboard:full")}</option>
            <option value="contained">{tr("dashboard:contained")}</option>
          </select>
        </div>
      </section>
      {showSync && (
        <section className="ui-settings-card" aria-labelledby="ui-sync-title">
          <h2 id="ui-sync-title">{tr('dashboard:syncSettings')}</h2>
          <div className="ui-setting-row">
            <div><label htmlFor="ui-sync-mode">{tr('connect:syncMode')}</label><p>{tr('dashboard:syncHelp')}</p></div>
            <select id="ui-sync-mode" value={syncMode ?? 'manual'} onChange={(event) => changeSyncMode?.(event.target.value)}>
              <option value="manual">{tr('connect:manual')}</option>
              <option value="3000">{tr('connect:auto3')}</option>
              <option value="5000">{tr('connect:auto5')}</option>
            </select>
          </div>
        </section>
      )}
      <section
        className="ui-settings-card"
        aria-labelledby="ui-appearance-title"
      >
        <h2 id="ui-appearance-title">{tr("dashboard:appearance")}</h2>
        <div className="ui-setting-row">
          <label htmlFor="ui-theme">{tr("common:theme")}</label>
          <select
            id="ui-theme"
            value={theme}
            onChange={(e) => changeTheme(e.target.value)}
          >
            {["system", "light", "dark"].map((value) => (
              <option key={value} value={value}>
                {tr("common:" + value)}
              </option>
            ))}
          </select>
        </div>
        <div className="ui-setting-row">
          <label htmlFor="ui-language">{tr("common:language")}</label>
          <select
            id="ui-language"
            value={language}
            onChange={(e) =>
              changeLanguage(e.target.value === "en" ? "en" : "vi")
            }
          >
            <option value="vi">Tiếng Việt</option>
            <option value="en">English</option>
          </select>
        </div>
        <div className="ui-setting-row">
          <div>
            <label htmlFor="ui-reduce-motion">
              {tr("dashboard:reduceMotion")}
            </label>
            <p>{tr("dashboard:reduceMotionHelp")}</p>
          </div>
          <input
            id="ui-reduce-motion"
            type="checkbox"
            checked={settings.reduceMotion}
            onChange={(e) => change({ reduceMotion: e.target.checked })}
          />
        </div>
      </section>
      <div className="ui-settings-reset">
        <p>{tr("dashboard:resetHelp")}</p>
        <button
          type="button"
          onClick={() => change({ ...defaultUIPreferences })}
        >
          <RotateCcw />
          {tr("dashboard:reset")}
        </button>
      </div>
    </section>
  );
}
