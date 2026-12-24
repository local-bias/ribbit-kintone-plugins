import { SelectField } from '@repo/design-system';
import type { FC } from 'react';
import { t } from '@/lib/i18n';

type Props = {
  label: string;
  parentLabel: string;
  value: string;
  options: string[];
  /** 大分類が空で、小分類を選べない状態か */
  waitingForParent: boolean;
  disabled?: boolean;
  error?: string;
  onChange: (value: string) => void;
};

/**
 * 元の小分類のドロップダウンの代わりに出す、絞り込んだ選択肢だけのドロップダウン。
 * 今の値が選べないもの（古いデータなど）でも、消さずにそのまま見せる。
 */
export const ChildSelect: FC<Props> = ({
  label,
  parentLabel,
  value,
  options,
  waitingForParent,
  disabled,
  error,
  onChange,
}) => {
  const shown = value !== '' && !options.includes(value) ? [value, ...options] : options;
  return (
    <div className='w-full max-w-full min-w-0 py-1'>
      <SelectField
        label={label}
        value={value}
        width='full'
        disabled={Boolean(disabled) || (waitingForParent && value === '')}
        error={error}
        helperText={waitingForParent ? t('desktop.select.needParent', parentLabel) : undefined}
        options={[
          { value: '', label: t('desktop.select.placeholder') },
          ...shown.map((option) => ({ value: option, label: option })),
        ]}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
};
