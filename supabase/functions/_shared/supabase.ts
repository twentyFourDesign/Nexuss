import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

/** A client with full access, for server-side work only. */
export const admin = (): SupabaseClient => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

/** The signed-in user who called the function, from their access token. */
export async function caller(req: Request, sb: SupabaseClient) {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data } = await sb.auth.getUser(token);
  return data.user ?? null;
}

/** Confirms a verified Paystack transaction against the order and applies it. */
export async function settle(sb: SupabaseClient, tx: { id: number; status: string; amount: number; currency: string; reference: string }) {
  if (tx.status !== 'success') return 'not-paid';
  const { data, error } = await sb.rpc('mark_order_paid', { ref: tx.reference, paystack_tx: tx.id, paid_amount: tx.amount, paid_currency: tx.currency });
  if (error) throw error;
  return data as string;
}
