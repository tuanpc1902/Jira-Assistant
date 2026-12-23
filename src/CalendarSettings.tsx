import { useState, type FormEvent } from 'react';
import { pad } from './model';
import { tr } from './i18n';
import type { CalendarPreferences } from './calendarData';

export const calendarTime = (minute: number) => pad(Math.floor(minute / 60)) + ':' + pad(minute % 60);

export function CalendarSettings({ settings, onSave }: {
  settings: CalendarPreferences;
  onSave: (next: Pick<CalendarPreferences, 'dailyMinutes' | 'start' | 'end'>) => void;
}) {
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const minutes = (name: string) => {
      const [hour, minute] = String(data.get(name)).split(':').map(Number);
      return hour * 60 + minute;
    };
    const start = minutes('start');
    const end = String(data.get('end')) === '00:00' ? 1440 : minutes('end');
    if (!Number.isFinite(start) || !Number.isFinite(end) || end - start < 15) {
      setError(true);
      return;
    }
    setError(false);
    onSave({ start, end, dailyMinutes: Math.round(Number(data.get('target')) * 60) });
    setSaved(true);
  }
  return (
    <form onSubmit={save} onChange={() => { setError(false); setSaved(false); }}>
      <label>{tr('calendar:target')}<input name="target" type="number" min={0} max={24} step="any" required defaultValue={Math.round(settings.dailyMinutes / 0.6) / 100} /></label>
      <label>{tr('calendar:hoursStart')}<input name="start" type="time" step={900} required defaultValue={calendarTime(settings.start)} /></label>
      <label>{tr('calendar:hoursEnd')}<input name="end" type="time" step={900} required defaultValue={calendarTime(settings.end % 1440)} /></label>
      <button type="submit">{tr('calendar:saveSettings')}</button>
      <small className="muted">{tr('calendar:targetHelp')}</small>
      {saved && <small role="status">{tr('calendar:settingsApplied')}</small>}
      {error && <small className="warn" role="alert">{tr('calendar:invalidHours')}</small>}
    </form>
  );
}
