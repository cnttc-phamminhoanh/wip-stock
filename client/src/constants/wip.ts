import type { WipLevelKey } from '@/types/api';
import { T } from './wipLabels';
export const formatProcessName = (name: string) => /^cut$/i.test(name) ? 'Cut' : name;

export const processDisplayName = (name: string) =>
  name === 'Material Issue' ? T.materialIssuedPending : name;
import { WIP_AGE_CUTS, WIP_LEVEL_KEYS } from '@/types/api';

export interface WipLevelTone {
  key: WipLevelKey;
  color: string;
  tint: string;
  text: string;
  label: string;
  legend: string;
}

const TONES: Record<WipLevelKey, { color: string; tint: string; text: string }> = {
  green: { color: '#28b47f', tint: '#e6f9f0', text: '#157a55' },
  yellow: { color: '#e6b52f', tint: '#fff8df', text: '#8a6507' },
  orange: { color: '#ee8a38', tint: '#fff2e8', text: '#9d5110' },
  red: { color: '#e3665e', tint: '#ffefee', text: '#a0332d' },
};

export const LEVELS: WipLevelTone[] = WIP_LEVEL_KEYS.map((key) => ({
  key,
  ...TONES[key],
  get label() { return T.levels[WIP_LEVEL_KEYS.indexOf(key)].label; },
  get legend() { return T.levels[WIP_LEVEL_KEYS.indexOf(key)].legend; },
}));

export const AGE_CUTS = WIP_AGE_CUTS;

/** A row swiped on the snapshot day has nothing to flag. */
export const levelVars = (level: number | null): Record<string, string> => {
  const tone = (level !== null ? LEVELS[level] : undefined) ?? {
    color: '#9ca3af',
    tint: '#f3f4f6',
    text: '#6b7280',
  };

  return {
    '--lv-color': tone.color,
    '--lv-tint': tone.tint,
    '--lv-text': tone.text,
    '--lv-band': tone.text,
  };
};

export const num = (n: number | null | undefined): string =>
  n == null || !Number.isFinite(n)
    ? '—' : Math.round(n).toLocaleString('en-US');

export const money = (n: number | null | undefined): string =>
  n == null || !Number.isFinite(n)
    ? '—' : `$${Math.round(n).toLocaleString('en-US')}`;

/** dd/MM/yyyy — used in the stage tables. */
export const dmy = (iso: string | null): string => {
  if (!iso) return '—';
  const parts = iso.split('-');
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

/** yyyy/MM/dd — used on the detail rail, where the year matters. */
export const ymd = (iso: string | null): string => {
  if (!iso) return '—';
  const parts = String(iso).split('-');
  return `${parts[0]}/${parts[1]}/${parts[2]}`;
};

/** "26 Nov 2026" — snapshot label. */
export const snapshotText = (iso: string): string => {
  const parts = iso.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${Number(parts[2])} ${months[Number(parts[1]) - 1]} ${parts[0]}`;
};

export const dayDiff = (from: string | null, to: string | null): number | null => {
  if (!from || !to) return null;

  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);

  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;

  return Math.round((end - start) / 86400000);
};

export const styleUnit = (n: number): string => (n === 1 ? 'style' : 'styles');
