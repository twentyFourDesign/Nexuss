import { router } from 'expo-router';
import { useState } from 'react';
import { LoadState, PostCard, useLoad } from '../../../components/history';
import { Banner, Button, Chips, Empty, Header, Screen, T } from '../../../components/ui';
import { listPosts, toggleReaction } from '../../../lib/timeline';
import { useStore } from '../../../lib/store';

export default function Timeline() {
  const mode = useStore((s) => s.mode);
  const [view, setView] = useState<'public' | 'mine'>('public');
  const { data, error, loading, reload } = useLoad(() => listPosts(view), [view]);
  const react = async (id: string) => {
    const p = data?.find((x) => x.id === id);
    if (p) { await toggleReaction(p).catch(() => {}); reload(); }
  };
  return (
    <Screen>
      <Header back="Back" title="Timeline" sub="Stories families have chosen to share publicly."
        right={<Button title="Share" icon="share" small onPress={() => router.push('/archive')} style={{ paddingHorizontal: 14 }} />} />
      <Chips value={view} onChange={setView} options={[{ value: 'public', label: 'Everyone' }, { value: 'mine', label: 'My shared posts' }]} />
      <Banner icon="lock"><T v="caption">Names of living relatives are replaced with initials on every public post.</T></Banner>
      <LoadState loading={loading} error={error} empty={!data}>
        {data?.length ? data.map((p) => <PostCard key={p.id} p={p} onReact={() => react(p.id)} />) : data ? (
          <Empty icon="share" title={view === 'mine' ? 'You have not shared anything' : 'Nothing shared yet'} body="Open a story in your archive and choose Share to Timeline." action="Go to your archive" onAction={() => router.push('/archive')} />
        ) : null}
      </LoadState>
      {mode !== 'cloud' ? <T v="caption">Sample posts for design review.</T> : null}
    </Screen>
  );
}
