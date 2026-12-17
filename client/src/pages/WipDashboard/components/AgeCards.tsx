import React from 'react';
import { Layers, Hourglass, Timer, TriangleAlert } from 'lucide-react';
import type { WipBucket } from '@/types/api';
import { LEVELS, money, num } from '@/constants/wip';
import { T, getLanguage } from '@/constants/wipLabels';
import './AgeCards.css';

interface AgeCardsProps {
  buckets: WipBucket[];
  activeLevel: number | null;
  onSelect: (level: number) => void;
}
const icons = [Layers, Hourglass, Timer, TriangleAlert];
const iconTones = [['#10B981', '#ECFDF5'], ['#D9A509', '#FFFBEB'], ['#F97316', '#FFF4E8'], ['#EF4444', '#FEF2F2']];
const AgeCards = ({ buckets, activeLevel, onSelect }: AgeCardsProps) => {
  const totalQty = LEVELS.reduce((sum, _, index) => sum + (buckets.find(item => item.level === index)?.qty ?? 0), 0);
  const percent = new Intl.NumberFormat(getLanguage(), { style: 'percent', maximumFractionDigits: 1 });
  return (
    <div className="color-grid">
      {LEVELS.map((tone, index) => {
        const bucket = buckets.find(item => item.level === index);
        const styles = bucket?.styles ?? 0;
        const Icon = icons[index];
        return (
          <button key={tone.key} type="button"
            className={`color-card${activeLevel === index ? ' is-on' : ''}`}
            style={{
              '--kpi-bg': ['var(--green-t)', 'var(--yellow-t)', 'var(--orange-t)', 'var(--red-t)'][index],
              '--kpi-selected-bg': ['#d1fae5', '#fef5b8', '#ffedd5', '#ffe4e6'][index],
              '--kpi-accent': ['#10b981', '#eab308', '#f97316', '#f43f5e'][index],
            } as React.CSSProperties}
            aria-pressed={activeLevel === index}
            data-tooltip={`${tone.label} · ${tone.legend}`}
            onClick={() => onSelect(index)}>
            <span className="kpi-title">{tone.label}</span>
            <span className="kpi-amount">{money(bucket?.usd ?? 0)}</span>
            <span className="kpi-meta">
              <span>{num(styles)} {T.styleUnit(styles)}</span>
              <span className="kpi-divider" aria-hidden="true">·</span>
              <span data-tooltip={T.qtyShare}>{percent.format(totalQty > 0 ? (bucket?.qty ?? 0) / totalQty : 0)} of WIP</span>
            </span>
            <span className="kpi-icon" style={{ color: iconTones[index][0], backgroundColor: iconTones[index][1] }} aria-hidden="true">
              <Icon size={27} strokeWidth={1.8} />
            </span>
          </button>
        );
      })}
    </div>
  );
};
export default AgeCards;
