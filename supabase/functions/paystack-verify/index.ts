// Called by the app after checkout, so a payment shows as paid even if the webhook is slow.
import { corsHeaders, json, verifyTransaction } from '../_shared/paystack.ts';
import { admin, caller, settle } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const sb = admin();
  const user = await caller(req, sb);
  if (!user) return json({ error: 'Sign in first.' }, 401);
  const { order_id } = await req.json().catch(() => ({}));
  const { data: order } = await sb.from('orders').select('id,user_id,status,reference').eq('id', order_id).maybeSingle();
  if (!order || order.user_id !== user.id) return json({ error: 'Order not found.' }, 404);
  if (order.status === 'pending') {
    const tx = await verifyTransaction(Deno.env.get('PAYSTACK_SECRET_KEY')!, order.reference);
    if (tx) await settle(sb, tx);
  }
  const { data: now } = await sb.from('orders').select('status').eq('id', order_id).single();
  return json({ status: now?.status ?? order.status });
});
