import { getCurrentRecord, setCurrentRecord } from '@konomi-app/kintone-utilities';
import { type FC, useState } from 'react';
import { resolveSliderBounds } from '@/lib/slider';
import type { PluginCondition } from '@/schema/plugin-config';

type SliderWidgetProps = {
  condition: PluginCondition;
  initialValue: number;
};

export const SliderWidget: FC<SliderWidgetProps> = ({ condition, initialValue }) => {
  const bounds = resolveSliderBounds(condition);
  const [value, setValue] = useState(initialValue);

  const clamped = Number.isFinite(value)
    ? Math.min(bounds.max, Math.max(bounds.min, value))
    : bounds.min;
  const range = bounds.max - bounds.min;
  const percent =
    range > 0 ? Math.min(100, Math.max(0, ((clamped - bounds.min) / range) * 100)) : 0;

  const handleChange = (nextValue: number) => {
    setValue(nextValue);
    try {
      const { record } = getCurrentRecord();
      const targetField = record[condition.field];
      if (!targetField) {
        return;
      }
      targetField.value = String(nextValue);
      setCurrentRecord({ record });
    } catch {
      // レコード取得不可時は画面を壊さない
    }
  };

  return (
    <div className='flex w-52 max-w-full flex-col gap-1 px-3 py-1'>
      <input
        type='range'
        aria-label={condition.field}
        title={String(clamped)}
        min={bounds.min}
        max={bounds.max}
        step={bounds.step}
        value={clamped}
        onChange={(event) => handleChange(Number(event.currentTarget.value))}
        className='rb-slider'
        style={{
          background: `linear-gradient(to right, var(--rb-primary) 0%, var(--rb-primary) ${percent}%, var(--rb-border) ${percent}%, var(--rb-border) 100%)`,
        }}
      />
      {bounds.marks && bounds.marks.length > 0 && (
        <div className='flex items-center justify-between gap-1 text-2xs text-fg-muted'>
          {bounds.marks.map((mark) => (
            <span key={mark.value} className='leading-4 tabular-nums'>
              {mark.label ?? mark.value}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
