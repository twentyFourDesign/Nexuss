import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { DateBox, EntryCard, LoadState, useLoad } from '../../../components/history';
import { PersonAvatar } from '../../../components/media';
import { Card, Empty, Header, Icon, ListRow, Row, Screen, Section, T } from '../../../components/ui';
import { MONTH_NAMES } from '../../../lib/dates';
import { familyDatesOn } from '../../../lib/familyDates';
import { fullName } from '../../../lib/family';
import { onThisDay } from '../../../lib/history';
import { notificationsSupported } from '../../../lib/notify';
import { usePeople, useStore } from '../../../lib/store';
import { color } from '../../../theme';

export default function Today() {
  const [offset, setOffset] = useState(0);
  const people = usePeople();
  const notify = useStore((s) => s.notify);
  const base = new Date();
  const day = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
  const m = day.getMonth() + 1, d = day.getDate();
  const { data, error, loading } = useLoad(() => onThisDay(m, d), [m, d]);
  const fam = familyDatesOn(m, d, people);
  const label = offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : offset === -1 ? 'Yesterday' : `${d} ${MONTH_NAMES[m - 1]}`;

  const nav = (dir: -1 | 1) => (
    <Pressable accessibilityRole="button" accessibilityLabel={dir < 0 ? 'Previous day' : 'Next day'} onPress={() => setOffset((o) => o + dir)}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: color.sand }}>
      <Icon name={dir < 0 ? 'back' : 'chev'} />
    </Pressable>
  );

  return (
    <Screen>
      <Header back="Back" title="Today in History" sub={`Memorable dates for ${d} ${MONTH_NAMES[m - 1]}`}
        right={notificationsSupported ? <Pressable accessibilityRole="button" accessibilityLabel="Notification settings" onPress={() => router.push('/settings/notifications')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="bell" color={notify.enabled ? color.emerald : color.muted} />
        </Pressable> : undefined} />
      <Row style={{ justifyContent: 'space-between', marginBottom: 14 }}>
        {nav(-1)}
        <Row gap={10}><DateBox e={{ day: d, month: m, year: null }} size={44} /><T v="h2">{label}</T></Row>
        {nav(1)}
      </Row>

      {fam.length ? (
        <Card style={{ backgroundColor: color.bronzeTint, borderColor: color.bronzeTint, marginBottom: 12, paddingVertical: 6 }}>
          <T v="label" style={{ marginTop: 8 }}>In your family</T>
          {fam.map((f) => (
            <ListRow key={f.person.id + f.kind} title={`${fullName(f.person)} was ${f.kind}`} sub={String(f.year)} onPress={() => router.push(`/person/${f.person.id}`)}
              right={<PersonAvatar person={f.person} size={32} />} />
          ))}
        </Card>
      ) : null}

      <LoadState loading={loading} error={error} empty={!data}>
        {data?.length ? data.map((e) => <EntryCard key={e.id} e={e} />) : data ? (
          <Empty icon="cal" title="Nothing listed for this day yet" body="Know something that happened on this date? Suggest it, with a source." action="Suggest a date" onAction={() => router.push('/history/submit')} />
        ) : null}
      </LoadState>

      {notificationsSupported && !notify.enabled ? (
        <Section title="Get it every morning">
          <ListRow icon="bell" title="Turn on Today in History" sub="One message a day, only for the subjects you choose" onPress={() => router.push('/settings/notifications')} />
        </Section>
      ) : null}
      <View style={{ height: 12 }} />
    </Screen>
  );
}
