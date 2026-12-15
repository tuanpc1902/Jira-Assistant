import { useEffect, useRef, useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { tr } from './i18n';
import './worklog-reminders.css';

export type WorklogReminderInputs = {
  missingWorklog: boolean;
  unsubmittedDrafts: number;
};

type ReminderSettings = {
  enabled: boolean;
  time: string;
};

const settingsKey = 'ja-worklog-reminders-v1';
const sentKey = 'ja-worklog-reminders-sent-v1';
const defaults: ReminderSettings = { enabled: false, time: '17:00' };

function readSettings(): ReminderSettings {
  if (typeof window === 'undefined') return defaults;
  try {
    const value = JSON.parse(localStorage.getItem(settingsKey) || 'null');
    return {
      enabled: value?.enabled === true,
      time: /^([01]\d|2[0-3]):[0-5]\d$/.test(value?.time) ? value.time : defaults.time,
    };
  } catch {
    return defaults;
  }
}

function localDay(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function reminderMessage(missingWorklog: boolean, unsubmittedDrafts: number) {
  return tr('reminder:message')
    .replace('{{missing}}', missingWorklog ? tr('reminder:yes') : tr('reminder:no'))
    .replace('{{drafts}}', String(unsubmittedDrafts));
}

export function WorklogReminders({ missingWorklog, unsubmittedDrafts }: WorklogReminderInputs) {
  const [settings, setSettings] = useState(readSettings);
  const [notice, setNotice] = useState('');
  const lastNotifiedDay = useRef('');
  const [notificationState, setNotificationState] = useState<'available' | 'unsupported' | 'denied' | 'default'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission === 'granted' ? 'available' : Notification.permission;
  });

  useEffect(() => {
    try {
      localStorage.setItem(settingsKey, JSON.stringify(settings));
    } catch {
      setNotice(tr('reminder:inAppFallback'));
    }
  }, [settings]);

  useEffect(() => {
    if (!settings.enabled || (!missingWorklog && unsubmittedDrafts < 1)) {
      setNotice('');
      return;
    }

    let timer: number | undefined;
    const check = () => {
      const now = new Date();
      const [hours, minutes] = settings.time.split(':').map(Number);
      if (now.getHours() < hours || (now.getHours() === hours && now.getMinutes() < minutes)) return;
      const today = localDay(now);
      if (lastNotifiedDay.current === today) return;
      try {
        if (localStorage.getItem(sentKey) === today) {
          lastNotifiedDay.current = today;
          return;
        }
        localStorage.setItem(sentKey, today);
        lastNotifiedDay.current = today;
      } catch {
        lastNotifiedDay.current = today;
        setNotice(tr('reminder:inAppFallback'));
        return;
      }

      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(tr('reminder:title'), { body: reminderMessage(missingWorklog, unsubmittedDrafts) });
          setNotice('');
          return;
        } catch {
          setNotificationState('unsupported');
        }
      }
      setNotice(reminderMessage(missingWorklog, unsubmittedDrafts));
    };

    check();
    timer = window.setInterval(check, 30_000);
    return () => { if (timer !== undefined) window.clearInterval(timer); };
  }, [settings.enabled, settings.time, missingWorklog, unsubmittedDrafts]);

  async function enableNotifications() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationState('unsupported');
      setNotice(tr('reminder:inAppFallback'));
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      setNotificationState(permission === 'granted' ? 'available' : permission);
      setNotice(permission === 'granted' ? tr('reminder:notificationsEnabled') : tr('reminder:inAppFallback'));
    } catch {
      setNotificationState('unsupported');
      setNotice(tr('reminder:inAppFallback'));
    }
  }

  return <section className="worklog-reminders" aria-labelledby="worklog-reminders-title">
    <div className="worklog-reminders-heading">
      {settings.enabled ? <Bell aria-hidden="true" /> : <BellOff aria-hidden="true" />}
      <div><h2 id="worklog-reminders-title">{tr('reminder:title')}</h2><p>{tr('reminder:description')}</p></div>
    </div>
    <label className="worklog-reminders-toggle">
      <input type="checkbox" checked={settings.enabled} onChange={(event) => setSettings((current) => ({ ...current, enabled: event.target.checked }))} />
      {tr('reminder:enabled')}
    </label>
    <label className="worklog-reminders-time">{tr('reminder:time')}
      <input type="time" value={settings.time} disabled={!settings.enabled} onChange={(event) => setSettings((current) => ({ ...current, time: event.target.value || defaults.time }))} />
    </label>
    {notificationState !== 'available' && <button type="button" className="worklog-reminders-permission" onClick={enableNotifications}>{tr('reminder:enableNotifications')}</button>}
    {notificationState === 'denied' && <p className="worklog-reminders-hint">{tr('reminder:permissionDenied')}</p>}
    {(notice || (settings.enabled && notificationState !== 'available')) && <p className="worklog-reminders-hint" role="status">{notice || tr('reminder:inAppFallback')}</p>}
  </section>;
}
