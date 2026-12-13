import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { LoadState, useLoad } from '../../../../components/history';
import { Banner, Button, Card, Empty, Header, Row, Screen, Section, T, Tag } from '../../../../components/ui';
import { cancelOrder, getOrder, money, payOrder, verifyOrder, type Order } from '../../../../lib/shop';
import { syncNow } from '../../../../lib/sync';
import { color } from '../../../../theme';

const STATUS: Record<Order['status'], { label: string; tone: 'green' | 'bronze' | 'grey' | 'red'; text: string }> = {
  pending: { label: 'Waiting for payment', tone: 'bronze', text: 'If you have just paid, this updates in a few seconds.' },
  paid: { label: 'Paid', tone: 'green', text: 'Thank you. We will be in touch about your order.' },
  fulfilled: { label: 'Delivered', tone: 'green', text: 'This order is complete.' },
  failed: { label: 'Payment failed', tone: 'red', text: 'Nothing was charged for this order, or the amount did not match. Contact us if money left your account.' },
  cancelled: { label: 'Cancelled', tone: 'grey', text: '' },
};

/** Order status. Paystack sends buyers back here after checkout, so it checks the payment on arrival. */
export default function OrderPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [checking, setChecking] = useState(true);
  const { data: o, error, loading, reload } = useLoad(() => getOrder(id), [id]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      for (let i = 0; i < 4 && live; i++) {
        const s = await verifyOrder(id).catch(() => 'pending');
        if (s !== 'pending') break;
        await new Promise((r) => setTimeout(r, 2500));
      }
      if (live) { setChecking(false); reload(); void syncNow(); }
    })();
    return () => { live = false; };
  }, [id, reload]);

  if (!loading && !error && !o) return <Screen><Empty icon="cart" title="Order not found" body="It may belong to another account." action="Store" onAction={() => router.replace('/store')} /></Screen>;
  const st = o ? STATUS[o.status] : null;

  return (
    <Screen footer={o?.status === 'pending' ? (
      <View style={{ gap: 8 }}>
        <Button title="Pay now" onPress={async () => { try { await payOrder(o.id); reload(); } catch (e) { setErr((e as Error).message); } }} />
        <Button title="Cancel order" kind="ghost" small onPress={async () => { await cancelOrder(o.id).catch((e) => setErr((e as Error).message)); reload(); }} />
      </View>
    ) : <Button title="Back to the store" kind="secondary" onPress={() => router.replace('/store')} />}>
      <Header back="Orders" title="Your order" sub={o ? `Reference ${o.reference}` : undefined} />
      {err ? <Banner tone="red"><T v="body">{err}</T></Banner> : null}
      <LoadState loading={loading} error={error} empty={!o}>
        {o && st ? (
          <View>
            <Card style={{ borderColor: st.tone === 'green' ? color.emerald : color.line }}>
              <Row style={{ justifyContent: 'space-between' }}><Tag label={checking && o.status === 'pending' ? 'Checking payment…' : st.label} tone={st.tone} /><T v="caption">{new Date(o.created_at).toLocaleDateString()}</T></Row>
              <T v="body" style={{ marginTop: 8 }}>{st.text}</T>
              {o.fulfilment_note ? <T v="caption" style={{ marginTop: 6 }}>{o.fulfilment_note}</T> : null}
            </Card>
            <Section title="Items">
              <Card style={{ paddingVertical: 4 }}>
                {o.items.map((it, i) => (
                  <Row key={i} style={{ minHeight: 52, justifyContent: 'space-between' }}>
                    <View style={{ flex: 1 }}><T v="h3" style={{ fontSize: 15 }}>{it.qty} × {it.title}</T><T v="caption">{Object.values(it.options ?? {}).join(' · ')}</T></View>
                    <T v="body">{money(it.unit_amount * it.qty, o.currency)}</T>
                  </Row>
                ))}
                {o.delivery_fee ? <Row style={{ minHeight: 40, justifyContent: 'space-between' }}><T v="body">Delivery</T><T v="body">{money(o.delivery_fee, o.currency)}</T></Row> : null}
                <Row style={{ minHeight: 48, justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: color.line }}><T v="h3">Total</T><T v="h2">{money(o.total, o.currency)}</T></Row>
              </Card>
            </Section>
            {o.delivery ? (
              <Section title="Delivery to">
                <Card><T v="body">{o.delivery.name} · {o.delivery.phone}</T><T v="muted">{o.delivery.address}, {o.delivery.city}, {o.delivery.state}</T></Card>
              </Section>
            ) : null}
          </View>
        ) : null}
      </LoadState>
    </Screen>
  );
}
