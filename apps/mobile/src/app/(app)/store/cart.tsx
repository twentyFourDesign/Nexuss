import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLoad } from '../../../components/history';
import { Banner, Button, Card, Chips, Empty, Field, Header, Row, Screen, Section, T } from '../../../components/ui';
import { fullName } from '../../../lib/family';
import { cartTotals, createOrder, listProducts, money, NEEDS_ACCOUNT, payOrder, priceOf, STATES } from '../../../lib/shop';
import { useStore } from '../../../lib/store';
import { color } from '../../../theme';

export default function Cart() {
  const { cart, currency, _patch, mode, selfId, people } = useStore();
  const { data: products } = useLoad(listProducts);
  const me = selfId ? people[selfId] : undefined;
  const [name, setName] = useState(me ? fullName(me) : '');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState<string>('Lagos');
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const list = products ?? [];
  const t = cartTotals(cart, list, currency, state);
  const setQty = (i: number, q: number) => _patch({ cart: q <= 0 ? cart.filter((_, j) => j !== i) : cart.map((c, j) => (j === i ? { ...c, qty: Math.min(20, q) } : c)) });

  if (!cart.length) return <Screen><Header back="Store" title="Your cart" /><Empty icon="cart" title="Your cart is empty" body="Posters, family books, ceremony programmes and reunion kits." action="Go to the store" onAction={() => router.replace('/store')} /></Screen>;

  const pay = async () => {
    const e: Record<string, string> = {};
    if (t.physical) {
      if (!name.trim()) e.name = 'Who should receive it?';
      if (!/^\+?[\d\s-]{7,}$/.test(phone.trim())) e.phone = 'A phone number the courier can call.';
      if (address.trim().length < 6) e.address = 'House number and street.';
      if (!city.trim()) e.city = 'Town or city.';
    }
    if (t.unavailable) e.form = `Something in your cart is not sold in ${currency}. Remove it or switch currency.`;
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const id = await createOrder(cart, currency, t.physical ? { name: name.trim(), phone: phone.trim(), address: address.trim(), city: city.trim(), state } : null);
      _patch({ cart: [] });
      await payOrder(id);
      router.replace(`/store/order/${id}`);
    } catch (x) { setErr({ form: (x as Error).message }); setBusy(false); }
  };

  return (
    <Screen footer={<Button title={`Pay ${money(t.total, currency)} with Paystack`} onPress={pay} busy={busy} disabled={mode !== 'cloud'} />}>
      <Header back="Store" title="Your cart" />
      {mode !== 'cloud' ? <Banner><T v="body">{NEEDS_ACCOUNT}</T></Banner> : null}
      {err.form ? <Banner tone="red"><T v="body">{err.form}</T></Banner> : null}
      <Chips value={currency} onChange={(c) => _patch({ currency: c })} options={[{ value: 'NGN', label: 'Naira' }, { value: 'USD', label: 'US dollars' }]} />
      <Card style={{ paddingVertical: 4 }}>
        {cart.map((c, i) => {
          const p = list.find((x) => x.id === c.product_id);
          const unit = p ? priceOf(p, currency) : null;
          return (
            <Row key={i} style={{ minHeight: 64, borderBottomWidth: i < cart.length - 1 ? 1 : 0, borderBottomColor: color.line, paddingVertical: 8 }}>
              <View style={{ flex: 1 }}>
                <T v="h3" style={{ fontSize: 15 }}>{p?.title ?? 'Unavailable item'}</T>
                <T v="caption">{Object.values(c.options).join(' · ')}</T>
              </View>
              <Row gap={6}>
                <Pressable accessibilityRole="button" accessibilityLabel="One fewer" onPress={() => setQty(i, c.qty - 1)} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: color.sand, alignItems: 'center', justifyContent: 'center' }}><T v="h3">-</T></Pressable>
                <T v="h3" style={{ width: 24, textAlign: 'center' }}>{c.qty}</T>
                <Pressable accessibilityRole="button" accessibilityLabel="One more" onPress={() => setQty(i, c.qty + 1)} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: color.sand, alignItems: 'center', justifyContent: 'center' }}><T v="h3">+</T></Pressable>
              </Row>
              <T v="h3" style={{ width: 92, textAlign: 'right' }}>{unit != null ? money(unit * c.qty, currency) : '-'}</T>
            </Row>
          );
        })}
      </Card>

      {t.physical ? (
        <Section title="Delivery">
          <Field label="Name" value={name} onChangeText={setName} error={err.name} autoComplete="name" />
          <Field label="Phone" value={phone} onChangeText={setPhone} error={err.phone} keyboardType="phone-pad" autoComplete="tel" placeholder="0803 000 0000" />
          <Field label="Address" value={address} onChangeText={setAddress} error={err.address} autoComplete="street-address" />
          <Field label="Town or city" value={city} onChangeText={setCity} error={err.city} />
          <Chips label="State" value={state} onChange={setState} options={STATES.map((s) => ({ value: s, label: s }))} />
        </Section>
      ) : null}

      <Card style={{ marginTop: 16 }}>
        <Row style={{ justifyContent: 'space-between' }}><T v="body">Items</T><T v="body">{money(t.subtotal, currency)}</T></Row>
        {t.physical ? <Row style={{ justifyContent: 'space-between', marginTop: 6 }}><T v="body">Delivery to {state}</T><T v="body">{money(t.fee, currency)}</T></Row> : null}
        <Row style={{ justifyContent: 'space-between', marginTop: 10, borderTopWidth: 1, borderTopColor: color.line, paddingTop: 10 }}><T v="h3">Total</T><T v="h2">{money(t.total, currency)}</T></Row>
        <T v="caption" style={{ marginTop: 8 }}>{"Pay by card, bank transfer or USSD on Paystack's secure page."}</T>
      </Card>
    </Screen>
  );
}
