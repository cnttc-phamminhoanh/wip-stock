import React, { useEffect, useRef, useState } from "react";

import { T } from "@/constants/wipLabels";

interface RemarkCellProps {
  value: string;
  saving: boolean;
  onSave: (next: string) => void;
}

/** Operator note on the blockage: seeded from the row, saved on blur / Enter. */
const RemarkCell = ({ value, saving, onSave }: RemarkCellProps) => {
  const [draft, setDraft] = useState(value);
  const escaped = useRef(false);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const commit = () => {
    if (escaped.current) {
      escaped.current = false;
      setDraft(value);
      return;
    }

    if (saving) return;

    const next = draft.trim();
    setDraft(next);

    if (next !== value) {
      onSave(next);
    }
  };

  return (
    <div className={`remark-editor${draft ? " has-note" : ""}${saving ? " is-saving" : ""}`} aria-busy={saving}>
      <svg className="remark-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m12.5 3.5 4 4M4 12l9-9a1.4 1.4 0 0 1 2 0l2 2a1.4 1.4 0 0 1 0 2l-9 9-5 1 1-5Z" />
      </svg>
    <input
      className={`remark-input${draft ? " has-note" : ""}${saving ? " is-saving" : ""}`}
      type="text"
      value={draft}
      maxLength={T.remarkMax}
      placeholder={saving ? T.remarkSaving : T.remarkPlaceholder}
      data-tooltip={draft || T.remarkPlaceholder}
      aria-label={`Remark for ${value ? "this style" : "this stage"}`}
      spellCheck={false}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      disabled={saving}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.currentTarget.blur();
        } else if (event.key === "Escape") {
          escaped.current = true;
          event.currentTarget.blur();
        }
      }}
    />
      <span className="remark-status" aria-hidden="true">{saving ? <span className="remark-spinner" /> : '↵'}</span>
    </div>
  );
};

export default RemarkCell;
