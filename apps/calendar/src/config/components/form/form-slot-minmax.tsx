import { Inline, SelectField } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { slotMaxTimeState, slotMinTimeState } from '@/config/states/plugin';
import { t } from '@/lib/i18n-plugin';

const HOURS_PER_DAY = 24;
/** 日をまたぐ時間帯(夜勤など)を表示できるよう、終了は翌日の24時まで選択できる */
const MAX_END_HOUR = HOURS_PER_DAY * 2;

const START_HOURS = Array.from({ length: HOURS_PER_DAY }, (_, i) => i);
const END_HOURS = Array.from({ length: MAX_END_HOUR }, (_, i) => i + 1);

const toHour = (time: string | undefined, fallback: number) => {
  const hour = Number((time || '').split(':')[0]);
  return Number.isFinite(hour) && time ? hour : fallback;
};

const formatHour = (hour: number) =>
  hour > HOURS_PER_DAY
    ? t('config.form.nextDayHour', String(hour - HOURS_PER_DAY))
    : `${hour}${t('config.form.hour')}`;

const Component: FC = () => {
  const [slotMinTime, setSlotMinTime] = useAtom(slotMinTimeState);
  const [slotMaxTime, setSlotMaxTime] = useAtom(slotMaxTimeState);
  const minHour = toHour(slotMinTime, 0);
  const maxHour = toHour(slotMaxTime, HOURS_PER_DAY);
  const isInvalid = maxHour <= minHour;

  return (
    <Inline gap='md' wrap align='start'>
      <SelectField
        label={t('config.form.slotStart')}
        value={String(minHour)}
        width='sm'
        options={START_HOURS.map((hour) => ({ value: String(hour), label: formatHour(hour) }))}
        onChange={(event) => setSlotMinTime(event.currentTarget.value)}
      />
      <SelectField
        label={t('config.form.slotEnd')}
        value={String(maxHour)}
        width='sm'
        options={END_HOURS.map((hour) => ({ value: String(hour), label: formatHour(hour) }))}
        error={isInvalid ? t('config.form.slotRangeInvalid') : undefined}
        onChange={(event) => setSlotMaxTime(event.currentTarget.value)}
      />
    </Inline>
  );
};

export default Component;
