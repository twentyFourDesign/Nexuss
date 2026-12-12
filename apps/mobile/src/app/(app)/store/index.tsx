import { router } from 'expo-router';
import { View } from 'react-native';
import { LoadState, useLoad } from '../../../components/history';
import { Button, Card, Chips, Header, Icon, Row, Screen, Section, Serif, T, Tag, useWide } from '../../../components/ui';
import { listProducts, money, priceOf, type Product } from '../../../lib/shop';
import { useStore } from '../../../lib/store';
import { color } from '../../../theme';

const ICON = { poster: 'tree', book: 'book', program: 'file', reunion: 'users', plan: 'star' } as const;

export default function Store() {
  const wide = useWide();
  const { cart, currency, mode, plan, _patch } = useStore();
  const { data, error, loading } = useLoad(listProducts);
  const items = (data ?? []).filter((p) => p.kind !== 'plan');
  const count = cart.reduce((n, c) => n + c.qty, 0);

  const tile = (p: Product) => {
    const price = priceOf(p, currency);
    return (
      <Card key={p.id} onPress={() => router.push(`/store/${p.id}`)} style={{ width: wide ? '48.8%' : '100%', marginBottom: 10 }} accessibilityLabel={p.title}>
        <Row gap={12} style={{ alignItems: 'flex-start' }}>
          <View style={{ width: 56, height: 56, borderRadius: 12, backgroundColor: color.bronzeTint, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={ICON[p.kind]} size={26} color={color.bronzeDark} />
          </View>
          <View style={{ flex: 1 }}>
            <Serif size={17}>{p.title}</Serif>
            <T v="caption" numberOfLines={2} style={{ marginTop: 2 }}>{p.description}</T>
            <T v="h3" style={{ marginTop: 6, color: color.emerald }}>{price != null ? `From ${money(price, currency)}` : `Not sold in ${currency}`}</T>
          </View>
        </Row>
      </Card>
    );
  };

  return (
    <Screen>
      <Header back="Back" title="Store" sub="Turn your family tree into things to hold."
        right={<Button title={count ? `Cart (${count})` : 'Cart'} icon="cart" small kind={count ? 'primary' : 'secondary'} onPress={() => router.push('/store/cart')} style={{ paddingHorizontal: 14 }} />} />
      <Chips value={currency} onChange={(c) => _patch({ currency: c })} options={[{ value: 'NGN', label: 'Pay in Naira' }, { value: 'USD', label: 'Paying from abroad (USD)' }]} />
      <Card onPress={() => router.push('/store/plans')} style={{ backgroundColor: color.emerald, borderColor: color.emerald, marginBottom: 6 }} accessibilityLabel="Plans">
        <Row>
          <View style={{ flex: 1 }}>
            <T v="eyebrow" style={{ color: color.sand }}>{plan ? `Your plan: ${plan.plan === 'family' ? 'Family' : 'Plus'}` : 'Free plan'}</T>
            <Serif size={18} style={{ color: color.white, marginTop: 4 }}>{plan ? `Active until ${new Date(plan.expires_at).toLocaleDateString()}` : 'Unlimited people, all hints and photo restoration with Plus'}</Serif>
          </View>
          <Icon name="chev" color={color.white} />
        </Row>
      </Card>
      <LoadState loading={loading} error={error} empty={!data}>
        <Section title="Keepsakes and ceremonies">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>{items.map(tile)}</View>
        </Section>
      </LoadState>
      <Row gap={8} style={{ marginTop: 10 }}>
        <Icon name="truck" size={18} color={color.muted} />
        <T v="caption" style={{ flex: 1 }}>Delivery across Nigeria. Relatives abroad can pay in dollars and send to a Nigerian address.</T>
      </Row>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        {mode === 'cloud' ? <Button title="My orders" kind="secondary" small onPress={() => router.push('/store/orders')} style={{ flex: 1 }} /> : null}
      </View>
      <View style={{ marginTop: 8 }}><Tag label="Sample prices for design review" tone="grey" /></View>
    </Screen>
  );
}
