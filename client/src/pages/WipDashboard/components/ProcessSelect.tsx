import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Layers } from 'lucide-react';
import { T } from '@/constants/wipLabels';
import StageIcon from './StageIcon';
import { formatProcessName, processDisplayName } from '@/constants/wip';

interface Props {
  value: string;
  stages: { id: string; nameEn: string }[];
  onChange: (value: string) => void;
}

const ProcessSelect = ({ value, stages, onChange }: Props) => {
  const [position, setPosition] = useState<{ left: number; top: number; width: number } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const options = [{ id: '', nameEn: T.sdBack }, ...stages.map(stage => ({ ...stage, nameEn: processDisplayName(formatProcessName(stage.nameEn)) }))];
  const selected = options.find(option => option.id === value) ?? options[0];
  const open = () => {
    const rect = trigger.current!.getBoundingClientRect();
    const width = Math.min(190, window.innerWidth - 24);
    setPosition({ left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)), top: rect.bottom + 7, width });
  };
  const close = (restoreFocus = false) => {
    setPosition(null);
    if (restoreFocus) trigger.current?.focus();
  };
  useEffect(() => {
    if (!position) return;
    const items = menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]');
    items?.[Math.max(0, options.findIndex(option => option.id === value))]?.focus();
    const outside = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) close();
    };
    const reposition = () => close();
    document.addEventListener('pointerdown', outside);
    window.addEventListener('resize', reposition);
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('resize', reposition);
    };
    // Focusing the current item only matters when the menu opens. `value` changes
    // after a selection (menu closes) and `options` is rebuilt every render, so
    // adding them would only re-run the effect and steal focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position]);

  return <>
    <button ref={trigger} type="button" className={`process-select-trigger${position ? ' is-open' : ''}`}
      aria-label={`${T.processFilter}: ${selected.nameEn}`} aria-haspopup="menu" aria-expanded={!!position}
      aria-controls={position ? id : undefined}
      onClick={() => position ? close() : open()}
      onKeyDown={event => { if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); open(); } }}>
      <Layers size={13} aria-hidden="true" />
      <span>{selected.nameEn}</span>
      <ChevronDown size={13} className="process-select-chevron" aria-hidden="true" />
    </button>
    {position && createPortal(
      <div ref={menu} id={id} role="menu" aria-label={T.processFilter} className="process-select-menu"
        style={{ ...position, maxHeight: Math.max(120, Math.min(340, window.innerHeight - position.top - 12)) }}
        onKeyDown={event => {
          const items = Array.from(menu.current!.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]'));
          const current = items.indexOf(document.activeElement as HTMLButtonElement);
          if (event.key === 'Escape') { event.preventDefault(); close(true); }
          if (event.key === 'Tab') { event.preventDefault(); close(true); }
          if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
            event.preventDefault();
            const index = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
              : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
            items[index]?.focus();
          }
        }}>
        <div className="process-select-heading">{T.processFilter}</div>
        {options.map(option => <button key={option.id} type="button" role="menuitemradio"
          aria-checked={value === option.id} className={`process-select-option${value === option.id ? ' is-selected' : ''}`}
          onClick={() => { onChange(option.id); close(true); }}>
          {option.id ? <StageIcon process={option.id} /> : <span className="process-select-all"><Layers size={15} /></span>}
          <span>{option.nameEn}</span>
          {value === option.id && <Check size={14} className="process-select-check" aria-hidden="true" />}
        </button>)}
      </div>, document.body)}
  </>;
};

export default ProcessSelect;
