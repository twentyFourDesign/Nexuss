import { router } from 'expo-router';
import { LoadState, useLoad } from '../../../components/history';
import { Banner, Card, Empty, Header, Row, Screen, Serif, T, Tag } from '../../../components/ui';
import { formatDate } from '../../../lib/dates';
import { mySubmissions } from '../../../lib/history';
import { useStore } from '../../../lib/store';
import type { EntryStatus } from '../../../lib/types';

const STATUS: Record<EntryStatus, { label: string; tone: 'green' | 'bronze' | 'grey' | 'red'; hint: string }> = {
  pending: { label: 'Pending review', tone: 'bronze', hint: 'An admin will look at it, usually within 7 days.' },
  changes: { label: 'Needs changes', tone: 'red', hint: 'Read the note, edit it and resubmit.' },
  approved: { label: 'Approved', tone: 'green', hint: 'Live in Country history.' },
  declined: { label: 'Declined', tone: 'grey', hint: '' },
};

export default function Mine() {
  const mode = useStore((s) => s.mode);
  const { data, error, loading } = useLoad(mySubmissions);
  return (
    <Screen>
      <Header back="Back" title="My submissions" sub="Entries you suggested, and where each one is." />
      {mode !== 'cloud' ? <Banner><T v="body">Submissions need an account.</T></Banner> : null}
      <LoadState loading={loading} error={error} empty={!data}>
        {data?.length ? data.map((e) => (
          <Card key={e.id} style={{ marginBottom: 10 }} accessibilityLabel={e.title}
            onPress={() => router.push(e.status === 'changes' || e.status === 'pending' ? { pathname: '/history/submit', params: { id: e.id } } : `/history/${e.id}`)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="eyebrow">{formatDate(e.event_date) || 'No date'}</T>
              <Tag label={STATUS[e.status].label} tone={STATUS[e.status].tone} />
            </Row>
            <Serif size={17} style={{ marginTop: 4 }}>{e.title}</Serif>
            <T v="caption" style={{ marginTop: 4 }}>{e.review_note && e.status !== 'approved' ? `Admin: ${e.review_note}` : STATUS[e.status].hint}</T>
          </Card>
        )) : data ? <Empty icon="globe" title="Nothing submitted yet" body="Suggest an event, a person or a date that belongs in Nigeria's history." action="Suggest an entry" onAction={() => router.push('/history/submit')} /> : null}
      </LoadState>
    </Screen>
  );
}
