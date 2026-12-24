import { language } from './i18n';

// Version from package.json and the time Vite built this bundle (dev server: when it started).
// Missing outside a Vite build, such as in Node tests.
export const appVersion = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '';
export const builtAt = typeof __APP_BUILT_AT__ === 'string' ? __APP_BUILT_AT__ : '';

export function buildLabel() {
  const time = builtAt ? new Date(builtAt) : null;
  const when = time && Number.isFinite(time.getTime())
    ? time.toLocaleString(language === 'vi' ? 'vi-VN' : 'en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '';
  return [appVersion && `v${appVersion}`, when].filter(Boolean).join(' · ');
}
