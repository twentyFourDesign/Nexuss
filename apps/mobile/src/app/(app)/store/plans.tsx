import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { LoadState, useLoad } from '../../../components/history';
import { Banner, Button, Card, Chips, Header, Icon, Row, Screen, Serif, T, Tag, useWide } from '../../../components/ui';
import { createOrder, listProducts, money, NEEDS_ACCOUNT, payOrder, priceOf } from '../../../lib/shop';
import { usePeople, useStore } from '../../../lib/store';
import { color } from '../../../theme';

const FEATURES: Record<'free' | 'plus' | 'family', string[]> = {
  free: ['Family tree for up to {limit} people', 'Stories, photos and recordings', 'Country history and Today in History'],
  plus: ['Unlimited people', 'All hints, including other families', 'Photo restoration (coming soon)', 'Priority printing in the store'],
  family: ['Everything in Plus', 'Up to 6 relatives share the plan', 'One payment for the whole family circle'],
};

export default function Plans() {
  const wide = useWide();
  const { currency, plan, freeLimit, mode, role, _patch } = useStore();
  const people = usePeople();
  const [period, setPeriod] = useState<'month' | 'year'>('year');
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const { data, error, loading } = useLoad(listProducts);
  const plans = (data ?? []).filter((p) => p.kind === 'plan' && (period === 'year' ? p.plan_months === 12 : p.plan_months === 1));

  const buy = async (productId: string) => {
    setBusy(productId); setErr(null);
    try { const id = await createOrder([{ product_id: productId, qty: 1, options: {} }], currency, null); await payOrder(id); router.replace(`/store/order/${id}`); }
    catch (e) { setErr((e as Error).message); setBusy(null); }
  };

  const col = (key: 'free' | 'plus' | 'family', title: string, price: string | null, productId: string | null) => (
    <Card key={key} style={{ flex: wide ? 1 : undefined, marginBottom: 10, borderColor: plan?.plan === key || (!plan && key === 'free') ? color.emerald : color.line, borderWidth: plan?.plan === key || (!plan && key === 'free') ? 2 : 1 }}>
      <Row style={{ justifyContent: 'space-between' }}><Serif size={20}>{title}</Serif>{plan?.plan === key || (!plan && key === 'free') ? <Tag label="Your plan" /> : null}</Row>
      <T v="h2" style={{ color: color.emerald, marginTop: 4 }}>{price ?? money(0, currency)}</T>
      <View style={{ marginTop: 10, gap: 6 }}>
        {FEATURES[key].map((f) => <Row key={f} gap={8} style={{ alignItems: 'flex-start' }}><Icon name="check" size={18} color={color.emerald} /><T v="body" style={{ flex: 1 }}>{f.replace('{limit}', String(freeLimit))}</T></Row>)}
      </View>
      {productId ? <Button title={plan?.plan === key ? 'Add more time' : `Choose ${title}`} onPress={() => buy(productId)} busy={busy === productId} disabled={mode !== 'cloud' || role === 'viewer'} style={{ marginTop: 14 }} /> : null}
    </Card>
  );
  const pick = (k: 'plus' | 'family') => plans.find((p) => p.plan === k);
  const label = (k: 'plus' | 'family') => { const p = pick(k); const v = p ? priceOf(p, currency) : null; return v != null ? `${money(v, currency)} ${period === 'year' ? 'a year' : 'a month'}` : null; };

  return (
    <Screen>
      <Header back="Back" title="Plans" sub={plan ? `${plan.plan === 'family' ? 'Family' : 'Plus'} plan until ${new Date(plan.expires_at).toLocaleDateString()}` : `Free plan · ${people.length} of ${freeLimit} people`} />
      {mode !== 'cloud' ? <Banner><T v="body">{NEEDS_ACCOUNT}</T></Banner> : null}
      {err ? <Banner tone="red"><T v="body">{err}</T></Banner> : null}
      <Row style={{ flexWrap: 'wrap' }}>
        <Chips value={period} onChange={setPeriod} options={[{ value: 'year', label: 'Yearly (2 months free)' }, { value: 'month', label: 'Monthly' }]} />
        <Chips value={currency} onChange={(c) => _patch({ currency: c })} options={[{ value: 'NGN', label: '₦' }, { value: 'USD', label: '$' }]} />
      </Row>
      <LoadState loading={loading} error={error} empty={!data}>
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 12 : 0 }}>
          {col('free', 'Free', null, null)}
          {col('plus', 'Plus', label('plus'), pick('plus')?.id ?? null)}
          {col('family', 'Family', label('family'), pick('family')?.id ?? null)}
        </View>
      </LoadState>
      <T v="caption" style={{ marginTop: 6 }}>Plans renew only when you pay again; nothing is charged automatically. Sample prices for design review.</T>
    </Screen>
  );
}
