import { TextField } from '@repo/design-system';
import { type FC, useEffect, useState } from 'react';
import { clamp } from '@/lib/editor/geometry';

type NumericTextFieldProps = {
  label: string;
  value: number | null;
  onCommit: (next: number) => void;
  onCommitEmpty?: () => void;
  min?: number;
  max?: number;
  step?: number;
  integer?: boolean;
  roundDecimals?: number;
  placeholder?: string;
  disabled?: boolean;
};

/**
 * 編集中は文字列ドラフトをそのまま保持し、Backspace・負号入力・途中桁を阻害せず、
 * onBlur / Enter 確定時（またはスピンボタン等の即時有効値確定）にクランプ・丸めしてコミットする数値入力。
 */
export const NumericTextField: FC<NumericTextFieldProps> = ({
  label,
  value,
  onCommit,
  onCommitEmpty,
  min = Number.NEGATIVE_INFINITY,
  max = Number.POSITIVE_INFINITY,
  step = 1,
  integer = false,
  roundDecimals = 1,
  placeholder,
  disabled = false,
}) => {
  const formattedProp = value === null ? '' : String(value);
  const [draft, setDraft] = useState(formattedProp);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(formattedProp);
    }
  }, [formattedProp, focused]);

  const commitDraft = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed === '') {
      if (onCommitEmpty) {
        onCommitEmpty();
      } else {
        setDraft(formattedProp);
      }
      return;
    }

    const parsed = integer ? Number.parseInt(trimmed, 10) : Number.parseFloat(trimmed);
    if (!Number.isFinite(parsed)) {
      setDraft(formattedProp);
      return;
    }

    const clamped = clamp(parsed, min, max);
    const factor = 10 ** roundDecimals;
    const finalVal = integer ? Math.round(clamped) : Math.round(clamped * factor) / factor;
    setDraft(String(finalVal));
    if (finalVal !== value) {
      onCommit(finalVal);
    }
  };

  return (
    <TextField
      label={label}
      size='sm'
      width='full'
      type='text'
      inputMode={integer ? 'numeric' : 'decimal'}
      tabularNums
      disabled={disabled}
      placeholder={placeholder}
      value={draft}
      onFocus={() => setFocused(true)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        setFocused(false);
        commitDraft(draft);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commitDraft(draft);
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          const current = Number.parseFloat(draft);
          const base = Number.isFinite(current) ? current : (value ?? 0);
          const delta = e.key === 'ArrowUp' ? step : -step;
          const next = clamp(base + delta, min, max);
          const factor = 10 ** roundDecimals;
          const finalVal = integer ? Math.round(next) : Math.round(next * factor) / factor;
          setDraft(String(finalVal));
          if (finalVal !== value) {
            onCommit(finalVal);
          }
        }
      }}
    />
  );
};
