import React, { useSyncExternalStore } from 'react';
import { getLanguage, setLanguage, subscribeLanguage, T, type Language } from '@/constants/wipLabels';

const languages: { code: Language; label: string; short: string }[] = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'zh', label: '中文', short: '中' },
  { code: 'vi', label: 'Tiếng Việt', short: 'VI' },
];

export default function LanguageSwitcher() {
  const language = useSyncExternalStore(subscribeLanguage, getLanguage);
  return (
    <div className="language-switcher" role="group" aria-label={T.language}>
      {languages.map(item => (
        <button key={item.code} type="button" lang={item.code} aria-pressed={language === item.code}
          aria-label={item.label} data-tooltip={item.label}
          className={language === item.code ? 'is-active' : ''} onClick={() => setLanguage(item.code)}>
          <span className="language-label-full">{item.label}</span>
          <span className="language-label-short" aria-hidden="true">{item.short}</span>
        </button>
      ))}
    </div>
  );
}
