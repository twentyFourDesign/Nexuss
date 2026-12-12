import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { LoadState, useLoad } from '../../../components/history';
import { Button, Card, Chips, Empty, Header, Row, Screen, Serif, T } from '../../../components/ui';
import { listProducts, money, priceOf } from '../../../lib/shop';
import { useStore } from '../../../lib/store';
import { color } from '../../../theme';

export default function ProductPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { currency, cart, _patch } = useStore();
  const { data, error, loading } = useLoad(listProducts);
  const p = data?.find((x) => x.id === id);
  const [opts, setOpts] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(1);

  if (data && !p) return <Screen><Empty icon="cart" title="Not available" body="This item is no longer in the store." action="Back to the store" onAction={() => router.replace('/store')} /></Screen>;
  const price = p ? priceOf(p, currency) : null;
  const chosen = (name: string, values: string[]) => opts[name] ?? values[0];

  const add = () => {
    if (!p) return;
    const options = Object.fromEntries(p.options.map((o) => [o.name, chosen(o.name, o.values)]));
    const same = (c: (typeof cart)[number]) => c.product_id === p.id && JSON.stringify(c.options) === JSON.stringify(options);
    const next = cart.some(same) ? cart.map((c) => (same(c) ? { ...c, qty: Math.min(20, c.qty + qty) } : c)) : [...cart, { product_id: p.id, qty, options }];
    _patch({ cart: next });
    router.push('/store/cart');
  };

  return (
    <Screen footer={p ? <Button title={price != null ? `Add to cart · ${money(price * qty, currency)}` : `Not sold in ${currency}`} onPress={add} disabled={price == null} /> : undefined}>
      <Header back="Store" title="" />
      <LoadState loading={loading} error={error} empty={!p}>
        {p ? (
          <View>
            <Serif size={26}>{p.title}</Serif>
            <T v="h2" style={{ color: color.emerald, marginTop: 6 }}>{price != null ? money(price, currency) : '-'}</T>
            <T v="body" style={{ marginTop: 10 }}>{p.description}</T>
            <View style={{ height: 16 }} />
            {p.options.map((o) => (
              <Chips key={o.name} label={o.name} value={chosen(o.name, o.values)} onChange={(v) => setOpts((x) => ({ ...x, [o.name]: v }))} options={o.values.map((v) => ({ value: v, label: v }))} />
            ))}
            {p.kind !== 'plan' ? (
              <Row style={{ marginTop: 4 }}>
                <T v="label" style={{ flex: 1 }}>Quantity</T>
                <Button title="-" kind="secondary" small onPress={() => setQty((q) => Math.max(1, q - 1))} style={{ width: 44 }} />
                <T v="h2" style={{ width: 40, textAlign: 'center' }}>{qty}</T>
                <Button title="+" kind="secondary" small onPress={() => setQty((q) => Math.min(20, q + 1))} style={{ width: 44 }} />
              </Row>
            ) : null}
            {p.physical ? <Card style={{ marginTop: 16 }}><T v="caption">We print from your family tree after payment and send you a proof to approve before printing. Delivery in 7 to 10 working days.</T></Card> : null}
          </View>
        ) : null}
      </LoadState>
    </Screen>
  );
}
