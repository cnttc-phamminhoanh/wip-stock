import React from 'react';
import { Database } from 'lucide-react';
import { T } from '@/constants/wipLabels';
import LanguageSwitcher from './LanguageSwitcher';

export default function AppHeader({ syncedAt }: { syncedAt?: string | null }) {
  // SQL Server datetime2 has no time zone, and the driver encodes its clock time as UTC.
  const updatedAt = syncedAt ? Date.parse(syncedAt) : NaN;
  const dateTime = Number.isFinite(updatedAt) ? new Date(updatedAt).toISOString().slice(0, -1) : undefined;
  const timestamp = dateTime
    ? dateTime.slice(0, 10).replace(/-/g, '/') + ' ' + dateTime.slice(11, 19)
    : '\u2014';
  return (
    <header className="topbar dashboard-topbar">
      <div className="dashboard-heading">
        <h1 className="brand-title">{T.titleMain}</h1>
      </div>
      <div className="header-controls">
        <div className="header-info">
          <div className="header-updated">
            <Database size={14} aria-hidden="true" />
            <span lang="en">Data Sync</span>
            <time dateTime={dateTime}>{timestamp}</time>
          </div>
          <LanguageSwitcher />
        </div>
        <a
          className="header-help"
          href="https://acncvghg5nzx.feishu.cn/wiki/OM2xw2SPyitJ07kNyafc6WTSnFh"
          target="_blank"
          rel="noopener noreferrer"
          aria-label={T.userGuide}
          data-tooltip={T.userGuide}
        >
          <span aria-hidden="true">?</span>
        </a>
      </div>
    </header>
  );
}
