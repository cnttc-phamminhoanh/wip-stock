interface ProcessTheme { start: string; end: string; title: string }

export const PROCESS_THEMES = {
  cutting: { start: '#0284FF', end: '#38BDF8', title: '#0f172a' },
  printing: { start: '#6366F1', end: '#A5B4FC', title: '#ffffff' },
  embroidery: { start: '#9333EA', end: '#C084FC', title: '#ffffff' },
  sewing: { start: '#0EA5E9', end: '#7DD3FC', title: '#ffffff' },
  ironing: { start: '#5B7CBA', end: '#A9C3EC', title: '#ffffff' },
  buttoning: { start: '#DB2777', end: '#F472B6', title: '#ffffff' },
  packing: { start: '#0891B2', end: '#67E8F9', title: '#ffffff' },
  other: { start: '#64748B', end: '#94A3B8', title: '#ffffff' },
} satisfies Record<string, ProcessTheme>;

const PREFIX_GROUPS: Record<string, keyof typeof PROCESS_THEMES> = {
  CUT: 'cutting', PRI: 'printing', EMB: 'embroidery', SEW: 'sewing',
  IRO: 'ironing', BUT: 'buttoning', PAC: 'packing', SOC: 'buttoning',
};

export function processTheme(process: string | null | undefined): ProcessTheme {
  const prefix = (process ?? '').trimStart().slice(0, 3).toUpperCase();
  return PROCESS_THEMES[PREFIX_GROUPS[prefix] ?? 'other'];
}

export function processVars(process: string | null | undefined): Record<string, string> {
  const theme = processTheme(process);
  return { '--stage-color': theme.start, '--stage-end': theme.end, '--stage-title': theme.title };
}
