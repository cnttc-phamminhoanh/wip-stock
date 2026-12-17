import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';

export default function Tooltip() {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const [scrollVersion, setScrollVersion] = useState(0);
  const bubble = useRef<HTMLDivElement>(null);
  const id = useId();
  const location = useLocation();
  const text = target?.dataset.tooltip ?? '';

  useEffect(() => {
    const find = (element: EventTarget | null) =>
      element instanceof Element ? element.closest<HTMLElement>('[data-tooltip]') : null;
    const show = (event: Event) => {
      if (event instanceof PointerEvent && event.pointerType === 'touch') return;
      const next = find(event.target);
      setTarget(next?.dataset.tooltip ? next : null);
    };
    const leave = (event: Event) => {
      const next = find((event as PointerEvent | FocusEvent).relatedTarget);
      setTarget(next?.dataset.tooltip ? next : null);
    };
    const hide = () => setTarget(null);
    const scroll = () => {
      setTarget(current => current && (current.matches(':hover') || current.contains(document.activeElement)) ? current : null);
      setScrollVersion(version => version + 1);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide();
    };
    document.addEventListener('pointerover', show);
    document.addEventListener('pointerout', leave);
    document.addEventListener('focusin', show);
    document.addEventListener('focusout', leave);
    document.addEventListener('keydown', escape);
    document.addEventListener('pointerdown', hide);
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', hide);
    return () => {
      document.removeEventListener('pointerover', show);
      document.removeEventListener('pointerout', leave);
      document.removeEventListener('focusin', show);
      document.removeEventListener('focusout', leave);
      document.removeEventListener('keydown', escape);
      document.removeEventListener('pointerdown', hide);
      window.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', hide);
    };
  }, []);

  useEffect(() => {
    setTarget(null);
  }, [location]);

  useLayoutEffect(() => {
    if (!target || !text || !bubble.current) return;
    const rect = target.getBoundingClientRect();
    const tooltip = bubble.current.getBoundingClientRect();
    setPosition({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - tooltip.width - 8)),
      top: Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - tooltip.height - 8)),
    });
    const previous = target.getAttribute('aria-describedby');
    target.setAttribute('aria-describedby', [previous, id].filter(Boolean).join(' '));
    return () => {
      if (previous === null) target.removeAttribute('aria-describedby');
      else target.setAttribute('aria-describedby', previous);
    };
  }, [target, text, id, scrollVersion]);

  if (!target || !text) return null;
  return createPortal(
    <div ref={bubble} id={id} role="tooltip" className="app-tooltip" style={position}>
      {text}
    </div>,
    document.body,
  );
}
