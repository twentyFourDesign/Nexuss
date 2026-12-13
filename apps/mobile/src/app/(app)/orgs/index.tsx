import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { LoadState, useLoad } from '../../../components/history';
import { OrgMark, StatusTag } from '../../../components/orgs';
import { Button, Card, Empty, Field, Header, Row, Screen, Section, T } from '../../../components/ui';
import { directory, myOrgs, ROLE_LABEL, typeLabel } from '../../../lib/orgs';
import { useStore } from '../../../lib/store';

export default function Orgs() {
  const mode = useStore((s) => s.mode);
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const { data, error, loading } = useLoad(async () => ({ all: await directory(search), mine: await myOrgs() }), [search]);
  const card = (o: { id: string; name: string; type: Parameters<typeof typeLabel>[0]; city: string | null; founded_year: number | null; verification_status: Parameters<typeof StatusTag>[0]['s'] }, extra?: string) => (
    <Card key={o.id} onPress={() => router.push(`/orgs/${o.id}`)} style={{ marginBottom: 10 }} accessibilityLabel={o.name}>
      <Row gap={12}>
        <OrgMark org={o} size={48} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="h3" numberOfLines={1}>{o.name}</T>
          <T v="caption">{[typeLabel(o.type), o.city, o.founded_year ? `since ${o.founded_year}` : null, extra].filter(Boolean).join(' · ')}</T>
          <View style={{ marginTop: 6 }}><StatusTag s={o.verification_status} /></View>
        </View>
      </Row>
    </Card>
  );
  return (
    <Screen>
      <Header back="Back" title="Organizations" sub="Companies, associations, NGOs and government bodies sharing their history." />
      <Row style={{ flexWrap: 'wrap', marginBottom: 12 }}>
        <Button title="Create an organization page" icon="plus" onPress={() => router.push('/orgs/new')} style={{ flexGrow: 1, flexBasis: 220 }} />
        {mode === 'cloud' ? <Button title="Join a team" kind="secondary" onPress={() => router.push('/orgs/join')} style={{ flexGrow: 1, flexBasis: 140 }} /> : null}
      </Row>
      <LoadState loading={loading} error={error} empty={!data}>
        {data?.mine.length ? <Section title="Your organizations">{data.mine.map((o) => card(o, `you are ${ROLE_LABEL[o.role].toLowerCase()}`))}</Section> : null}
        <Section title="Directory">
          <Field label="Search" value={q} onChangeText={setQ} placeholder="Organization name" returnKeyType="search" onSubmitEditing={() => setSearch(q.trim())} />
          {data?.all.length ? data.all.map((o) => card(o)) : data ? <Empty icon="bank" title="No organizations found" body="Only verified organizations are listed." /> : null}
        </Section>
      </LoadState>
      <T v="caption">Organizations share their own history and dates. They can never see family trees.</T>
    </Screen>
  );
}
