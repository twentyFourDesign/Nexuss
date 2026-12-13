import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { color } from '../theme';

/**
 * Feature icons in the style of the Nexuss mark: woven, round-ended bronze strokes with a
 * single emerald element (the "core"), drawn on a 48 x 48 grid. Use them for the big moments
 * (the welcome tour, start screen, feature cards); the small stroke icons in icons.ts stay
 * for buttons and lists.
 */
const BRONZE_LIGHT = '#C9A876';
const BRONZE_DARK = '#86652F';

type Part = { d?: string; circle?: [number, number, number]; rect?: [number, number, number, number, number]; core?: boolean; fill?: boolean };

export const BRAND_ICONS = {
  /** The family tree: branches above, roots below, the family at the core. */
  lineage: [
    { d: 'M24 22L13 13.5' }, { d: 'M24 22V12' }, { d: 'M24 22L35 13.5' },
    { d: 'M24 26V35' }, { d: 'M24 35C20.5 38.5 16 40.5 10.5 40.5' }, { d: 'M24 35C27.5 38.5 32 40.5 37.5 40.5' },
    { circle: [11, 11.5, 3.6] }, { circle: [24, 8.2, 3.6] }, { circle: [37, 11.5, 3.6] },
    { circle: [24, 24, 4.8], core: true, fill: true },
  ],
  /** Stories and memories: an open book with an emerald ribbon. */
  stories: [
    { d: 'M6 12.5C13.5 10.5 19.5 11.2 24 14.5C28.5 11.2 34.5 10.5 42 12.5V37.5C34.5 35.5 28.5 36.2 24 39.5C19.5 36.2 13.5 35.5 6 37.5Z' },
    { d: 'M24 14.5V39.5' }, { d: 'M10.5 19C14 18.4 17 18.7 19.5 20' }, { d: 'M10.5 25C14 24.4 17 24.7 19.5 26' },
    { d: 'M30 11.2V22.5L33 20.3L36 22.5V10.8', core: true, fill: true },
  ],
  /** Oral history: a voice recorded, with the sound radiating like the mark's arcs. */
  voice: [
    { rect: [19.5, 6.5, 9, 17, 4.5], core: true, fill: true },
    { d: 'M13.5 20.5C13.5 26.5 18 30.5 24 30.5C30 30.5 34.5 26.5 34.5 20.5' },
    { d: 'M24 30.5V38.5' }, { d: 'M17.5 39.5H30.5' },
    { d: 'M8 13.5C5.8 18 5.8 23 8 27.5' }, { d: 'M40 13.5C42.2 18 42.2 23 40 27.5' },
  ],
  /** Photos and documents. */
  photos: [
    { rect: [6, 9.5, 36, 29, 5] },
    { d: 'M10.5 34L19 25L25.5 31.5L30.5 26.5L37.5 34' },
    { circle: [32, 18, 3.6], core: true, fill: true },
  ],
  /** Country history: the archive hall. */
  history: [
    { d: 'M6.5 16L24 7L41.5 16' }, { d: 'M8.5 40.5H39.5' }, { d: 'M11 36H37' },
    { d: 'M13 19V32.5' }, { d: 'M20.3 19V32.5' }, { d: 'M27.7 19V32.5' }, { d: 'M35 19V32.5' },
    { circle: [24, 12.6, 2.6], core: true, fill: true },
  ],
  /** Today in History and memorable dates. */
  today: [
    { rect: [7, 10, 34, 30, 5.5] }, { d: 'M16 6V13.5' }, { d: 'M32 6V13.5' }, { d: 'M7 18.5H41' },
    { circle: [24, 29.5, 5.2], core: true, fill: true },
  ],
  /** Named timelines: one line through the years, events branching off it. */
  timeline: [
    { d: 'M24 5.5V42.5' }, { d: 'M28.5 13H40.5' }, { d: 'M19.5 25.5H7.5' }, { d: 'M28.5 38H38.5' },
    { circle: [24, 25.5, 3.2] }, { circle: [24, 38, 3.2] },
    { circle: [24, 13, 4.4], core: true, fill: true },
  ],
  /** Hints: discovering relatives and records. */
  hints: [
    { circle: [21, 21, 12.5] }, { d: 'M30.2 30.2L41.5 41.5' },
    { d: 'M21 14.5V27.5' }, { d: 'M14.5 21H27.5' },
    { circle: [21, 21, 3.4], core: true, fill: true },
  ],
  /** Relatives building the tree together. */
  together: [
    { circle: [15.5, 14.5, 5.2] }, { circle: [32.5, 14.5, 5.2] },
    { d: 'M5.5 38.5C6.5 29.5 10.5 25.5 15.5 25.5C19.5 25.5 22.5 27.5 24 31' },
    { d: 'M42.5 38.5C41.5 29.5 37.5 25.5 32.5 25.5C28.5 25.5 25.5 27.5 24 31' },
    { circle: [24, 37, 3.6], core: true, fill: true },
  ],
  /** Organizations: companies, associations, NGOs and government. */
  orgs: [
    { rect: [10, 7.5, 28, 33, 3.5] },
    { d: 'M16 14.5H19.5' }, { d: 'M28.5 14.5H32' }, { d: 'M16 21.5H19.5' }, { d: 'M28.5 21.5H32' },
    { rect: [20.5, 29.5, 7, 11, 1.5], core: true, fill: true },
  ],
  /** Works without a connection: saved on the phone, synced later. */
  offline: [
    { rect: [13.5, 5, 21, 38, 5.5] }, { d: 'M21 38H27' },
    { circle: [24, 22.5, 6.5], core: true, fill: true },
  ],
  /** Keepsakes and plans from the store. */
  keepsake: [
    { rect: [8.5, 19, 31, 21.5, 3] }, { rect: [6, 13, 36, 6, 2] }, { d: 'M24 13V40.5' },
    { circle: [24, 9.8, 3.2], core: true, fill: true },
  ],
  /** Private by default: the family decides who sees what. */
  private: [
    { d: 'M24 5.5L39 10.5V22.5C39 31.5 32.5 38.5 24 42.5C15.5 38.5 9 31.5 9 22.5V10.5Z' },
    { circle: [24, 21.5, 4.4], core: true, fill: true }, { d: 'M24 25.5V31' },
  ],
} satisfies Record<string, Part[]>;

export type BrandIconName = keyof typeof BRAND_ICONS;

/** White check drawn over some cores, so "offline" reads as "saved". */
const EXTRA: Partial<Record<BrandIconName, string>> = { offline: 'M21 22.6L23.2 24.8L27.2 20.6' };

export function BrandIcon({ name, size = 48, badge = false, onDark = false }: { name: BrandIconName; size?: number; badge?: boolean; onDark?: boolean }) {
  const id = useId().replace(/:/g, '');
  const parts: Part[] = BRAND_ICONS[name];
  const core = onDark ? '#2BA35E' : color.emerald;
  const inner = badge ? size * 0.62 : size;
  const svg = (
    <Svg width={inner} height={inner} viewBox="0 0 48 48" fill="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id={`b${id}`} x1="40" y1="6" x2="8" y2="42" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={BRONZE_LIGHT} />
          <Stop offset="1" stopColor={BRONZE_DARK} />
        </LinearGradient>
      </Defs>
      <G strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round">
        {parts.map((p, i) => {
          const paint = p.core ? core : `url(#b${id})`;
          const props = p.fill ? { fill: paint, stroke: 'none' } : { stroke: paint, fill: 'none' };
          if (p.circle) return <Circle key={i} cx={p.circle[0]} cy={p.circle[1]} r={p.circle[2]} {...props} />;
          if (p.rect) return <Rect key={i} x={p.rect[0]} y={p.rect[1]} width={p.rect[2]} height={p.rect[3]} rx={p.rect[4]} {...props} />;
          return <Path key={i} d={p.d} {...props} />;
        })}
        {EXTRA[name] ? <Path d={EXTRA[name]} stroke="#FFFFFF" strokeWidth={2.2} /> : null}
      </G>
    </Svg>
  );
  if (!badge) return svg;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: onDark ? 'rgba(229,222,207,0.10)' : color.parchment, borderWidth: 1, borderColor: onDark ? 'rgba(229,222,207,0.18)' : color.sand, alignItems: 'center', justifyContent: 'center' }}>
      {svg}
    </View>
  );
}
