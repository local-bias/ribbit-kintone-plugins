import { Checkbox, Stack } from '@repo/design-system';
import { atom, useAtomValue, useSetAtom } from 'jotai';
import { daysOfWeekAtom } from '@/config/states/plugin';
import { WEEK_DAYS } from '@/lib/calendar';

const handleDaysOfWeekChange = atom(
  null,
  (_, set, value: (typeof WEEK_DAYS)[number]['value'], checked: boolean) => {
    set(daysOfWeekAtom, (prev) => (checked ? [...prev, value] : prev.filter((v) => v !== value)));
  }
);

export default function DaysOfWeekForm() {
  const values = useAtomValue(daysOfWeekAtom);
  const onChange = useSetAtom(handleDaysOfWeekChange);

  return (
    <Stack gap='xs'>
      {WEEK_DAYS.map(({ label, value }) => (
        <Checkbox
          key={value}
          label={label}
          checked={values.includes(value)}
          onCheckedChange={(checked) => onChange(value, checked)}
        />
      ))}
    </Stack>
  );
}
