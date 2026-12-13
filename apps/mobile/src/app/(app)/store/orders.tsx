import { router } from 'expo-router';
import { LoadState, useLoad } from '../../../components/history';
import { Card, Empty, Header, Row, Screen, T, Tag } from '../../../components/ui';
import { money, myOrders } from '../../../lib/shop';

const LABEL = { pending: ['Waiting for payment', 'bronze'], paid: ['Paid', 'green'], fulfilled: ['Delivered', 'green'], failed: ['Payment failed', 'red'], cancelled: ['Cancelled', 'grey'] } as const;

export default function Orders() {
  const { data, error, loading } = useLoad(myOrders);
  return (
    <Screen>
      <Header back="Store" title="My orders" />
      <LoadState loading={loading} error={error} empty={!data}>
        {data?.length ? data.map((o) => (
          <Card key={o.id} onPress={() => router.push(`/store/order/${o.id}`)} style={{ marginBottom: 10 }} accessibilityLabel={`Order ${o.reference}`}>
            <Row style={{ justifyContent: 'space-between' }}><T v="caption">{new Date(o.created_at).toLocaleDateString()}</T><Tag label={LABEL[o.status][0]} tone={LABEL[o.status][1]} /></Row>
            <T v="h3" style={{ marginTop: 6 }}>{o.items.map((i) => `${i.qty} × ${i.title}`).join(', ')}</T>
            <T v="body" style={{ marginTop: 2 }}>{money(o.total, o.currency)}</T>
          </Card>
        )) : data ? <Empty icon="cart" title="No orders yet" body="Orders you place in the store appear here." action="Go to the store" onAction={() => router.replace('/store')} /> : null}
      </LoadState>
    </Screen>
  );
}
