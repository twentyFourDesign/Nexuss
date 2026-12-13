// Pure store rules and the demo catalogue, kept free of React Native imports for tests.

export type Currency = 'NGN' | 'USD';
export interface Product { id: string; kind: 'poster' | 'book' | 'program' | 'reunion' | 'plan'; title: string; description: string; price_ngn: number; price_usd: number | null; options: { name: string; values: string[] }[]; physical: boolean; plan: 'plus' | 'family' | null; plan_months: number | null; sort: number }
export interface CartItem { product_id: string; qty: number; options: Record<string, string> }
export interface Delivery { name: string; phone: string; address: string; city: string; state: string }
export interface Order { id: string; status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'fulfilled'; currency: Currency; items: { product_id: string; title: string; qty: number; unit_amount: number; options: Record<string, string> }[]; subtotal: number; delivery_fee: number; total: number; delivery: Delivery | null; reference: string; created_at: string; paid_at: string | null; fulfilment_note: string | null }

// Placeholder prices, matching the database seed. Shown in demo mode only.
export const DEMO_PRODUCTS: Product[] = [
  { id: 'poster', kind: 'poster', title: 'Family tree poster', description: 'Your tree printed on heavy matte paper, up to five generations.', price_ngn: 1250000, price_usd: 1500, options: [{ name: 'Size', values: ['A2', 'A1'] }, { name: 'Frame', values: ['No frame', 'Black frame', 'Wood frame'] }], physical: true, plan: null, plan_months: null, sort: 1 },
  { id: 'book', kind: 'book', title: 'Family history book', description: 'A hardcover book of your tree, stories and photos. 64 pages.', price_ngn: 3800000, price_usd: 4200, options: [{ name: 'Copies', values: ['1', '2', '5'] }], physical: true, plan: null, plan_months: null, sort: 2 },
  { id: 'program', kind: 'program', title: 'Ceremony programme', description: 'Printed programmes for a funeral, wedding or naming ceremony, with the family tree inside. 100 copies.', price_ngn: 2500000, price_usd: 2800, options: [{ name: 'Ceremony', values: ['Funeral', 'Wedding', 'Naming'] }], physical: true, plan: null, plan_months: null, sort: 3 },
  { id: 'reunion', kind: 'reunion', title: 'Reunion kit', description: 'Family tree banner, 20 shirts with the family name, and name tags.', price_ngn: 6000000, price_usd: 6500, options: [{ name: 'Shirt sizes', values: ['Mixed', 'Mostly adult', 'Mostly children'] }], physical: true, plan: null, plan_months: null, sort: 4 },
  { id: 'plan-plus', kind: 'plan', title: 'Nexuss Plus, 1 month', description: 'Unlimited people, all hints, and photo restoration.', price_ngn: 250000, price_usd: 300, options: [], physical: false, plan: 'plus', plan_months: 1, sort: 10 },
  { id: 'plan-plus-year', kind: 'plan', title: 'Nexuss Plus, 12 months', description: 'Unlimited people, all hints, and photo restoration. Two months free.', price_ngn: 2500000, price_usd: 3000, options: [], physical: false, plan: 'plus', plan_months: 12, sort: 11 },
  { id: 'plan-family', kind: 'plan', title: 'Family plan, 1 month', description: 'Everything in Plus for up to 6 relatives in the family circle.', price_ngn: 550000, price_usd: 650, options: [], physical: false, plan: 'family', plan_months: 1, sort: 12 },
  { id: 'plan-family-year', kind: 'plan', title: 'Family plan, 12 months', description: 'Everything in Plus for up to 6 relatives. Two months free.', price_ngn: 5500000, price_usd: 6500, options: [], physical: false, plan: 'family', plan_months: 12, sort: 13 },
];
export const DELIVERY_FEE = { NGN: { Lagos: 300000, other: 500000 }, USD: { Lagos: 300, other: 500 } } as const;
export const STATES = ['Abia', 'Abuja (FCT)', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara'];

/** Kobo or cents to a display price. */
export function money(minor: number, currency: Currency): string {
  const v = minor / 100;
  return currency === 'NGN' ? `₦${Math.round(v).toLocaleString('en-NG')}` : `$${v.toFixed(2)}`;
}
export const priceOf = (p: Product, c: Currency) => (c === 'NGN' ? p.price_ngn : p.price_usd);

/** Mirrors the server's pricing so the cart shows the same total the server will charge. */
export function cartTotals(cart: CartItem[], products: Product[], currency: Currency, state: string | null) {
  let subtotal = 0, physical = false, unavailable = false;
  for (const it of cart) {
    const p = products.find((x) => x.id === it.product_id);
    const unit = p ? priceOf(p, currency) : null;
    if (!p || unit == null) { unavailable = true; continue; }
    subtotal += unit * it.qty;
    physical = physical || p.physical;
  }
  const fee = physical && state ? DELIVERY_FEE[currency][state === 'Lagos' ? 'Lagos' : 'other'] : 0;
  return { subtotal, fee, total: subtotal + fee, physical, unavailable };
}

