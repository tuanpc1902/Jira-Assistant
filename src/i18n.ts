type Language = 'vi' | 'en';
const htmlLanguage: Record<Language, string> = { vi: 'vi-VN', en: 'en-US' };
const resources = import.meta.glob<Record<string, string>>('./locales/*/*.json', {
  eager: true,
  import: 'default',
});
export let language: Language = localStorage.getItem('ja-language') === 'en' ? 'en' : 'vi';
document.documentElement.lang = htmlLanguage[language];
export function setLanguage(next: Language) {
  language = next;
  localStorage.setItem('ja-language', next);
  document.documentElement.lang = htmlLanguage[next];
}
export function translate(locale: Language, key: string) {
  const [namespace, name] = key.split(':');
  return (
    resources[`./locales/${locale}/${namespace}.json`]?.[name] ??
    resources[`./locales/vi/${namespace}.json`]?.[name] ??
    key
  );
}
export function tr(key: string) {
  return translate(language, key);
}
