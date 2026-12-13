import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { ConfirmDelete } from '../../../components/forms';
import { SyncPill } from '../../../components/SyncPill';
import { Avatar, Banner, Button, Card, Header, ListRow, Screen, Section, T, Tag } from '../../../components/ui';
import { lifespan } from '../../../lib/dates';
import { fullName, initials } from '../../../lib/family';
import { usePeople, useRecords, useStore } from '../../../lib/store';
import { syncNow } from '../../../lib/sync';
import { supabase } from '../../../lib/supabase';

const ROLE = { owner: 'Owner', editor: 'Editor', viewer: 'Viewer' } as const;

export default function You() {
  const st = useStore();
  const { mode, email, selfId, people: byId, treeName, members, outbox, lastSyncedAt, syncError, role } = st;
  const me = selfId ? byId[selfId] : undefined;
  const people = usePeople();
  const records = useRecords();
  const [busy, setBusy] = useState(false);

  const signOut = async () => {
    if (mode === 'cloud') await supabase?.auth.signOut().catch(() => {});
    st.reset();
    router.replace('/start');
  };

  return (
    <Screen>
      <Header title="You" />
      {me ? (
        <Card onPress={() => router.push(`/person/${me.id}`)} accessibilityLabel="Open your profile">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar label={initials(me)} size={56} />
            <View style={{ flex: 1 }}>
              <T v="h2">{fullName(me)}</T>
              <T v="caption">{[lifespan(me.birth_date, null, true), email].filter(Boolean).join(' · ') || 'Your place in the tree'}</T>
            </View>
          </View>
        </Card>
      ) : null}

      <Section title="Family circle">
        <Card style={{ paddingVertical: 4 }}>
          <ListRow icon="tree" title={treeName} sub={`${people.length} people · ${records.length} records · you are ${ROLE[role].toLowerCase()}`} />
          {members.map((m) => (
            <ListRow key={m.user_id} icon="user" title={m.user_id === st.userId ? `${m.display_name ?? 'You'} (you)` : m.display_name ?? 'Family member'} right={<Tag label={ROLE[m.role]} tone={m.role === 'owner' ? 'green' : 'bronze'} />} />
          ))}
        </Card>
        <T v="caption" style={{ marginTop: 6 }}>Inviting relatives to edit with you comes in the next release.</T>
      </Section>

      <Section title="Saving and sync">
        <Card>
          <SyncPill />
          {mode === 'cloud' ? (
            <View style={{ marginTop: 10, gap: 4 }}>
              <T v="body">{outbox.length ? `${outbox.length} change${outbox.length > 1 ? 's' : ''} saved on this device, waiting to send.` : 'Everything on this device is saved to your account.'}</T>
              {lastSyncedAt ? <T v="caption">Last synced {new Date(lastSyncedAt).toLocaleString()}</T> : null}
              {syncError ? <Banner tone="red" icon="refresh"><T v="caption">{syncError}</T></Banner> : null}
              <Button title="Sync now" kind="secondary" small busy={busy} onPress={async () => { setBusy(true); await syncNow(); setBusy(false); }} style={{ marginTop: 8 }} />
            </View>
          ) : (
            <T v="body" style={{ marginTop: 10 }}>You are exploring a sample family. Changes stay on this device and are cleared when you leave the demo.</T>
          )}
        </Card>
      </Section>

      <Section title="Account">
        {mode === 'cloud' && outbox.length ? (
          <Banner icon="wifi"><T v="caption">Signing out now would lose {outbox.length} unsent change{outbox.length > 1 ? 's' : ''}. Connect to the internet and sync first.</T></Banner>
        ) : null}
        {mode === 'cloud' ? (
          outbox.length ? <ConfirmDelete label="Sign out anyway" message="Unsent changes on this device will be lost." onConfirm={signOut} /> : <Button title="Sign out" kind="danger" onPress={signOut} />
        ) : (
          <Button title="Leave the demo" kind="secondary" onPress={signOut} />
        )}
      </Section>
    </Screen>
  );
}
