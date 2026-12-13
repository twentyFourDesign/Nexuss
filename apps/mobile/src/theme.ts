// Nexuss brand tokens, from the brand manual and the app redesign.
export const color = {
  emerald: '#0E793C',
  emeraldDark: '#0A5E2E',
  emeraldTint: '#E7F1EA',
  bronze: '#B08D57',
  bronzeDark: '#8A6A36',
  bronzeTint: '#F3E9D2',
  parchment: '#F9F8F6',
  sand: '#E5DECF',
  line: '#E5DECF',
  slate: '#1A1C19',
  muted: '#5A5E55',
  white: '#FFFFFF',
  danger: '#A32D2D',
  dangerTint: '#F6E3E3',
} as const;

export const font = {
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semibold: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
  serif: 'Lora_400Regular',
  serifMedium: 'Lora_500Medium',
  serifItalic: 'Lora_400Regular_Italic',
} as const;

export const radius = { sm: 6, md: 10, lg: 14, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;

/** Minimum touch target, per the UI specification. */
export const TOUCH = 44;
/** Screens wider than this get the desktop layout with a sidebar. */
export const WIDE = 900;
