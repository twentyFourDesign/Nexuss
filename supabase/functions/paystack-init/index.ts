// Starts a Paystack checkout for one of the caller's own pending orders and returns the checkout link.
import { corsHeaders, initializeTransaction, json } from '../_shared/paystack.ts';
import { admin, caller } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  const sb = admin();
  const user = await caller(req, sb);
  if (!user?.email) return json({ error: 'Sign in to pay.' }, 401);
  const { order_id } = await req.json().catch(() => ({}));
  const { data: order } = await sb.from('orders').select('*').eq('id', order_id).maybeSingle();
  if (!order || order.user_id !== user.id) return json({ error: 'Order not found.' }, 404);
  if (order.status !== 'pending') return json({ error: 'This order is no longer waiting for payment.', status: order.status }, 409);
  if (order.checkout_url) return json({ authorization_url: order.checkout_url, reference: order.reference });

  const appUrl = (Deno.env.get('APP_URL') ?? 'https://nexussapp.com').replace(/\/$/, '');
  try {
    const tx = await initializeTransaction(Deno.env.get('PAYSTACK_SECRET_KEY')!, {
      email: user.email,
      amount: order.total,
      currency: order.currency,
      reference: order.reference,
      callback_url: `${appUrl}/store/order/${order.id}`,
      metadata: { order_id: order.id },
    });
    await sb.from('orders').update({ checkout_url: tx.authorization_url }).eq('id', order.id);
    return json({ authorization_url: tx.authorization_url, reference: tx.reference });
  } catch (e) {
    return json({ error: (e as Error).message }, 502);
  }
});
