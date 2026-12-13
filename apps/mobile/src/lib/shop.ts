import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { useStore } from './store';
import { supabase } from './supabase';

import { DEMO_PRODUCTS, type CartItem, type Currency, type Delivery, type Order, type Product } from './shopRules';
export * from './shopRules';

const cloud = () => (useStore.getState().mode === 'cloud' && supabase ? supabase : null);
const friendly = (e: { message: string }) => new Error(e.message.replace(/^.*?ERROR:\s*/, ''));
export const NEEDS_ACCOUNT = 'Buying needs an account. In the sample family you can see how the store works, but nothing is charged.';

export async function listProducts(): Promise<Product[]> {
  const sb = cloud();
  if (!sb) return DEMO_PRODUCTS;
  const { data, error } = await sb.from('products').select('*').order('sort');
  if (error) throw friendly(error);
  return data as Product[];
}

export async function createOrder(cart: CartItem[], currency: Currency, delivery: Delivery | null): Promise<string> {
  const sb = cloud();
  if (!sb) throw new Error(NEEDS_ACCOUNT);
  const { data, error } = await sb.rpc('create_order', { items: cart, currency, delivery, tree: useStore.getState().treeId });
  if (error) throw friendly(error);
  return data as string;
}

/** Opens Paystack checkout. Returns once the buyer is back in the app (on the web the page navigates away). */
export async function payOrder(orderId: string): Promise<void> {
  const sb = cloud()!;
  const { data, error } = await sb.functions.invoke('paystack-init', { body: { order_id: orderId } });
  if (error || !data?.authorization_url) throw new Error(data?.error ?? 'Could not open Paystack. Check your connection and try again.');
  if (Platform.OS === 'web') { window.location.assign(data.authorization_url); return; }
  await WebBrowser.openBrowserAsync(data.authorization_url);
}

export async function verifyOrder(orderId: string): Promise<Order['status']> {
  const sb = cloud();
  if (!sb) return 'pending';
  const { data } = await sb.functions.invoke('paystack-verify', { body: { order_id: orderId } });
  return (data?.status ?? 'pending') as Order['status'];
}

export async function myOrders(): Promise<Order[]> {
  const sb = cloud();
  if (!sb) return [];
  const { data, error } = await sb.from('orders').select('*').order('created_at', { ascending: false });
  if (error) throw friendly(error);
  return data as Order[];
}
export async function getOrder(id: string): Promise<Order | null> {
  const sb = cloud();
  if (!sb) return null;
  const { data } = await sb.from('orders').select('*').eq('id', id).maybeSingle();
  return data as Order | null;
}
export async function cancelOrder(id: string) {
  const { error } = await cloud()!.rpc('cancel_order', { o: id });
  if (error) throw friendly(error);
}

/** The tree's paid plan and the free limit, refreshed during sync. */
export async function refreshPlan() {
  const sb = cloud();
  const st = useStore.getState();
  if (!sb || !st.treeId) return;
  const [{ data: plan }, { data: lim }] = await Promise.all([
    sb.from('tree_plans').select('plan,expires_at').eq('tree_id', st.treeId).maybeSingle(),
    sb.from('app_settings').select('value').eq('key', 'free_people_limit').maybeSingle(),
  ]);
  const active = plan && new Date(plan.expires_at) > new Date() ? (plan as { plan: 'plus' | 'family'; expires_at: string }) : null;
  st._patch({ plan: active, freeLimit: lim ? Number(lim.value) : 25 });
}

/** Whether another person can be added on the current plan. Demo mode has no limit. */
export function canAddPerson(): { ok: boolean; limit: number } {
  const s = useStore.getState();
  const n = Object.values(s.people).filter((p) => !p.deleted_at).length;
  if (s.mode !== 'cloud' || s.plan) return { ok: true, limit: s.freeLimit };
  return { ok: n < s.freeLimit, limit: s.freeLimit };
}
