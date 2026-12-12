// Paystack helpers shared by the payment functions. No Deno-only APIs, so the tests run them in Node too.

const API = 'https://api.paystack.co';
const enc = new TextEncoder();

async function hmacHex(key: string, message: string): Promise<string> {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(message)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/**
 * Checks that a webhook came from Paystack.
 * Current scheme: header `Paystack-Signature: t=<unix>,v1=<key id>:<hex>`, HMAC-SHA512 of "<t>.<raw body>"
 * keyed with the whole signing secret (whsec_...), rejected if t is more than 300 seconds away.
 * Older scheme, used until the new header appears: `X-Paystack-Signature`, HMAC-SHA512 of the raw body keyed with the secret key.
 */
export async function verifyWebhook(
  rawBody: string,
  headers: { get(name: string): string | null },
  keys: { webhookSecret?: string | null; secretKey?: string | null },
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  const current = headers.get('paystack-signature');
  if (current && keys.webhookSecret) {
    const parts = current.split(',').map((p) => p.trim());
    const t = Number(parts.find((p) => p.startsWith('t='))?.slice(2));
    if (!Number.isFinite(t) || Math.abs(nowSeconds - t) > 300) return false;
    const expected = await hmacHex(keys.webhookSecret, `${t}.${rawBody}`);
    return parts.filter((p) => p.startsWith('v1=')).some((p) => {
      const sig = p.slice(3).split(':').pop() ?? '';
      return /^[0-9a-f]{128}$/.test(sig) && safeEqual(sig, expected);
    });
  }
  const legacy = headers.get('x-paystack-signature');
  if (legacy && keys.secretKey) {
    const expected = await hmacHex(keys.secretKey, rawBody);
    return /^[0-9a-f]{128}$/.test(legacy) && safeEqual(legacy, expected);
  }
  return false;
}

export async function initializeTransaction(secretKey: string, body: { email: string; amount: number; currency: string; reference: string; callback_url: string; metadata?: unknown }) {
  const r = await fetch(`${API}/transaction/initialize`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok || !j.status) throw new Error(j.message ?? 'Paystack refused the payment.');
  return j.data as { authorization_url: string; access_code: string; reference: string };
}

export async function verifyTransaction(secretKey: string, reference: string) {
  const r = await fetch(`${API}/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${secretKey}` } });
  const j = await r.json();
  if (!r.ok || !j.status) return null;
  return j.data as { id: number; status: string; amount: number; currency: string; reference: string };
}

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
