import type { ThemeColors } from '@x10/shared/ui';

export interface PassportPalette {
  dark: boolean;
  deskTop: string;
  deskBottom: string;
  cover: string;
  coverTrim: string;
  paperLeft: string;
  paperRight: string;
  gutterShadow: string;
  guilloche: string;
  inkPrimary: string;
  inkMuted: string;
  accent: string;
  ok: string;
  warn: string;
  bad: string;
  info: string;
  cityInk: Record<string, string>;
}

/**
 * Designed light (cotton paper + slate/cyan ink) and dark (midnight navy folio + luminous cyan/gold ink) themes.
 * Never pairs red + green as dominant chrome.
 */
export function buildPassportPalette(c: ThemeColors): PassportPalette {
  const dark = c.dark;
  return {
    dark,
    deskTop: dark ? '#09131c' : '#e8f1f5',
    deskBottom: dark ? '#050b11' : '#d3e3eb',
    cover: dark ? '#102536' : '#16354d',
    coverTrim: dark ? '#c8a962' : '#b89446',
    paperLeft: dark ? '#0f1c28' : '#faf7f0',
    paperRight: dark ? '#11202e' : '#f7f3ea',
    gutterShadow: dark ? 'rgba(0,0,0,0.55)' : 'rgba(22,53,77,0.16)',
    guilloche: dark ? 'rgba(56,189,248,0.11)' : 'rgba(14,116,144,0.10)',
    inkPrimary: dark ? '#e2f1f8' : '#163245',
    inkMuted: dark ? '#7ea3b8' : '#5b7688',
    accent: c.accent[9] || (dark ? '#22d3ee' : '#0891b2'),
    ok: c.ok || (dark ? '#38bdf8' : '#0284c7'),
    warn: c.warn || (dark ? '#f59e0b' : '#d97706'),
    bad: c.bad || (dark ? '#f43f5e' : '#e11d48'),
    info: c.info || (dark ? '#22d3ee' : '#0891b2'),
    cityInk: {
      Zurich: dark ? '#22d3ee' : '#0e7490', // crisp cyan-teal
      London: dark ? '#818cf8' : '#3730a3', // customs indigo
      Toronto: dark ? '#e09f5a' : '#9a5219', // warm copper-amber
    },
  };
}

export function cityInkFor(city: string, palette: PassportPalette): string {
  return palette.cityInk[city] ?? palette.accent;
}
