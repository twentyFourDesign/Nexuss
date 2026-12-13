import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { ConfirmDelete } from '../../../components/forms';
import { SyncPill } from '../../../components/SyncPill';
import { PersonAvatar } from '../../../components/media';
import { Banner, Button, Card, Header, ListRow, Screen, Section, T, Tag } from '../../../components/ui';
import { lifespan } from '../../../lib/dates';
import { fullName } from '../../../lib/family';
import { usePeople, useRecords, useStore } from '../../../lib/store';
import { switchTree, syncNow } from '../../../lib/sync';
import { supabase } from '../../../lib/supabase';

const ROLE = { owner: 'Owner', editor: 'Editor', viewer: 'Viewer' } as const;

export default function You() {
  const st = useStore();
  const { mode, email, selfId, people: byId, treeName, members, outbox, lastSyncedAt, syncError, role, trees, treeId, uploads } = st;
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
            <PersonAvatar person={me} size={56} />
            <View style={{ flex: 1 }}>
              <T v="h2">{fullName(me)}</T>
              <T v="caption">{[lifespan(me.birth_date, null, true), email].filter(Boolean).join(' · ') || 'Your place in the tree'}</T>
            </View>
          </View>
        </Card>
      ) : null}

      <Section title="Family circle">
        <Card style={{ paddingVertical: 4 }}>
          <ListRow icon="users" title={treeName} sub={`${people.length} people · ${records.length} records · ${members.length} ${members.length === 1 ? 'member' : 'members'} · you are ${ROLE[role].toLowerCase()}`} onPress={() => router.push('/circle')} />
          <ListRow icon="image" title="Photos" sub="Every photo in this family archive" onPress={() => router.push('/gallery')} />
          <ListRow icon="cart" title="Store and plans" sub={st.plan ? `${st.plan.plan === 'family' ? 'Family' : 'Plus'} plan` : 'Free plan'} onPress={() => router.push('/store')} />
          <ListRow icon="bank" title="Organizations" sub="Pages for companies, associations, NGOs and government" onPress={() => router.push('/orgs')} />
          <ListRow icon="bell" title="Today in History" sub="Daily memorable dates" onPress={() => router.push('/settings/notifications')} />
          <ListRow icon="star" title="About Nexuss" sub="Take the tour again" onPress={() => router.push({ pathname: '/welcome', params: { replay: '1' } })} />
          {st.isAdmin ? <ListRow icon="shield" title="Review queue" sub="Nexuss admin" onPress={() => router.push('/admin')} /> : null}
          {mode === 'cloud' ? <ListRow icon="plus" title="Join another family tree" sub="Enter a code a relative sent you" onPress={() => router.push('/join')} /> : null}
        </Card>
      </Section>

      {trees.length > 1 ? (
        <Section title="Your family trees">
          <Card style={{ paddingVertical: 4 }}>
            {trees.map((t) => (
              <ListRow key={t.id} icon="tree" title={t.name} sub={ROLE[t.role]}
                onPress={t.id === treeId ? undefined : async () => { setBusy(true); await switchTree(t.id); setBusy(false); router.navigate('/'); }}
                right={t.id === treeId ? <Tag label="Open now" /> : undefined} />
            ))}
          </Card>
        </Section>
      ) : null}

      <Section title="Saving and sync">
        <Card>
          <SyncPill />
          {mode === 'cloud' ? (
            <View style={{ marginTop: 10, gap: 4 }}>
              <T v="body">{outbox.length || uploads.length ? `${outbox.length + uploads.length} change${outbox.length + uploads.length > 1 ? 's' : ''} saved on this device, waiting to send.` : 'Everything on this device is saved to your account.'}</T>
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
