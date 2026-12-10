import React, { useSyncExternalStore } from 'react';
import { getLanguage, setLanguage, subscribeLanguage, T, type Language } from '@/constants/wipLabels';

const languages: { code: Language; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'zh', label: '中文' },
  { code: 'vi', label: 'Tiếng Việt' },
];

export default function LanguageSwitcher() {
  const language = useSyncExternalStore(subscribeLanguage, getLanguage);
  return (
    <div className="language-switcher" role="group" aria-label={T.language}>
      {languages.map(item => (
        <button key={item.code} type="button" lang={item.code} aria-pressed={language === item.code}
          className={language === item.code ? 'is-active' : ''} onClick={() => setLanguage(item.code)}>
          {item.label}
        </button>
      ))}
    </div>
  );
}
