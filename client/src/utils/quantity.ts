export function quantityTotals(rows: { qty: number; unit: string | null }[]) {
  const totals = new Map<string, number>();
  rows.forEach(row => { const unit = row.unit || '—'; totals.set(unit, (totals.get(unit) || 0) + row.qty); });
  return [...totals].map(([unit, qty]) => `${qty.toLocaleString('en-US')} ${unit}`).join(' · ');
}
