import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { EntryCard, LoadState, useLoad } from '../../../components/history';
import { Banner, Button, Card, Chips, Empty, Header, Row, Screen, T } from '../../../components/ui';
import { openReports, resolveReport, reviewQueue, type Report } from '../../../lib/history';
import { useStore } from '../../../lib/store';
import { pendingOrgs, typeLabel } from '../../../lib/orgs';
import { OrgMark } from '../../../components/orgs';

/** Nexuss admins: entries waiting for review, and reports from users. */
export default function Admin() {
  const isAdmin = useStore((s) => s.isAdmin);
  const [tab, setTab] = useState<'queue' | 'reports' | 'orgs'>('queue');
  const { data, error, loading, reload } = useLoad(async () => ({ queue: await reviewQueue(), reports: await openReports(), orgs: await pendingOrgs() }));
  const [err, setErr] = useState<string | null>(null);

  if (!isAdmin) return <Screen><Empty icon="lock" title="Admins only" body="This area is for Nexuss editors who review history entries." /></Screen>;

  const act = async (r: Report, remove: boolean) => { setErr(null); try { await resolveReport(r.id, remove ? r : undefined); reload(); } catch (e) { setErr((e as Error).message); } };

  return (
    <Screen>
      <Header back="Back" title="Review queue" sub="Nothing goes public until an admin approves it." right={<Button title="Post an entry" icon="plus" small onPress={() => router.push('/history/submit')} style={{ paddingHorizontal: 14 }} />} />
      <Chips value={tab} onChange={setTab} options={[{ value: 'queue', label: `Pending ${data?.queue.length ?? ''}` }, { value: 'reports', label: `Reports ${data?.reports.length ?? ''}` }, { value: 'orgs', label: `Organizations ${data?.orgs.length ?? ''}` }]} />
      {err ? <Banner tone="red"><T v="body">{err}</T></Banner> : null}
      <LoadState loading={loading} error={error} empty={!data}>
        {tab === 'orgs' ? (
          data?.orgs.length ? data.orgs.map((o) => (
            <Card key={o.id} onPress={() => router.push(`/admin/org/${o.id}`)} style={{ marginBottom: 10 }} accessibilityLabel={o.name}>
              <Row gap={12}><OrgMark org={o} size={44} /><View style={{ flex: 1 }}><T v="h3">{o.name}</T><T v="caption">{typeLabel(o.type)} · waiting since {new Date(o.created_at).toLocaleDateString()}</T></View></Row>
            </Card>
          )) : <Empty icon="bank" title="No organizations waiting" body="Verification requests appear here." />
        ) : tab === 'queue' ? (
          data?.queue.length ? data.queue.map((e) => (
            <View key={e.id}>
              <T v="caption" style={{ marginBottom: 4 }}>Waiting since {new Date(e.created_at).toLocaleDateString()} · {e.sources.length} {e.sources.length === 1 ? 'source' : 'sources'}</T>
              <EntryCard e={e} />
              <Button title="Review" small onPress={() => router.push(`/admin/${e.id}`)} style={{ marginTop: -4, marginBottom: 16 }} />
            </View>
          )) : <Empty icon="check" title="Nothing waiting" body="Every suggestion has been reviewed." />
        ) : data?.reports.length ? data.reports.map((r) => (
          <Card key={r.id} style={{ marginBottom: 10 }}>
            <T v="eyebrow">{r.target_type} · {new Date(r.created_at).toLocaleDateString()}</T>
            <T v="body" style={{ marginTop: 4 }}>{r.reason}</T>
            <Row style={{ marginTop: 10 }}>
              {r.target_type === 'post' ? <Button title="Open" kind="secondary" small onPress={() => router.push(`/timeline/${r.target_id}`)} style={{ flex: 1 }} /> : null}
              <Button title="Keep it" kind="secondary" small onPress={() => act(r, false)} style={{ flex: 1 }} />
              {r.target_type !== 'entry' ? <Button title="Remove it" kind="danger" small onPress={() => act(r, true)} style={{ flex: 1 }} /> : null}
            </Row>
          </Card>
        )) : <Empty icon="flag" title="No open reports" body="Reports from users appear here." />}
      </LoadState>
    </Screen>
  );
}
