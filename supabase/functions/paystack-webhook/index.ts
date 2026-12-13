// Receives Paystack events. Deployed without JWT checks; every request is verified by its signature instead.
import { json, verifyTransaction, verifyWebhook } from '../_shared/paystack.ts';
import { admin, settle } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  const raw = await req.text();
  const secretKey = Deno.env.get('PAYSTACK_SECRET_KEY');
  const genuine = await verifyWebhook(raw, req.headers, { webhookSecret: Deno.env.get('PAYSTACK_WEBHOOK_SECRET'), secretKey });
  if (!genuine) return json({ error: 'Bad signature.' }, 401);

  const event = JSON.parse(raw);
  if (event.event !== 'charge.success') return json({ ok: true, ignored: event.event });
  // Ask Paystack directly rather than trusting the event body alone.
  const tx = await verifyTransaction(secretKey!, event.data?.reference);
  if (!tx) return json({ ok: true, note: 'Could not verify; Paystack will retry.' }, 500);
  const result = await settle(admin(), tx);
  return json({ ok: true, result });
});
