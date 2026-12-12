import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { LoadState, useLoad } from '../../../../components/history';
import { OrgMark } from '../../../../components/orgs';
import { Banner, Button, Card, Field, Header, ListRow, Row, Screen, Section, T } from '../../../../components/ui';
import { getOrg, ORG_TYPES, proofLink, verifyOrg } from '../../../../lib/orgs';

export default function AdminOrg() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, loading } = useLoad(() => getOrg(id), [id]);
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const o = data?.org;
  const t = ORG_TYPES.find((x) => x.id === o?.type);
  const decide = async (d: 'verified' | 'declined' | 'unverified') => {
    try { await verifyOrg(id, d, note.trim() || null); router.replace('/admin'); } catch (e) { setErr((e as Error).message); }
  };
  const rows: [string, string | null | undefined][] = o ? [['Type', t?.label], ['Registration number', o.reg_number], ['Official email', o.official_email], ['Requested by', o.contact_role], ['Officers or notes', o.proof_note], ['City', o.city]] : [];
  return (
    <Screen footer={
      <View style={{ gap: 8 }}>
        <Row><Button title="Verify" onPress={() => decide('verified')} style={{ flex: 1.3 }} /><Button title="Ask for more" kind="secondary" onPress={() => decide('unverified')} style={{ flex: 1 }} /></Row>
        <Button title="Decline" kind="danger" small onPress={() => decide('declined')} />
      </View>
    }>
      <Header back="Queue" title="Verify organization" />
      <LoadState loading={loading} error={error} empty={!o}>
        {o ? (
          <View>
            <Row gap={12}><OrgMark org={o} /><View style={{ flex: 1 }}><T v="h2">{o.name}</T><T v="caption">Needs: {t?.proof}</T></View></Row>
            <Section title="Details">
              <Card style={{ paddingVertical: 4 }}>{rows.map(([k, v]) => <ListRow key={k} title={v || '-'} sub={k} />)}</Card>
            </Section>
            {o.proof_path ? <Button title="Open proof document" kind="secondary" icon="file" onPress={async () => { const u = await proofLink(o.proof_path!); if (u) Linking.openURL(u); }} style={{ marginTop: 12 }} /> : <Banner tone="red"><T v="body">No document uploaded.</T></Banner>}
            <Section title="Check">
              <T v="body">Name matches the CAC record or official source · Email domain belongs to the organization · The requester works there</T>
            </Section>
            {err ? <Banner tone="red"><T v="body">{err}</T></Banner> : null}
            <Field label="Note to the organization" value={note} onChangeText={setNote} multiline placeholder="Needed when asking for more or declining" />
          </View>
        ) : null}
      </LoadState>
    </Screen>
  );
}
