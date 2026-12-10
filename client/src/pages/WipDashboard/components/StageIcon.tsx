import React from 'react';
import { Scissors, Printer, Spool, Waves, CircleDot,
  Package, Warehouse, ScanLine, Layers, Hand } from 'lucide-react';

/** Process identity is independent of row order and the selected age filter. */
const StageIcon = ({ process }: { process: string }) => {
  const code = process.trim().toUpperCase();
  const group = code.startsWith('CUT') ? 'cut'
    : /^(PRI|PRINT)/.test(code) ? 'print'
    : code.startsWith('EMB') ? 'embroidery'
    : code.startsWith('SOC') ? 'socks'
    : code.startsWith('SEW') ? 'sewing'
    : /IRON|^IRO/.test(code) ? 'ironing'
    : /BUTTON|^BUT/.test(code) ? 'button'
    : /PACK|^PAC/.test(code) ? 'packing'
    : code.startsWith('WAREHOUSE') ? 'warehouse'
    : /CHECK/.test(code) ? 'checking'
    : /HAND/.test(code) ? 'handwork' : 'other';
  const Icon = {
    cut: Scissors, print: Printer, embroidery: Spool, socks: Layers,
    sewing: Spool, ironing: Waves, button: CircleDot, packing: Package,
    warehouse: Warehouse, checking: ScanLine, handwork: Hand, other: Layers,
  }[group];

  return (
    <span className={`stage-icon stage-icon--${group}`} aria-hidden="true">
      {group === 'socks' ? (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 3h8v10a4 4 0 0 1-1.2 2.8l-5.5 5a4 4 0 0 1-5.5-5.8l4.2-3.8V3Z" />
          <path d="M11 6h8M7 15l5.5 5M15 13h4" />
        </svg>
      ) : group === 'embroidery' ? (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 3c-2-2-6 3-9 7L3 21l11-7c4-3 7-7 4-11Z" />
          <path d="m14 8 3-3M17 6c4 0 5 4 2 6s-5-1-7 1" />
        </svg>
      ) : group === 'sewing' ? (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 18h18v3H3zM5 18v-7h7V6h7v12M5 11V8h7M7 11v4M16 3v3" />
          <circle cx="16" cy="10" r="1" />
        </svg>
      ) : <Icon size={17} strokeWidth={1.7} />}
    </span>
  );
};

export default StageIcon;
