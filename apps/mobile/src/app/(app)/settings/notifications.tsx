import { useState } from 'react';
import { View } from 'react-native';
import { Banner, Button, Chips, Header, Screen, T, Toggle } from '../../../components/ui';
import { askPermission, notificationsSupported, scheduleTodayInHistory } from '../../../lib/notify';
import { useStore } from '../../../lib/store';
import { SUBJECTS } from '../../../lib/subjects';

const TIMES = [6, 7, 8, 12, 18, 20];

export default function NotificationSettings() {
  const { notify, setNotify } = useStore();
  const [msg, setMsg] = useState<{ tone: 'green' | 'red'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true); setMsg(null);
    if (notify.enabled && !(await askPermission())) {
      setNotify({ enabled: false });
      setMsg({ tone: 'red', text: 'Notifications are switched off for Nexuss. Turn them on in your phone settings, then try again.' });
    } else {
      const n = await scheduleTodayInHistory().catch(() => 0);
      setMsg({ tone: 'green', text: notify.enabled ? `Saved. ${n} ${n === 1 ? 'message is' : 'messages are'} set for the coming week.` : 'Saved. Daily messages are off.' });
    }
    setBusy(false);
  };

  if (!notificationsSupported) {
    return <Screen><Header back="Back" title="Today in History" /><Banner><T v="body">Daily messages work in the Nexuss phone app. On the web, open Today in History any time.</T></Banner></Screen>;
  }
  return (
    <Screen footer={<Button title="Save" onPress={save} busy={busy} />}>
      <Header back="Back" title="Today in History" sub="Choose what we remind you about." />
      {msg ? <Banner tone={msg.tone}><T v="body">{msg.text}</T></Banner> : null}
      <Toggle label="Daily message" sub="One a day at most, and none on days with nothing in your subjects" value={notify.enabled} onChange={(v) => setNotify({ enabled: v })} />
      <Toggle label="Dates from my family tree" sub="Births and passings on this day" value={notify.familyDates} onChange={(v) => setNotify({ familyDates: v })} />
      <View style={{ height: 16 }} />
      <Chips label="Time" value={String(notify.hour)} onChange={(h) => setNotify({ hour: +h, minute: 0 })}
        options={TIMES.map((h) => ({ value: String(h), label: `${h % 12 || 12}:00 ${h < 12 ? 'AM' : 'PM'}` }))} />
      <Chips label="Subjects I follow (none chosen means all)" value={notify.subjects}
        onChange={(s) => setNotify({ subjects: notify.subjects.includes(s) ? notify.subjects.filter((x) => x !== s) : [...notify.subjects, s] })}
        options={SUBJECTS.map((s) => ({ value: s.id, label: s.label }))} />
    </Screen>
  );
}
