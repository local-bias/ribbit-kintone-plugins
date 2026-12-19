import { SelectField } from '@repo/design-system';
import { useAtom } from 'jotai';
import { slotDurationState } from '@/config/states/plugin';
import { t } from '@/lib/i18n-plugin';
import { DEFAULT_SLOT_DURATION, SLOT_DURATION_OPTIONS } from '@/schema/calendar';

const toMinutes = (duration: string) => {
  const [hours = 0, minutes = 0] = duration.split(':').map(Number);
  return hours * 60 + minutes;
};

/** 時間枠ビューの1マスあたりの時間 */
export default function FormSlotDuration() {
  const [slotDuration, setSlotDuration] = useAtom(slotDurationState);

  return (
    <SelectField
      label={t('config.form.slotDuration')}
      value={slotDuration || DEFAULT_SLOT_DURATION}
      width='sm'
      options={SLOT_DURATION_OPTIONS.map((duration) => ({
        value: duration,
        label: t('config.form.minutes', String(toMinutes(duration))),
      }))}
      onChange={(event) => setSlotDuration(event.currentTarget.value)}
    />
  );
}
