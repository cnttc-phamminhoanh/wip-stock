import React from 'react';
import { T, getLanguage } from '@/constants/wipLabels';
import LanguageSwitcher from './LanguageSwitcher';

export default function AppHeader({ updatedAt = 0 }: { updatedAt?: number }) {
  const timestamp = updatedAt ? new Intl.DateTimeFormat(getLanguage(), {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false, timeZone: 'Asia/Bangkok',
  }).format(updatedAt) : '—';
  return (
    <header className="topbar dashboard-topbar">
      <div className="dashboard-heading">
        <h1 className="brand-title">{T.titleMain}</h1>
      </div>
      <div className="header-controls">
        <LanguageSwitcher />
        <span className="header-updated">{T.dataUpdated}: <time dateTime={updatedAt ? new Date(updatedAt).toISOString() : undefined}>{timestamp}</time></span>
      </div>
    </header>
  );
}
